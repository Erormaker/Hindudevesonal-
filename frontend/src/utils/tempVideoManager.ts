export const TEMP_RETENTION_MS = 12 * 60 * 60 * 1000; // 12 hours
export const MAX_TEMP_MP4_BYTES = 100 * 1024 * 1024; // 100 MB

export interface PreparedTempVideo {
  videoId: string;
  filename: string;
  createdAt: number;
  expiresAt: number;
  sizeBytes: number;
  file?: File;
  blob?: Blob;
  localUri?: string;
}

const webTempCache = new Map<string, PreparedTempVideo>();
const inFlightDownloads = new Map<string, Promise<PreparedTempVideo>>();

function buildSafeFilename(title: string, videoId: string): string {
  const cleaned = title
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 42);
  const safeId = videoId.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || 'vid';
  return `${cleaned || 'devotional'}_${safeId}.mp4`;
}

export function validateDownloadUrl(url: string): string {
  const cleaned = url.trim();
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('Invalid authorized MP4 URL.');
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol === 'https:') return cleaned;
  if (parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1')) {
    return cleaned;
  }
  throw new Error('Authorized MP4 URL must use HTTPS.');
}

async function isValidMp4Blob(blob: Blob): Promise<boolean> {
  if (blob.size < 16 || blob.size > MAX_TEMP_MP4_BYTES) return false;
  if (blob.type && (blob.type.includes('text/html') || blob.type.includes('application/json'))) {
    return false;
  }
  try {
    const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    const boxType = String.fromCharCode(header[4], header[5], header[6], header[7]);
    return boxType === 'ftyp' || blob.type.startsWith('video/');
  } catch {
    return blob.type.startsWith('video/');
  }
}

export class TemporaryVideoManager {
  /** Remove expired temporary files (>= 12 hours old). */
  static async cleanupExpired(): Promise<void> {
    const now = Date.now();
    for (const [videoId, entry] of webTempCache.entries()) {
      if (now >= entry.expiresAt) {
        webTempCache.delete(videoId);
      }
    }
  }

  /**
   * Prepare an authorized MP4 file in temporary browser memory (12h max retention),
   * reusing a valid unexpired entry if present and preventing duplicate downloads.
   */
  static async prepareTemporaryMp4(params: {
    videoId: string;
    title: string;
    mp4Url: string;
    signal?: AbortSignal;
    onProgress?: (percent: number | null) => void;
    onStage?: (stage: 'downloading' | 'validating') => void;
  }): Promise<PreparedTempVideo> {
    const { videoId, title, mp4Url, signal, onProgress, onStage } = params;
    const safeUrl = validateDownloadUrl(mp4Url);
    const now = Date.now();

    const existing = webTempCache.get(videoId);
    if (existing) {
      if (now < existing.expiresAt && existing.file) {
        onProgress?.(100);
        return existing;
      }
      webTempCache.delete(videoId);
    }

    const existingPromise = inFlightDownloads.get(videoId);
    if (existingPromise) {
      return existingPromise;
    }

    const downloadPromise = (async (): Promise<PreparedTempVideo> => {
      const filename = buildSafeFilename(title, videoId);
      onStage?.('downloading');
      const response = await fetch(safeUrl, { signal });
      if (!response.ok) {
        throw new Error(`Authorized MP4 download failed (HTTP ${response.status}).`);
      }

      const contentLengthHeader = response.headers.get('content-length');
      const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : null;
      if (totalBytes && totalBytes > MAX_TEMP_MP4_BYTES) {
        throw new Error('Video exceeds the 100 MB temporary file size limit.');
      }

      let blob: Blob;
      if (response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let loadedBytes = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            loadedBytes += value.byteLength;
            if (loadedBytes > MAX_TEMP_MP4_BYTES) {
              await reader.cancel().catch(() => {});
              throw new Error('Video exceeds the 100 MB temporary file size limit.');
            }
            chunks.push(value);
            const pct =
              totalBytes && totalBytes > 0
                ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
                : null;
            onProgress?.(pct);
          }
        }
        blob = new Blob(chunks as BlobPart[], { type: 'video/mp4' });
      } else {
        blob = await response.blob();
        onProgress?.(100);
      }

      onStage?.('validating');
      const valid = await isValidMp4Blob(blob);
      if (!valid) {
        throw new Error('Downloaded file failed MP4 validation.');
      }

      const file = new File([blob], filename, { type: 'video/mp4' });
      const createdAt = Date.now();
      const entry: PreparedTempVideo = {
        videoId,
        filename,
        createdAt,
        expiresAt: createdAt + TEMP_RETENTION_MS,
        sizeBytes: blob.size,
        file,
        blob,
      };
      webTempCache.set(videoId, entry);
      return entry;
    })();

    inFlightDownloads.set(videoId, downloadPromise);
    try {
      return await downloadPromise;
    } finally {
      inFlightDownloads.delete(videoId);
    }
  }
}
