import { Platform } from 'react-native';
import { VideoItem } from '../types/video';

export interface DownloadProgress {
  percent: number | null;
  loadedBytes: number;
  totalBytes: number | null;
}

function sanitizeFilename(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9_\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'devotional_reel';
}

export async function downloadAuthorizedMp4(
  video: VideoItem,
  onProgress?: (progress: DownloadProgress) => void
): Promise<string> {
  if (!video.downloadable || !video.mp4_url) {
    throw new Error(
      'Download is unavailable for YouTube-hosted videos. Only separately authorized MP4 files can be downloaded.'
    );
  }

  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    throw new Error('Direct MP4 download is currently supported on web browsers.');
  }

  const response = await fetch(video.mp4_url);
  if (!response.ok) {
    throw new Error(`Download failed with HTTP ${response.status}`);
  }

  const contentLengthHeader = response.headers.get('content-length');
  const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : null;

  let blob: Blob;
  if (response.body) {
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loadedBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        loadedBytes += value.byteLength;
        const percent =
          totalBytes && totalBytes > 0
            ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
            : null;
        onProgress?.({ percent, loadedBytes, totalBytes });
      }
    }
    blob = new Blob(chunks as BlobPart[], { type: 'video/mp4' });
  } else {
    blob = await response.blob();
    onProgress?.({ percent: 100, loadedBytes: blob.size, totalBytes: blob.size });
  }

  const filename = `${sanitizeFilename(video.title)}.mp4`;
  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
  }

  return filename;
}
