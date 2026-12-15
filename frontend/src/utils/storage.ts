import { Platform } from 'react-native';
import { AppLanguage, UserPreferences } from '../types/video';

const PREFS_KEY = 'hindu_devotional_reels_prefs_v1';
const WATCHED_KEY = 'hindu_devotional_watched_ids_v1';
const MAX_WATCHED_HISTORY = 60;

const DEFAULT_PREFS: UserPreferences = {
  autoplay: true,
  mutedByDefault: true,
  lastCategory: null,
  language: 'en',
};

export function loadPreferences(): UserPreferences {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_PREFS;
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const lang: AppLanguage = parsed.language === 'ta' ? 'ta' : 'en';
    return {
      autoplay: typeof parsed.autoplay === 'boolean' ? parsed.autoplay : DEFAULT_PREFS.autoplay,
      mutedByDefault:
        typeof parsed.mutedByDefault === 'boolean'
          ? parsed.mutedByDefault
          : DEFAULT_PREFS.mutedByDefault,
      lastCategory:
        typeof parsed.lastCategory === 'string' || parsed.lastCategory === null
          ? parsed.lastCategory
          : null,
      language: lang,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPreferences(): UserPreferences {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(PREFS_KEY);
    } catch {
      // Ignore
    }
  }
  return DEFAULT_PREFS;
}

export function loadWatchedIds(): string[] {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(WATCHED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function markVideoWatched(videoId: string): string[] {
  if (!videoId) return loadWatchedIds();
  const current = loadWatchedIds().filter((id) => id !== videoId);
  current.push(videoId);
  const trimmed =
    current.length > MAX_WATCHED_HISTORY
      ? current.slice(current.length - MAX_WATCHED_HISTORY)
      : current;

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(WATCHED_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore quota errors
    }
  }
  return trimmed;
}
