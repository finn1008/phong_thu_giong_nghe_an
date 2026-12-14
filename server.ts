import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import JSZip from 'jszip';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Dedicated v1beta TTS client required for speechMetadata and speechConfig
function createTtsClient(apiKey: string): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type PersonaGender = 'female' | 'male';

const PERSONA_VOICE_MAP: Record<PersonaGender, string> = {
  female: 'Kore',
  male: 'Puck',
};

// Shared regional, emotional, pacing, and consistency rules kept 100% identical for both characters
const SHARED_NGHE_AN_RULES = [
  'Authentic Nghe An (Central Vietnamese, Xu Nghe) pronunciation and regional tone contour: hoi, nga, and nang tones carry the distinctive slightly deeper, heavier Nghe An weight while remaining crisp, rustic, sincere, and easy to understand.',
  'Polite, earnest, innocent, gently shy at the start of sentences, warming up with natural enthusiasm when narrating.',
  'Moderate, steady classroom storytelling pace: slightly livelier on inspiring moments, pausing clearly and naturally at periods and commas with soft natural breaths.',
  'Read every word strictly verbatim without adding, skipping, or commenting.',
  'Maintain 100% identical pitch, timbre, baseline tempo, and Nghe An regional inflection consistently across every recording.',
].join(' ');

function buildNgheAnVoiceStyle(gender: PersonaGender): string {
  const identityLine =
    gender === 'male'
      ? 'Vietnamese 11-to-12-year-old 6th-grade schoolboy narrator with an authentic Nghe An (Central Vietnamese, Xu Nghe) accent. Youthful, clear, bright, natural pre-adolescent boy voice, unpolished and earnest.'
      : 'Vietnamese 11-to-12-year-old 6th-grade schoolgirl narrator with an authentic Nghe An (Central Vietnamese, Xu Nghe) accent. Youthful, clear, bright, slightly high-pitched adolescent girl voice, natural and unpolished.';
  return `${identityLine} ${SHARED_NGHE_AN_RULES}`;
}

function parseWavDurationSeconds(wavBuffer: Buffer): number {
  if (wavBuffer.length < 44) return 0;
  // Standard RIFF/WAVE header: byteRate is at offset 28 (4 bytes LE)
  const riff = wavBuffer.toString('ascii', 0, 4);
  const wave = wavBuffer.toString('ascii', 8, 12);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    // Fallback estimate for 24kHz 16-bit mono PCM (48,000 bytes/sec)
    return Number((wavBuffer.length / 48000).toFixed(2));
  }
  const byteRate = wavBuffer.readUInt32LE(28);
  // Find 'data' chunk offset
  let offset = 12;
  let dataSize = wavBuffer.length - 44;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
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
  const maybeStatus = (err as { status?: number; code?: number }).status ?? (err as { code?: number }).code;
  return typeof maybeStatus === 'number' && maybeStatus >= 400 && maybeStatus < 600 ? maybeStatus : 500;
}

function formatVietnameseError(
  err: unknown,
  hasApiKey: boolean
): { status: number; message: string; code?: string } {
  const status = getErrorStatus(err);
  const raw = err instanceof Error ? err.message : String(err);

  if (!hasApiKey) {
    return {
      status: 400,
      code: 'MISSING_API_KEY',
      message:
        'Chưa cấu hình Gemini API key. Vui lòng nhấn nút "Lấy API key" để nhập khóa API của bạn hoặc lấy miễn phí từ Google AI Studio.',
    };
  }
  if (status === 401 || status === 403 || raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      code: 'INVALID_API_KEY',
      message:
        'Khóa API Gemini không hợp lệ hoặc chưa đủ quyền truy cập. Vui lòng kiểm tra lại API key trong mục "Lấy API key" hoặc tạo khóa mới tại Google AI Studio.',
    };
  }
  if (status === 429 || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Hệ thống đang chạm giới hạn tần suất tạo âm thanh. Vui lòng đợi vài giây rồi thử tạo lại slide này.',
    };
  }
  return {
    status,
    message: `Không thể tạo âm thanh cho slide này (${raw.slice(0, 180)}). Vui lòng thử lại.`,
  };
}

async function generateSlideSpeechWithRetry(
  text: string,
  personaGender: PersonaGender,
  apiKey: string
) {
  const maxAttempts = 3;
  const voiceName = PERSONA_VOICE_MAP[personaGender];
  const stylePrompt = buildNgheAnVoiceStyle(personaGender);
  const ttsAi = createTtsClient(apiKey);
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await ttsAi.models.generateContent({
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

      const wavBuffer = Buffer.from(base64Audio, 'base64');
      const durationSec = parseWavDurationSeconds(wavBuffer);

      return {
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
        durationSec,
        sizeBytes: wavBuffer.length,
        voiceName,
        personaGender,
        model: 'gemini-3.8-flash-tts',
      };
    } catch (err) {
      lastError = err;
      const status = getErrorStatus(err);
      const isRetryable = status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
      if (!isRetryable || attempt === maxAttempts) {
        throw err;
      }
      const backoffMs = 1200 * Math.pow(2, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, backoffMs));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: 'gemini-3.8-flash-tts',
      hasServerApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.get('/api/export/source-zip', async (_req, res) => {
    try {
      const zip = new JSZip();
      const rootFolder = zip.folder('phong-thu-giong-nghe-an');
      if (!rootFolder) {
        throw new Error('Không thể khởi tạo gói nén ZIP.');
      }

      const rootAllowlist = [
        '.env.example',
        '.gitignore',
        'README.md',
        'index.html',
        'metadata.json',
        'package.json',
        'server.ts',
        'tsconfig.json',
        'vite.config.ts',
      ];

      for (const fileName of rootAllowlist) {
        const fullPath = path.join(__dirname, fileName);
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          rootFolder.file(fileName, fs.readFileSync(fullPath));
        }
      }

      const addDirRecursive = (diskDir: string, zipRelPrefix: string) => {
        if (!fs.existsSync(diskDir)) return;
        const entries = fs.readdirSync(diskDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith('.env') || entry.name === 'node_modules' || entry.name === 'dist') {
            continue;
          }
          const full = path.join(diskDir, entry.name);
          const zipPath = `${zipRelPrefix}/${entry.name}`;
          if (entry.isDirectory()) {
            addDirRecursive(full, zipPath);
          } else if (entry.isFile()) {
            rootFolder.file(zipPath, fs.readFileSync(full));
          }
        }
      };

      addDirRecursive(path.join(__dirname, 'src'), 'src');

      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Phong_Thu_Giong_Nghe_An_Source.zip"'
      );
      res.send(buffer);
    } catch (err) {
      console.error('[Source ZIP Error]', err);
      res.status(500).json({ error: 'Không thể tạo file ZIP mã nguồn ứng dụng.' });
    }
  });

  app.post('/api/tts/generate', async (req, res) => {
    const headerApiKey =
      typeof req.headers['x-gemini-api-key'] === 'string'
        ? req.headers['x-gemini-api-key'].trim()
        : '';
    const bodyApiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
    const effectiveApiKey = headerApiKey || bodyApiKey || process.env.GEMINI_API_KEY?.trim() || '';

    try {
      if (!effectiveApiKey) {
        return res.status(400).json({
          code: 'MISSING_API_KEY',
          error:
            'Chưa cấu hình Gemini API key. Vui lòng nhấn nút "Lấy API key" để nhập khóa API của bạn hoặc lấy miễn phí từ Google AI Studio.',
        });
      }

      const { text, personaGender, slideId } = req.body ?? {};

      if (typeof text !== 'string' || text.trim().length === 0) {
        return res.status(400).json({ error: 'Nội dung văn bản thuyết minh không được để trống.' });
      }
      if (text.length > 4000) {
        return res.status(400).json({ error: 'Nội dung slide quá dài (tối đa 4.000 ký tự mỗi slide).' });
      }

      const gender: PersonaGender = personaGender === 'male' ? 'male' : 'female';
      const result = await generateSlideSpeechWithRetry(text.trim(), gender, effectiveApiKey);

      return res.json({
        slideId: typeof slideId === 'number' ? slideId : null,
        ...result,
      });
    } catch (err) {
      console.error('[TTS Generate Error]', err);
      const formatted = formatVietnameseError(err, Boolean(effectiveApiKey));
      return res.status(formatted.status).json({
        error: formatted.message,
        ...(formatted.code ? { code: formatted.code } : {}),
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
