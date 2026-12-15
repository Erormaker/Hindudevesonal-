import React, { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ShareBottomSheet } from './src/components/ShareBottomSheet';
import { DEFAULT_CATEGORIES } from './src/data/categories';
import { getTranslations } from './src/i18n/translations';
import { CategoriesScreen } from './src/screens/CategoriesScreen';
import { ReelsFeedScreen } from './src/screens/ReelsFeedScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { fetchCategories, fetchVideos } from './src/services/api';
import { COLORS } from './src/theme/colors';
import { CategoryInfo, TabKey, UserPreferences, VideoItem } from './src/types/video';
import { downloadAuthorizedMp4 } from './src/utils/download';
import {
  clearPreferences,
  loadPreferences,
  loadWatchedIds,
  markVideoWatched,
  savePreferences,
} from './src/utils/storage';
import { TemporaryVideoManager } from './src/utils/tempVideoManager';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const BOTTOM_TABS: Array<{
  key: TabKey;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'home', icon: 'home-outline', activeIcon: 'home' },
  { key: 'categories', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'search', icon: 'search-outline', activeIcon: 'search' },
  { key: 'settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [categories, setCategories] = useState<CategoryInfo[]>(DEFAULT_CATEGORIES);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(
    () => loadPreferences().lastCategory
  );
  const t = getTranslations(preferences.language);

  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | null>(null);
  const [initialVideoIndex, setInitialVideoIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [shareVideo, setShareVideo] = useState<VideoItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [downloadProgressById, setDownloadProgressById] = useState<
    Record<string, number | null>
  >({});
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>({});

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3600);
  }, []);

  const loadCategoriesList = useCallback(async () => {
    try {
      const res = await fetchCategories();
      setCategories(res.categories);
    } catch {
      // Categories error will surface if feed also fails
    }
  }, []);

  const loadFeed = useCallback(
    async (categorySlug: string | null) => {
      setIsLoading(true);
      setError(null);
      setVideos([]);
      setNextPageToken(null);
      setInitialVideoIndex(0);
      try {
        const watchedList = loadWatchedIds();
        const watchedSet = new Set(watchedList);

        // Single fast request (<= 3-4s) instead of sequential multi-page loops
        const res = await fetchVideos({
          category: categorySlug,
          maxResults: 25,
        });

        const uniqueMap = new Map<string, VideoItem>();
        for (const v of res.videos) {
          if (!uniqueMap.has(v.video_id)) {
            uniqueMap.set(v.video_id, v);
          }
        }
        const uniqueVideos = Array.from(uniqueMap.values());
        const unwatched = uniqueVideos.filter((v) => !watchedSet.has(v.video_id));

        const finalFeed =
          unwatched.length > 0
            ? shuffleArray(unwatched)
            : shuffleArray(uniqueVideos);

        setVideos(finalFeed);
        setNextPageToken(res.next_page_token);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load devotional reels.');
        setVideos([]);
        setNextPageToken(null);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    loadCategoriesList();
    loadFeed(selectedCategory);
  }, [loadCategoriesList, loadFeed, selectedCategory]);

  // Run 24-hour temporary MP4 cleanup on startup and periodically every 15 minutes
  useEffect(() => {
    TemporaryVideoManager.cleanupExpired().catch(() => {});
    const timer = setInterval(() => {
      TemporaryVideoManager.cleanupExpired().catch(() => {});
    }, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSelectCategory = useCallback(
    (slug: string | null) => {
      const isSame = slug === selectedCategory;
      setSelectedCategory(slug);
      const nextPrefs = { ...preferences, lastCategory: slug };
      setPreferences(nextPrefs);
      savePreferences(nextPrefs);
      setActiveTab('home');
      if (isSame) {
        loadFeed(slug);
      }
    },
    [preferences, selectedCategory, loadFeed]
  );

  const handleLoadMore = useCallback(async () => {
    if (isLoading || isLoadingMore || !nextPageToken) return;
    setIsLoadingMore(true);
    try {
      const watchedSet = new Set(loadWatchedIds());
      const res = await fetchVideos({
        category: selectedCategory,
        pageToken: nextPageToken,
        maxResults: 25,
      });
      setVideos((prev) => {
        const existingIds = new Set(prev.map((v) => v.video_id));
        const fresh = res.videos.filter(
          (v) => !existingIds.has(v.video_id) && !watchedSet.has(v.video_id)
        );
        return [...prev, ...shuffleArray(fresh)];
      });
      setNextPageToken(res.next_page_token);
    } catch {
      // Ignore silent pagination failure
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoading, isLoadingMore, nextPageToken, selectedCategory]);

  const handleOpenSearchVideosInReels = useCallback(
    (searchResults: VideoItem[], startIndex: number) => {
      setVideos(searchResults);
      setNextPageToken(null);
      setError(null);
      setIsLoading(false);
      setInitialVideoIndex(startIndex);
      setActiveTab('home');
    },
    []
  );

  const handleDownloadPress = useCallback(
    async (video: VideoItem) => {
      if (!video.downloadable || !video.mp4_url) {
        showToast(
          'YouTube-hosted videos cannot be downloaded. Only separately authorized MP4 files are downloadable.'
        );
        return;
      }
      setDownloadingIds((prev) => ({ ...prev, [video.video_id]: true }));
      setDownloadProgressById((prev) => ({ ...prev, [video.video_id]: 0 }));
      try {
        const filename = await downloadAuthorizedMp4(video, (progress) => {
          setDownloadProgressById((prev) => ({
            ...prev,
            [video.video_id]: progress.percent,
          }));
        });
        showToast(`Downloaded ${filename}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Download failed.');
      } finally {
        setDownloadingIds((prev) => ({ ...prev, [video.video_id]: false }));
      }
    },
    [showToast]
  );

  const handleUpdatePreferences = useCallback((next: UserPreferences) => {
    setPreferences(next);
    savePreferences(next);
  }, []);

  const handleResetPreferences = useCallback(() => {
    const defaults = clearPreferences();
    setPreferences(defaults);
    setSelectedCategory(null);
    showToast(getTranslations(defaults.language).settings.prefsCleared);
  }, [showToast]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
        <StatusBar barStyle="light-content" />

      <View style={styles.mainContent}>
        {activeTab === 'home' ? (
          <ReelsFeedScreen
            videos={videos}
            categories={categories}
            selectedCategory={selectedCategory}
            isLoading={isLoading}
            isLoadingMore={isLoadingMore}
            error={error}
            autoplay={preferences.autoplay}
            mutedByDefault={preferences.mutedByDefault}
            initialVideoIndex={initialVideoIndex}
            downloadProgressById={downloadProgressById}
            downloadingIds={downloadingIds}
            t={t}
            onSelectCategory={handleSelectCategory}
            onOpenSearch={() => setActiveTab('search')}
            onRefresh={() => loadFeed(selectedCategory)}
            onLoadMore={handleLoadMore}
            onSharePress={(video) => setShareVideo(video)}
            onDownloadPress={handleDownloadPress}
            onVideoWatched={(videoId) => markVideoWatched(videoId)}
          />
        ) : null}

        {activeTab === 'categories' ? (
          <CategoriesScreen
            categories={categories}
            selectedCategory={selectedCategory}
            t={t}
            onSelectCategory={(slug) => handleSelectCategory(slug)}
          />
        ) : null}

        {activeTab === 'search' ? (
          <SearchScreen
            t={t}
            language={preferences.language}
            onOpenVideosInReels={handleOpenSearchVideosInReels}
          />
        ) : null}

        {activeTab === 'settings' ? (
          <SettingsScreen
            preferences={preferences}
            t={t}
            onUpdatePreferences={handleUpdatePreferences}
            onResetPreferences={handleResetPreferences}
          />
        ) : null}
      </View>

      {toastMessage ? (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      ) : null}

      {/* Bottom Navigation Bar */}
      <View style={styles.bottomNav}>
        {BOTTOM_TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          const label = t.tabs[tab.key];
          return (
            <Pressable
              key={tab.key}
              style={styles.navItem}
              onPress={() => setActiveTab(tab.key)}
              accessibilityLabel={label}
            >
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={22}
                color={isActive ? COLORS.gold : COLORS.textMuted}
              />
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ShareBottomSheet
        visible={shareVideo !== null}
        video={shareVideo}
        t={t}
        onClose={() => setShareVideo(null)}
      />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.navyDeep,
    ...(Platform.OS === 'web' ? { height: '100vh' as unknown as number } : {}),
  },
  mainContent: {
    flex: 1,
  },
  bottomNav: {
    height: 64,
    backgroundColor: COLORS.navyPrimary,
    borderTopWidth: 1,
    borderTopColor: COLORS.navyBorder,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  navItem: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  navLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  navLabelActive: {
    color: COLORS.gold,
    fontWeight: '800',
  },
  toast: {
    position: 'absolute',
    bottom: 78,
    left: 16,
    right: 16,
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: COLORS.navyElevated,
    borderWidth: 1,
    borderColor: COLORS.gold,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    zIndex: 50,
  },
  toastText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
