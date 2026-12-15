import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { VideoItem } from '../types/video';

interface YouTubeReelPlayerProps {
  video: VideoItem;
  isActive: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  t: TranslationStrings;
  onTogglePlay: () => void;
  onOpenExternal: () => void;
}

export const YouTubeReelPlayer: React.FC<YouTubeReelPlayerProps> = ({
  video,
  isActive,
  isPlaying,
  isMuted,
  t,
  onTogglePlay,
  onOpenExternal,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const isAuthorizedMp4 = video.source === 'authorized_mp4' && Boolean(video.mp4_url);

  const sendPlayerCommand = (func: string, args: unknown[] = []) => {
    if (Platform.OS !== 'web' || !iframeRef.current?.contentWindow) return;
    try {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args,
        }),
        'https://www.youtube.com'
      );
    } catch {
      // Ignore cross-origin postMessage errors before iframe is ready
    }
  };

  useEffect(() => {
    if (isAuthorizedMp4 && videoRef.current) {
      if (isActive && isPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
      return;
    }
    if (!isActive) {
      sendPlayerCommand('pauseVideo');
      return;
    }
    if (isPlaying) {
      sendPlayerCommand('playVideo');
    } else {
      sendPlayerCommand('pauseVideo');
    }
  }, [isActive, isPlaying, isAuthorizedMp4]);

  useEffect(() => {
    if (isAuthorizedMp4 && videoRef.current) {
      videoRef.current.muted = isMuted;
      return;
    }
    if (isMuted) {
      sendPlayerCommand('mute');
    } else {
      sendPlayerCommand('unMute');
    }
  }, [isMuted, isActive, isAuthorizedMp4]);

  const originParam =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `&origin=${encodeURIComponent(window.location.origin)}`
      : '';

  const embedSrc =
    `https://www.youtube.com/embed/${encodeURIComponent(video.video_id)}` +
    `?enablejsapi=1&rel=0&modestbranding=1&playsinline=1&controls=0&disablekb=1&fs=0&iv_load_policy=3&loop=1&playlist=${encodeURIComponent(
      video.video_id
    )}` +
    `&autoplay=${isActive && isPlaying ? '1' : '0'}` +
    `&mute=${isMuted ? '1' : '0'}` +
    originParam;

  return (
    <View style={styles.container}>
      <Image
        source={{ uri: video.thumbnail_url }}
        style={styles.poster}
        resizeMode="cover"
      />

      {Platform.OS === 'web' && !hasError ? (
        isAuthorizedMp4 && video.mp4_url ? (
          <video
            ref={videoRef}
            src={video.mp4_url}
            poster={video.thumbnail_url || undefined}
            autoPlay={isActive && isPlaying}
            muted={isMuted}
            loop
            playsInline
            onLoadedData={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              backgroundColor: '#000',
            }}
          />
        ) : (
          <iframe
            ref={iframeRef}
            src={embedSrc}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            onLoad={() => {
              setIsLoading(false);
              if (!isActive || !isPlaying) {
                sendPlayerCommand('pauseVideo');
              }
              if (isMuted) {
                sendPlayerCommand('mute');
              }
            }}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              border: 'none',
              backgroundColor: '#000',
              pointerEvents: 'none',
            }}
          />
        )
      ) : null}

      {Platform.OS !== 'web' && !hasError ? (
        isActive ? (
          <WebView
            source={{
              uri: isAuthorizedMp4 && video.mp4_url ? video.mp4_url : embedSrc,
            }}
            style={styles.nativeWebView}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            javaScriptEnabled
            domStorageEnabled
            scrollEnabled={false}
            onLoadEnd={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
          />
        ) : null
      ) : null}

      {/* Transparent tap overlay: play/pause badge only appears when active reel is tapped by user */}
      <Pressable style={styles.tapOverlay} onPress={onTogglePlay} accessibilityLabel="Toggle playback">
        {isActive && !isPlaying && !isLoading && !hasError ? (
          <View style={styles.centerPlayBadge}>
            <Ionicons name="play" size={38} color={COLORS.white} style={{ marginLeft: 4 }} />
          </View>
        ) : null}
      </Pressable>

      {isLoading && !hasError ? (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color={COLORS.gold} />
        </View>
      ) : null}

      {hasError ? (
        <View style={styles.errorOverlay}>
          <Ionicons name="alert-circle-outline" size={44} color={COLORS.saffronBright} />
          <Text style={styles.errorTitle}>{t.reel.embedErrorTitle}</Text>
          <Text style={styles.errorSubtitle}>{t.reel.embedErrorSubtitle}</Text>
          <Pressable style={styles.youtubeFallbackBtn} onPress={onOpenExternal}>
            <Ionicons name="logo-youtube" size={18} color={COLORS.white} />
            <Text style={styles.youtubeFallbackText}>{t.reel.watchOnYoutube}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
    position: 'relative',
    overflow: 'hidden',
  },
  poster: {
    ...StyleSheet.absoluteFill,
    opacity: 0.45,
  },
  nativeWebView: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000',
  },
  tapOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  centerPlayBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(11, 16, 38, 0.72)',
    borderWidth: 1.5,
    borderColor: COLORS.gold,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(7, 11, 30, 0.55)',
    zIndex: 3,
    gap: 10,
  },
  loadingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(7, 11, 30, 0.88)',
    padding: 24,
    zIndex: 4,
    gap: 10,
  },
  errorTitle: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorSubtitle: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  youtubeFallbackBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FF0000',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
  },
  youtubeFallbackText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
});
