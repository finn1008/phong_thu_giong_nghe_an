import { GoogleGenAI } from '@google/genai';
import { VoicePersonaGender } from '../data/slides';

const PERSONA_VOICE_MAP: Record<VoicePersonaGender, string> = {
  female: 'Kore',
  male: 'Puck',
};

const SHARED_NGHE_AN_RULES = [
  'Authentic Nghe An (Central Vietnamese, Xu Nghe) pronunciation and regional tone contour: hoi, nga, and nang tones carry the distinctive slightly deeper, heavier Nghe An weight while remaining crisp, rustic, sincere, and easy to understand.',
  'Polite, earnest, innocent, gently shy at the start of sentences, warming up with natural enthusiasm when narrating.',
  'Moderate, steady classroom storytelling pace: slightly livelier on inspiring moments, pausing clearly and naturally at periods and commas with soft natural breaths.',
  'Read every word strictly verbatim without adding, skipping, or commenting.',
  'Maintain 100% identical pitch, timbre, baseline tempo, and Nghe An regional inflection consistently across every recording.',
].join(' ');

function buildNgheAnVoiceStyle(gender: VoicePersonaGender): string {
  const identityLine =
    gender === 'male'
      ? 'Vietnamese 11-to-12-year-old 6th-grade schoolboy narrator with an authentic Nghe An (Central Vietnamese, Xu Nghe) accent. Youthful, clear, bright, natural pre-adolescent boy voice, unpolished and earnest.'
      : 'Vietnamese 11-to-12-year-old 6th-grade schoolgirl narrator with an authentic Nghe An (Central Vietnamese, Xu Nghe) accent. Youthful, clear, bright, slightly high-pitched adolescent girl voice, natural and unpolished.';
  return `${identityLine} ${SHARED_NGHE_AN_RULES}`;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function parseWavDurationFromBytes(bytes: Uint8Array): number {
  if (bytes.length < 44) return 0;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const wave = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    return Number((bytes.length / 48000).toFixed(2));
  }
  const byteRate = view.getUint32(28, true);
  let offset = 12;
  let dataSize = bytes.length - 44;
  while (offset + 8 <= bytes.length) {
    const chunkId = String.fromCharCode(
      bytes[offset],
      bytes[offset + 1],
      bytes[offset + 2],
      bytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);
    if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize;
  }
  if (byteRate <= 0) return 0;
  return Number((dataSize / byteRate).toFixed(2));
}

function getErrorStatus(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const maybeStatus =
    (err as { status?: number; code?: number }).status ?? (err as { code?: number }).code;
  return typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600
    ? maybeStatus
    : 500;
}

function toVietnameseTtsError(err: unknown): Error {
  const status = getErrorStatus(err);
  const raw = err instanceof Error ? err.message : String(err);

  if (
    status === 401 ||
    status === 403 ||
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED')
  ) {
    return new Error(
      'Khóa API Gemini không hợp lệ hoặc chưa đủ quyền truy cập. Vui lòng kiểm tra lại API key trong mục "Lấy API key" hoặc tạo khóa mới tại Google AI Studio.'
    );
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return new Error(
      'Hệ thống đang chạm giới hạn tần suất tạo âm thanh. Vui lòng đợi vài giây rồi thử tạo lại slide này.'
    );
  }
  return new Error(`Không thể tạo âm thanh cho slide này (${raw.slice(0, 180)}). Vui lòng thử lại.`);
}

export interface ClientTtsResult {
  audioBase64: string;
  mimeType: string;
  durationSec: number;
  sizeBytes: number;
  voiceName: string;
  personaGender: VoicePersonaGender;
  model: string;
}

export async function generateSlideSpeechClientSide(
  text: string,
  personaGender: VoicePersonaGender,
  apiKey: string
): Promise<ClientTtsResult> {
  const cleanedKey = apiKey.trim();
  if (!cleanedKey) {
    throw new Error(
      'Chưa có Gemini API key. Vui lòng nhấn nút "Lấy API key" để nhập khóa API của bạn hoặc lấy miễn phí từ Google AI Studio.'
    );
  }

  const maxAttempts = 3;
  const voiceName = PERSONA_VOICE_MAP[personaGender];
  const stylePrompt = buildNgheAnVoiceStyle(personaGender);
  const ai = new GoogleGenAI({
    apiKey: cleanedKey,
    apiVersion: 'v1beta',
  });

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;
      if (!base64Audio) {
        throw new Error('Phản hồi từ mô hình không chứa dữ liệu âm thanh.');
      }

      const wavBytes = base64ToUint8Array(base64Audio);
      const durationSec = parseWavDurationFromBytes(wavBytes);

      return {
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
        durationSec,
        sizeBytes: wavBytes.length,
        voiceName,
        personaGender,
        model: 'gemini-3.8-flash-tts',
      };
    } catch (err) {
      lastError = err;
      const status = getErrorStatus(err);
      const isRetryable =
        status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!isRetryable || attempt === maxAttempts) {
        throw toVietnameseTtsError(err);
      }
      const backoffMs = 1200 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw toVietnameseTtsError(lastError);
}
