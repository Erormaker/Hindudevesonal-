import React from 'react';
import {
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { VideoItem } from '../types/video';
import { YouTubeReelPlayer } from './YouTubeReelPlayer';

interface ReelCardProps {
  video: VideoItem;
  isActive: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  downloadProgress: number | null;
  isDownloading: boolean;
  t: TranslationStrings;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onSharePress: (video: VideoItem) => void;
  onDownloadPress: (video: VideoItem) => void;
  cardHeight: number;
  cardWidth: number;
}

export const ReelCard: React.FC<ReelCardProps> = ({
  video,
  isActive,
  isPlaying,
  isMuted,
  t,
  onTogglePlay,
  onToggleMute,
  onSharePress,
  cardHeight,
  cardWidth,
}) => {
  const handleOpenYouTube = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(video.youtube_url, '_blank', 'noopener,noreferrer');
    } else {
      Linking.openURL(video.youtube_url);
    }
  };

  return (
    <View
      style={[
        styles.outerContainer,
        {
          height: cardHeight,
          width: cardWidth,
        },
      ]}
    >
      <View style={styles.reelFrame}>
        <YouTubeReelPlayer
          video={video}
          isActive={isActive}
          isPlaying={isPlaying}
          isMuted={isMuted}
          t={t}
          onTogglePlay={onTogglePlay}
          onOpenExternal={handleOpenYouTube}
        />

        {/* Bottom gradient for title legibility */}
        <LinearGradient
          colors={['transparent', 'rgba(7,11,30,0.6)', 'rgba(7,11,30,0.92)']}
          style={styles.bottomGradient}
          pointerEvents="none"
        />

        {/* Right-side vertical Reels action bar: ONLY Sound & Share */}
        <View style={styles.rightActions}>
          <Pressable
            style={styles.actionBtn}
            onPress={onToggleMute}
            accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
          >
            <View style={styles.actionIconCircle}>
              <Ionicons
                name={isMuted ? 'volume-mute' : 'volume-high'}
                size={22}
                color={isMuted ? COLORS.saffronBright : COLORS.white}
              />
            </View>
            <Text style={styles.actionLabel}>{isMuted ? t.reel.muted : t.reel.sound}</Text>
          </Pressable>

          <Pressable
            style={styles.actionBtn}
            onPress={() => onSharePress(video)}
            accessibilityLabel="Share video"
          >
            <View style={[styles.actionIconCircle, styles.shareCircle]}>
              <Ionicons name="share-social" size={22} color={COLORS.white} />
            </View>
            <Text style={styles.actionLabel}>{t.reel.share}</Text>
          </Pressable>
        </View>

        {/* Bottom-left clean title only (no YouTube Shorts / category / channel badges) */}
        <View style={styles.metadataContainer} pointerEvents="box-none">
          <Text style={styles.videoTitle} numberOfLines={2}>
            {video.title}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.navyDeep,
    paddingVertical: Platform.OS === 'web' ? 6 : 0,
  },
  reelFrame: {
    width: '100%',
    maxWidth: 450,
    height: '100%',
    aspectRatio: Platform.OS === 'web' ? undefined : 9 / 16,
    borderRadius: Platform.OS === 'web' ? 18 : 0,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: Platform.OS === 'web' ? 1 : 0,
    borderColor: COLORS.navyBorder,
    position: 'relative',
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 180,
    zIndex: 5,
  },
  rightActions: {
    position: 'absolute',
    right: 12,
    bottom: 28,
    zIndex: 10,
    alignItems: 'center',
    gap: 16,
  },
  actionBtn: {
    alignItems: 'center',
    gap: 4,
  },
  actionIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(11, 16, 38, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shareCircle: {
    backgroundColor: 'rgba(255, 107, 0, 0.88)',
    borderColor: COLORS.gold,
  },
  actionLabel: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  metadataContainer: {
    position: 'absolute',
    left: 14,
    right: 78,
    bottom: 28,
    zIndex: 10,
  },
  videoTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
});
