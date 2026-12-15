export interface CategoryInfo {
  id: string;
  name: string;
  slug: string;
  query: string;
  icon: string;
  description: string;
  accent_color: string;
}

export interface VideoItem {
  video_id: string;
  title: string;
  description: string;
  thumbnail_url: string;
  channel_title: string;
  published_at: string;
  duration: string | null;
  duration_seconds: number | null;
  category: string;
  embed_url: string;
  youtube_url: string;
  source: string;
  downloadable: boolean;
  mp4_url: string | null;
}

export interface VideoFeedResponse {
  videos: VideoItem[];
  category: string | null;
  query: string | null;
  next_page_token: string | null;
  prev_page_token: string | null;
  total_results: number;
  cached: boolean;
}

export interface CategoriesResponse {
  categories: CategoryInfo[];
  total: number;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  youtube_api_configured: boolean;
  google_search_configured?: boolean;
  database: string;
  cache_ttl_seconds: number;
}

export type AppLanguage = 'en' | 'ta';

export interface UserPreferences {
  autoplay: boolean;
  mutedByDefault: boolean;
  lastCategory: string | null;
  language: AppLanguage;
}

export type TabKey = 'home' | 'categories' | 'search' | 'settings';
