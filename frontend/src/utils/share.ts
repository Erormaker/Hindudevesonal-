import { Linking, Platform } from 'react-native';
import * as Sharing from 'expo-sharing';
import { VideoItem } from '../types/video';
import { TemporaryVideoManager } from './tempVideoManager';

export interface ShareCapabilities {
  supportsWebShare: boolean;
  supportsFileShare: boolean;
  isMobileBrowser: boolean;
  isNativePlatform: boolean;
}

export type WhatsAppStatusStage =
  | 'preparing'
  | 'checking'
  | 'downloading'
  | 'validating'
  | 'sharing'
  | 'opened'
  | 'failed';

export interface WhatsAppStatusMessages {
  noMp4Error: string;
  fileShareUnsupported: string;
  waStatusSuccess: string;
  waStatusDownloaded: string;
  shareCancelled: string;
  invalidMp4File: string;
}

export interface WhatsAppStatusShareResult {
  status: 'shared' | 'no_mp4' | 'unsupported' | 'cancelled';
  message: string;
}

export function detectShareCapabilities(): ShareCapabilities {
  if (Platform.OS !== 'web') {
    return {
      supportsWebShare: true,
      supportsFileShare: true,
      isMobileBrowser: true,
      isNativePlatform: true,
    };
  }

  if (typeof navigator === 'undefined') {
    return {
      supportsWebShare: false,
      supportsFileShare: false,
      isMobileBrowser: false,
      isNativePlatform: false,
    };
  }

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };
  const supportsWebShare = typeof nav.share === 'function';
  let supportsFileShare = false;

  if (supportsWebShare && typeof nav.canShare === 'function' && typeof File !== 'undefined') {
    try {
      const dummyFile = new File([''], 'test.mp4', { type: 'video/mp4' });
      supportsFileShare = nav.canShare({ files: [dummyFile] });
    } catch {
      supportsFileShare = false;
    }
  }

  const ua = typeof navigator.userAgent === 'string' ? navigator.userAgent : '';
  const isMobileBrowser = /Android|iPhone|iPad|iPod/i.test(ua);

  return {
    supportsWebShare,
    supportsFileShare,
    isMobileBrowser,
    isNativePlatform: false,
  };
}

export async function copyVideoLink(video: VideoItem): Promise<boolean> {
  const url = video.youtube_url;
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function shareViaNativeWebShare(video: VideoItem): Promise<boolean> {
  if (Platform.OS !== 'web') {
    await Linking.openURL(
      `https://wa.me/?text=${encodeURIComponent(`${video.title}\n${video.youtube_url}`)}`
    );
    return true;
  }
  if (typeof navigator === 'undefined' || !navigator.share) {
    return false;
  }
  await navigator.share({
    title: video.title,
    text: `${video.title} — ${video.category} (${video.channel_title})`,
    url: video.youtube_url,
  });
  return true;
}

export async function shareMp4FileForWhatsAppStatus(
  video: VideoItem,
  options?: {
    signal?: AbortSignal;
    messages?: Partial<WhatsAppStatusMessages>;
    onProgress?: (percent: number | null) => void;
    onStage?: (stage: WhatsAppStatusStage) => void;
  }
): Promise<WhatsAppStatusShareResult> {
  const msgs = options?.messages;

  options?.onStage?.('preparing');
  await TemporaryVideoManager.cleanupExpired();

  options?.onStage?.('checking');
  if (!video.downloadable || !video.mp4_url) {
    return {
      status: 'no_mp4',
      message:
        msgs?.noMp4Error ||
        'YouTube videos cannot be converted into MP4 files. Only separately authorized MP4 sources can be shared as an MP4 video file to WhatsApp Status.',
    };
  }

  const prepared = await TemporaryVideoManager.prepareTemporaryMp4({
    videoId: video.video_id,
    title: video.title,
    mp4Url: video.mp4_url,
    signal: options?.signal,
    onProgress: options?.onProgress,
    onStage: (mgrStage) => {
      if (mgrStage === 'downloading') options?.onStage?.('downloading');
      else if (mgrStage === 'validating') options?.onStage?.('validating');
    },
  });

  // Android & iOS native implementation: share temporary file URI with video/mp4 MIME type
  if (Platform.OS !== 'web') {
    if (!prepared.localUri) {
      throw new Error(msgs?.invalidMp4File || 'Temporary MP4 file path is missing.');
    }
    const canShare = await Sharing.isAvailableAsync();
    if (!canShare) {
      return {
        status: 'unsupported',
        message:
          msgs?.fileShareUnsupported ||
          'Native file sharing is unavailable on this device.',
      };
    }

    options?.onStage?.('sharing');
    await Sharing.shareAsync(prepared.localUri, {
      mimeType: 'video/mp4',
      UTI: 'public.mpeg-4',
      dialogTitle: video.title,
    });
    options?.onStage?.('opened');

    return {
      status: 'shared',
      message:
        msgs?.waStatusSuccess ||
        'Select WhatsApp → My Status in your device share sheet to post the MP4 video.',
    };
  }

  // Web implementation: Web Share API with File attachment
  if (typeof navigator === 'undefined' || !prepared.file || !prepared.blob) {
    return {
      status: 'unsupported',
      message:
        msgs?.fileShareUnsupported ||
        'Web Share API with file support is required for direct video file sharing.',
    };
  }

  const nav = navigator as Navigator & {
    canShare?: (data?: ShareData) => boolean;
  };

  if (
    typeof nav.share !== 'function' ||
    typeof nav.canShare !== 'function' ||
    !nav.canShare({ files: [prepared.file] })
  ) {
    // Fallback for unsupported browsers: download the validated temporary blob for manual Status upload
    const objectUrl = URL.createObjectURL(prepared.blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = prepared.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
    }

    return {
      status: 'unsupported',
      message:
        msgs?.waStatusDownloaded ||
        'Your current browser does not support Web Share API file sharing. The MP4 was saved to your device so you can upload it to WhatsApp Status manually.',
    };
  }

  options?.onStage?.('sharing');
  try {
    await nav.share({
      files: [prepared.file],
      title: video.title,
      text: `${video.title} — ${video.category}`,
    });
    options?.onStage?.('opened');
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 'cancelled',
        message: msgs?.shareCancelled || 'Sharing was cancelled.',
      };
    }
    throw err;
  }

  return {
    status: 'shared',
    message:
      msgs?.waStatusSuccess ||
      'Select WhatsApp → My Status in your device share sheet to post the MP4 video.',
  };
}

export async function openSocialShareTarget(
  target: 'whatsapp' | 'whatsapp_business' | 'telegram' | 'facebook' | 'instagram' | 'snapchat',
  video: VideoItem
): Promise<{ opened: boolean; message?: string }> {
  const encodedUrl = encodeURIComponent(video.youtube_url);
  const encodedText = encodeURIComponent(
    `🙏 ${video.title}\n${video.category} • ${video.channel_title}\n${video.youtube_url}`
  );

  let shareUrl = '';
  switch (target) {
    case 'whatsapp':
      shareUrl = `https://wa.me/?text=${encodedText}`;
      break;
    case 'whatsapp_business':
      shareUrl = `https://api.whatsapp.com/send?text=${encodedText}`;
      break;
    case 'telegram':
      shareUrl = `https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(video.title)}`;
      break;
    case 'facebook':
      shareUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;
      break;
    case 'instagram':
    case 'snapchat': {
      const copied = await copyVideoLink(video);
      return {
        opened: false,
        message: copied
          ? `Link copied! Open ${target === 'instagram' ? 'Instagram' : 'Snapchat'} to paste and share.`
          : `Copy the link and share it in ${target === 'instagram' ? 'Instagram' : 'Snapchat'}.`,
      };
    }
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.open(shareUrl, '_blank', 'noopener,noreferrer');
    return { opened: true };
  }

  const canOpen = await Linking.canOpenURL(shareUrl);
  if (canOpen) {
    await Linking.openURL(shareUrl);
    return { opened: true };
  }
  return { opened: false, message: 'Could not open external app.' };
}
