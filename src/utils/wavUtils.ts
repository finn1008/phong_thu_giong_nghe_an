import JSZip from 'jszip';

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64ToWavBlob(base64: string, mimeType = 'audio/wav'): Blob {
  const bytes = base64ToUint8Array(base64);
  const arrayBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([arrayBuffer], { type: mimeType });
}

interface ParsedWavPcm {
  pcmData: Uint8Array;
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
}

export function extractPcmFromWav(wavBytes: Uint8Array): ParsedWavPcm {
  const view = new DataView(wavBytes.buffer, wavBytes.byteOffset, wavBytes.byteLength);
  if (wavBytes.length < 44) {
    return { pcmData: wavBytes, sampleRate: 24000, numChannels: 1, bitsPerSample: 16 };
  }

  const riff = String.fromCharCode(wavBytes[0], wavBytes[1], wavBytes[2], wavBytes[3]);
  const wave = String.fromCharCode(wavBytes[8], wavBytes[9], wavBytes[10], wavBytes[11]);

  if (riff !== 'RIFF' || wave !== 'WAVE') {
    return { pcmData: wavBytes, sampleRate: 24000, numChannels: 1, bitsPerSample: 16 };
  }

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let dataStart = 44;
  let dataLength = wavBytes.length - 44;

  let offset = 12;
  while (offset + 8 <= wavBytes.length) {
    const chunkId = String.fromCharCode(
      wavBytes[offset],
      wavBytes[offset + 1],
      wavBytes[offset + 2],
      wavBytes[offset + 3]
    );
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === 'fmt ' && offset + 24 <= wavBytes.length) {
      numChannels = view.getUint16(offset + 10, true);
      sampleRate = view.getUint32(offset + 12, true);
      bitsPerSample = view.getUint16(offset + 22, true);
    } else if (chunkId === 'data') {
      dataStart = offset + 8;
      dataLength = Math.min(chunkSize, wavBytes.length - dataStart);
      break;
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return {
    pcmData: wavBytes.subarray(dataStart, dataStart + dataLength),
    sampleRate,
    numChannels,
    bitsPerSample,
  };
}

/**
 * Computes real normalized amplitude peaks directly from the 16-bit PCM WAV samples
 * so the audio waveform reflects the actual spoken cadence of each slide.
 */
export function computeWaveformPeaks(base64: string, barCount = 56): number[] {
  try {
    const wavBytes = base64ToUint8Array(base64);
    const { pcmData } = extractPcmFromWav(wavBytes);
    const totalSamples = Math.floor(pcmData.length / 2);
    if (totalSamples < barCount) {
      return Array.from({ length: barCount }, () => 0.15);
    }

    const view = new DataView(pcmData.buffer, pcmData.byteOffset, pcmData.byteLength);
    const samplesPerBar = Math.floor(totalSamples / barCount);
    const rawPeaks: number[] = [];

    for (let i = 0; i < barCount; i++) {
      const start = i * samplesPerBar;
      const end = Math.min(totalSamples, start + samplesPerBar);
      let sumSquares = 0;
      const step = Math.max(1, Math.floor((end - start) / 160));
      let count = 0;

      for (let s = start; s < end; s += step) {
        const sample = view.getInt16(s * 2, true) / 32768;
        sumSquares += sample * sample;
        count++;
      }

      const rms = count > 0 ? Math.sqrt(sumSquares / count) : 0;
      rawPeaks.push(rms);
    }

    const maxPeak = Math.max(...rawPeaks, 0.05);
    return rawPeaks.map((p) => {
      const normalized = Math.pow(p / maxPeak, 0.72);
      return Math.max(0.1, Math.min(1, normalized));
    });
  } catch {
    return Array.from({ length: barCount }, () => 0.25);
  }
}

/**
 * Merges multiple generated WAV files into a single valid WAV file
 * with a clean silent pause between slides.
 */
export function mergeWavBase64List(base64List: string[], pauseSeconds = 1.2): Blob {
  const parsedList = base64List.map((b64) => extractPcmFromWav(base64ToUint8Array(b64)));
  const first = parsedList[0];
  const sampleRate = first?.sampleRate || 24000;
  const numChannels = first?.numChannels || 1;
  const bitsPerSample = first?.bitsPerSample || 16;
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;

  const silenceBytesLength = Math.floor(sampleRate * pauseSeconds) * blockAlign;
  let totalDataLength = 0;
  for (let i = 0; i < parsedList.length; i++) {
    totalDataLength += parsedList[i].pcmData.length;
    if (i < parsedList.length - 1) {
      totalDataLength += silenceBytesLength;
    }
  }

  const outBuffer = new ArrayBuffer(44 + totalDataLength);
  const view = new DataView(outBuffer);
  const outBytes = new Uint8Array(outBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalDataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, totalDataLength, true);

  let writeOffset = 44;
  for (let i = 0; i < parsedList.length; i++) {
    outBytes.set(parsedList[i].pcmData, writeOffset);
    writeOffset += parsedList[i].pcmData.length;
    if (i < parsedList.length - 1) {
      // ArrayBuffer is already zero-initialized (silence)
      writeOffset += silenceBytesLength;
    }
  }

  return new Blob([outBuffer], { type: 'audio/wav' });
}

export function triggerBrowserDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportSlidesAsZip(
  items: Array<{ fileName: string; title: string; code: string; text: string; audioBase64: string }>,
  personaLabel = 'Học sinh nữ lớp 6 (11–12 tuổi), giọng Nghệ An (xứ Nghệ)',
  projectName = 'Dự án thuyết minh',
  folderSlug = 'Du_An_Thuyet_Minh_Audio'
): Promise<Blob> {
  const zip = new JSZip();
  const folder = zip.folder(folderSlug);

  const manifestLines: string[] = [
    `BỘ FILE ÂM THANH THUYẾT MINH — ${projectName.toUpperCase()}`,
    `Giọng đọc cố định: ${personaLabel}`,
    'Định dạng âm thanh: WAV 24kHz · 16-bit · Mono',
    '========================================================================',
    '',
  ];

  for (const item of items) {
    const bytes = base64ToUint8Array(item.audioBase64);
    folder?.file(item.fileName, bytes);
    manifestLines.push(`[${item.code} – ${item.title}]`);
    manifestLines.push(`File: ${item.fileName}`);
    manifestLines.push(item.text);
    manifestLines.push('');
  }

  folder?.file('Kich_Ban_Thuyet_Minh.txt', manifestLines.join('\n'));
  return zip.generateAsync({ type: 'blob' });
}
