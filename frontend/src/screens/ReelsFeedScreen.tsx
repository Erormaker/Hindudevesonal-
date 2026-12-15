import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  PanResponder,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReelCard } from '../components/ReelCard';
import { TranslationStrings } from '../i18n/translations';
import { COLORS } from '../theme/colors';
import { CategoryInfo, VideoItem } from '../types/video';

interface ReelsFeedScreenProps {
  videos: VideoItem[];
  categories: CategoryInfo[];
  selectedCategory: string | null;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  autoplay: boolean;
  mutedByDefault: boolean;
  initialVideoIndex: number;
  downloadProgressById: Record<string, number | null>;
  downloadingIds: Record<string, boolean>;
  t: TranslationStrings;
  onSelectCategory: (slug: string | null) => void;
  onOpenSearch: () => void;
  onRefresh: () => void;
  onLoadMore: () => void;
  onSharePress: (video: VideoItem) => void;
  onDownloadPress: (video: VideoItem) => void;
  onVideoWatched?: (videoId: string) => void;
}

export const ReelsFeedScreen: React.FC<ReelsFeedScreenProps> = ({
  videos,
  categories,
  selectedCategory,
  isLoading,
  isLoadingMore,
  error,
  autoplay,
  mutedByDefault,
  initialVideoIndex,
  downloadProgressById,
  downloadingIds,
  t,
  onSelectCategory,
  onOpenSearch,
  onRefresh,
  onLoadMore,
  onSharePress,
  onDownloadPress,
  onVideoWatched,
}) => {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<VideoItem> | null>(null);
  const [activeIndex, setActiveIndex] = useState(initialVideoIndex);
  const [isPlaying, setIsPlaying] = useState(autoplay);
  const [isMuted, setIsMuted] = useState(mutedByDefault);

  // Reserve space for safe area insets + top header (56) + bottom nav (64)
  const topBarHeight = 56;
  const bottomNavHeight = 64;
  const feedHeight = Math.max(
    340,
    height - insets.top - insets.bottom - topBarHeight - bottomNavHeight
  );

  // Swipe down on the top header to refresh the feed
  const headerPanResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_: unknown, gestureState: { dy: number; dx: number }) =>
        gestureState.dy > 16 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx),
      onPanResponderRelease: (_: unknown, gestureState: { dy: number }) => {
        if (gestureState.dy > 40) {
          onRefresh();
        }
      },
    })
  ).current;

  useEffect(() => {
    setActiveIndex(initialVideoIndex);
    setIsPlaying(autoplay);
    if (videos.length > 0 && initialVideoIndex > 0 && initialVideoIndex < videos.length) {
      setTimeout(() => {
        listRef.current?.scrollToIndex({ index: initialVideoIndex, animated: false });
      }, 60);
    }
  }, [initialVideoIndex, videos.length, autoplay]);

  useEffect(() => {
    setIsMuted(mutedByDefault);
  }, [mutedByDefault]);

  // Record active video as watched & ensure newly scrolled reel autoplays without showing pause icon
  useEffect(() => {
    setIsPlaying(autoplay);
    const activeVideo = videos[activeIndex];
    if (activeVideo?.video_id) {
      onVideoWatched?.(activeVideo.video_id);
    }
  }, [activeIndex, videos, autoplay, onVideoWatched]);

  // Desktop keyboard arrow navigation (Up / Down)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' && activeIndex < videos.length - 1) {
        e.preventDefault();
        const next = activeIndex + 1;
        setActiveIndex(next);
        listRef.current?.scrollToIndex({ index: next, animated: true });
      } else if (e.key === 'ArrowUp' && activeIndex > 0) {
        e.preventDefault();
        const prev = activeIndex - 1;
        setActiveIndex(prev);
        listRef.current?.scrollToIndex({ index: prev, animated: true });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, videos.length]);

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<{ index?: number | null }> }) => {
      const idx = viewableItems[0]?.index;
      if (typeof idx === 'number') {
        setActiveIndex(idx);
      }
    }
  ).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
  }).current;

  const renderItem = useCallback(
    ({ item, index }: { item: VideoItem; index: number }) => {
      const active = index === activeIndex;
      return (
        <ReelCard
          video={item}
          isActive={active}
          isPlaying={active && isPlaying}
          isMuted={isMuted}
          downloadProgress={downloadProgressById[item.video_id] ?? null}
          isDownloading={Boolean(downloadingIds[item.video_id])}
          t={t}
          onTogglePlay={() => setIsPlaying((prev) => !prev)}
          onToggleMute={() => setIsMuted((prev) => !prev)}
          onSharePress={onSharePress}
          onDownloadPress={onDownloadPress}
          cardHeight={feedHeight}
          cardWidth={width}
        />
      );
    },
    [
      activeIndex,
      isPlaying,
      isMuted,
      downloadProgressById,
      downloadingIds,
      t,
      onSharePress,
      onDownloadPress,
      feedHeight,
      width,
    ]
  );

  return (
    <View style={styles.container}>
      {/* Top Header with Logo + Search Icon (Swipe down on header to refresh) */}
      <View {...headerPanResponder.panHandlers}>
        <LinearGradient
          colors={[COLORS.navyDeep, COLORS.navyPrimary]}
          style={styles.topHeader}
        >
          <View style={styles.logoRow}>
            <Image
              source={{ uri: '/logo.jpg' }}
              style={styles.logoEmblem}
              resizeMode="cover"
            />
            <View>
              <Text style={styles.appName}>{t.appName}</Text>
              <Text style={styles.appTagline}>{t.appTagline}</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={onOpenSearch}
              accessibilityLabel="Search devotional videos"
            >
              <Ionicons name="search" size={20} color={COLORS.white} />
            </Pressable>
          </View>
        </LinearGradient>
      </View>

      {/* Main Reels Feed */}
      <View style={[styles.feedContainer, { height: feedHeight }]}>
        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={COLORS.gold} />
          </View>
        ) : error ? (
          <View style={styles.centerState}>
            <Ionicons name="cloud-offline-outline" size={48} color={COLORS.saffronBright} />
            <Text style={styles.stateTitle}>{t.feed.errorTitle}</Text>
            <Text style={styles.stateSubtitle}>{error}</Text>
            <Pressable style={styles.retryBtn} onPress={onRefresh}>
              <Ionicons name="refresh" size={18} color={COLORS.navyDeep} />
              <Text style={styles.retryBtnText}>{t.feed.tryAgain}</Text>
            </Pressable>
          </View>
        ) : videos.length === 0 ? (
          <View style={styles.centerState}>
            <Ionicons name="videocam-off-outline" size={48} color={COLORS.goldWarm} />
            <Text style={styles.stateTitle}>{t.feed.emptyTitle}</Text>
            <Text style={styles.stateSubtitle}>{t.feed.emptySubtitle}</Text>
            <Pressable style={styles.retryBtn} onPress={onRefresh}>
              <Text style={styles.retryBtnText}>{t.feed.reloadFeed}</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={videos}
            keyExtractor={(item: VideoItem) => item.video_id}
            style={{ height: feedHeight }}
            renderItem={renderItem}
            refreshControl={
              <RefreshControl
                refreshing={isLoading}
                onRefresh={onRefresh}
                tintColor={COLORS.gold}
                colors={[COLORS.saffron, COLORS.gold]}
              />
            }
            pagingEnabled
            snapToInterval={feedHeight}
            snapToAlignment="start"
            decelerationRate="fast"
            showsVerticalScrollIndicator={false}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            onEndReached={onLoadMore}
            onEndReachedThreshold={0.4}
            getItemLayout={(_: unknown, index: number) => ({
              length: feedHeight,
              offset: feedHeight * index,
              index,
            })}
            ListFooterComponent={
              isLoadingMore ? (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color={COLORS.gold} />
                  <Text style={styles.footerLoaderText}>{t.feed.loadingMore}</Text>
                </View>
              ) : undefined
            }
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.navyDeep,
  },
  topHeader: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navyBorder,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoEmblem: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.gold,
  },
  appName: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  appTagline: {
    color: COLORS.goldWarm,
    fontSize: 10,
    fontWeight: '600',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.navyCard,
    borderWidth: 1,
    borderColor: COLORS.navyBorder,
    justifyContent: 'center',
    alignItems: 'center',
  },
  categoryStripWrap: {
    height: 46,
    backgroundColor: COLORS.navyPrimary,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.navyBorder,
    justifyContent: 'center',
  },
  categoryStrip: {
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.navyCard,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  categoryPillActive: {
    backgroundColor: COLORS.saffron,
    borderColor: COLORS.gold,
  },
  categoryPillText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  categoryPillTextActive: {
    color: COLORS.white,
    fontWeight: '800',
  },
  feedContainer: {
    width: '100%',
    backgroundColor: COLORS.navyDeep,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    gap: 10,
  },
  stateTitle: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 380,
    lineHeight: 19,
  },
  retryBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.gold,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
  },
  retryBtnText: {
    color: COLORS.navyDeep,
    fontWeight: '800',
    fontSize: 13,
  },
  footerLoader: {
    paddingVertical: 18,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  footerLoaderText: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },
});
