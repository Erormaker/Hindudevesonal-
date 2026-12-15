import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

export const TEMP_RETENTION_MS = 12 * 60 * 60 * 1000; // 12 hours
export const MAX_TEMP_MP4_BYTES = 100 * 1024 * 1024; // 100 MB

export interface PreparedTempVideo {
  videoId: string;
  filename: string;
  createdAt: number;
  expiresAt: number;
  sizeBytes: number;
  // Web uses File/Blob; Mobile uses localUri in FileSystem.cacheDirectory
  file?: File;
  blob?: Blob;
  localUri?: string;
}

interface NativeManifestEntry {
  videoId: string;
  filename: string;
  localUri: string;
  sizeBytes: number;
  createdAt: number;
  expiresAt: number;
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

function getNativeTempDir(): string {
  const cacheDir = (FileSystem as unknown as { cacheDirectory?: string }).cacheDirectory || '';
  return `${cacheDir}bhaktireels_temp/`;
}

function getNativeManifestUri(): string {
  return `${getNativeTempDir()}manifest.json`;
}

async function readNativeManifest(): Promise<Record<string, NativeManifestEntry>> {
  try {
    const manifestUri = getNativeManifestUri();
    const info = await FileSystem.getInfoAsync(manifestUri);
    if (!info.exists) return {};
    const raw = await FileSystem.readAsStringAsync(manifestUri);
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeNativeManifest(
  manifest: Record<string, NativeManifestEntry>
): Promise<void> {
  try {
    const dir = getNativeTempDir();
    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
    await FileSystem.writeAsStringAsync(getNativeManifestUri(), JSON.stringify(manifest));
  } catch {
    // Ignore manifest write errors
  }
}

export class TemporaryVideoManager {
  /**
   * Remove expired temporary files (>= 24 hours old) and incomplete .part files.
   */
  static async cleanupExpired(): Promise<void> {
    const now = Date.now();

    if (Platform.OS === 'web') {
      for (const [videoId, entry] of webTempCache.entries()) {
        if (now >= entry.expiresAt) {
          webTempCache.delete(videoId);
        }
      }
      return;
    }

    const dir = getNativeTempDir();
    const manifest = await readNativeManifest();
    const kept: Record<string, NativeManifestEntry> = {};
    const validFiles = new Set<string>(['manifest.json']);

    for (const [videoId, entry] of Object.entries(manifest)) {
      if (!entry || now >= entry.expiresAt) {
        if (entry?.localUri) {
          await FileSystem.deleteAsync(entry.localUri, { idempotent: true }).catch(() => {});
        }
        continue;
      }
      const info = await FileSystem.getInfoAsync(entry.localUri).catch(() => ({ exists: false }));
      if (!info.exists) continue;
      kept[videoId] = entry;
      validFiles.add(entry.filename);
    }

    await writeNativeManifest(kept);

    // Clean up orphaned or incomplete .part files
    try {
      const children = await FileSystem.readDirectoryAsync(dir);
      for (const name of children) {
        if (!validFiles.has(name) || name.endsWith('.part')) {
          await FileSystem.deleteAsync(`${dir}${name}`, { idempotent: true }).catch(() => {});
        }
      }
    } catch {
      // Directory may not exist yet
    }
  }

  /**
   * Prepare an authorized MP4 file in temporary storage (24h max retention),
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

    // 1. Reuse unexpired temporary file (never extend the 24-hour TTL)
    if (Platform.OS === 'web') {
      const existing = webTempCache.get(videoId);
      if (existing) {
        if (now < existing.expiresAt && existing.file) {
          onProgress?.(100);
          return existing;
        }
        webTempCache.delete(videoId);
      }
    } else {
      const manifest = await readNativeManifest();
      const existing = manifest[videoId];
      if (existing) {
        if (now < existing.expiresAt) {
          const info = await FileSystem.getInfoAsync(existing.localUri).catch(() => ({
            exists: false,
          }));
          if (info.exists) {
            onProgress?.(100);
            return {
              videoId: existing.videoId,
              filename: existing.filename,
              createdAt: existing.createdAt,
              expiresAt: existing.expiresAt,
              sizeBytes: existing.sizeBytes,
              localUri: existing.localUri,
            };
          }
        } else {
          await FileSystem.deleteAsync(existing.localUri, { idempotent: true }).catch(() => {});
          delete manifest[videoId];
          await writeNativeManifest(manifest);
        }
      }
    }

    // 2. Prevent duplicate concurrent downloads for the same videoId
    const existingPromise = inFlightDownloads.get(videoId);
    if (existingPromise) {
      return existingPromise;
    }

    const downloadPromise = (async (): Promise<PreparedTempVideo> => {
      const filename = buildSafeFilename(title, videoId);

      if (Platform.OS === 'web') {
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
      }

      // Native Android / iOS: download into FileSystem.cacheDirectory/bhaktireels_temp/
      const dir = getNativeTempDir();
      await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
      const partUri = `${dir}${filename}.part`;
      const finalUri = `${dir}${filename}`;

      onStage?.('downloading');
      const resumable = FileSystem.createDownloadResumable(
        safeUrl,
        partUri,
        {},
        (progressData) => {
          if (progressData.totalBytesExpectedToWrite > 0) {
            const pct = Math.min(
              100,
              Math.round(
                (progressData.totalBytesWritten / progressData.totalBytesExpectedToWrite) * 100
              )
            );
            onProgress?.(pct);
          } else {
            onProgress?.(null);
          }
        }
      );

      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            resumable.cancelAsync().catch(() => {});
          },
          { once: true }
        );
      }

      try {
        const result = await resumable.downloadAsync();
        if (signal?.aborted) {
          throw new DOMException('Download cancelled', 'AbortError');
        }
        if (!result || result.status < 200 || result.status >= 300) {
          throw new Error(`Authorized MP4 download failed (HTTP ${result?.status ?? 'error'}).`);
        }

        onStage?.('validating');
        const info = await FileSystem.getInfoAsync(partUri);
        const sizeBytes =
          info.exists && 'size' in info && typeof info.size === 'number' ? info.size : 0;
        if (!info.exists || sizeBytes < 16 || sizeBytes > MAX_TEMP_MP4_BYTES) {
          throw new Error('Downloaded file failed MP4 size validation.');
        }

        await FileSystem.moveAsync({ from: partUri, to: finalUri });
        const createdAt = Date.now();
        const expiresAt = createdAt + TEMP_RETENTION_MS;

        const manifest = await readNativeManifest();
        manifest[videoId] = {
          videoId,
          filename,
          localUri: finalUri,
          sizeBytes,
          createdAt,
          expiresAt,
        };
        await writeNativeManifest(manifest);

        return {
          videoId,
          filename,
          createdAt,
          expiresAt,
          sizeBytes,
          localUri: finalUri,
        };
      } catch (err) {
        await FileSystem.deleteAsync(partUri, { idempotent: true }).catch(() => {});
        throw err;
      }
    })();

    inFlightDownloads.set(videoId, downloadPromise);
    try {
      return await downloadPromise;
    } finally {
      inFlightDownloads.delete(videoId);
    }
  }
}
