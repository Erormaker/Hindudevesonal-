import { NativeModules, Platform } from 'react-native';
import {
  CategoriesResponse,
  HealthResponse,
  VideoFeedResponse,
  VideoItem,
} from '../types/video';

function resolveApiBaseUrl(): string {
  const envUrl = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL || ''
  ).trim();
  if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
    return envUrl.replace(/\/+$/, '');
  }

  if (Platform.OS !== 'web') {
    const scriptUrl: string | undefined = NativeModules?.SourceCode?.scriptURL;
    if (scriptUrl) {
      try {
        const host = new URL(scriptUrl).hostname;
        if (host && host !== 'localhost' && host !== '127.0.0.1') {
          return `http://${host}:8000`;
        }
      } catch {
        // Ignore malformed scriptURL
      }
    }
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:8000';
    }
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const host = window.location.hostname;
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      return window.location.origin.replace(/\/+$/, '');
    }
  }

  return (envUrl || 'http://localhost:8000').replace(/\/+$/, '');
}

const API_BASE_URL = resolveApiBaseUrl();

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function requestJson<T>(path: string): Promise<T> {
  const url = `${API_BASE_URL}${path}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError(
        `Request timed out reaching ${API_BASE_URL}. Ensure your phone and PC are on the same Wi-Fi and port 8000 is open.`,
        408
      );
    }
    throw new ApiError(
      `Unable to reach backend API at ${API_BASE_URL}. Please ensure FastAPI is running.`,
      0
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data?.detail) {
        detail = String(data.detail);
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new ApiError(detail, response.status);
  }

  return (await response.json()) as T;
}

export function getApiBaseUrl(): string {
  return API_BASE_URL;
}

export async function fetchHealth(): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/health');
}

export async function fetchCategories(): Promise<CategoriesResponse> {
  return requestJson<CategoriesResponse>('/api/categories');
}

export async function fetchVideos(params?: {
  category?: string | null;
  pageToken?: string | null;
  maxResults?: number;
}): Promise<VideoFeedResponse> {
  const search = new URLSearchParams();
  if (params?.pageToken) search.set('page_token', params.pageToken);
  if (params?.maxResults) search.set('max_results', String(params.maxResults));
  const qs = search.toString();

  if (params?.category) {
    const slug = encodeURIComponent(params.category);
    return requestJson<VideoFeedResponse>(
      `/api/videos/category/${slug}${qs ? `?${qs}` : ''}`
    );
  }
  return requestJson<VideoFeedResponse>(`/api/videos${qs ? `?${qs}` : ''}`);
}

export async function searchVideos(params: {
  q: string;
  pageToken?: string | null;
  maxResults?: number;
}): Promise<VideoFeedResponse> {
  const search = new URLSearchParams();
  search.set('q', params.q);
  if (params.pageToken) search.set('page_token', params.pageToken);
  if (params.maxResults) search.set('max_results', String(params.maxResults));
  return requestJson<VideoFeedResponse>(`/api/videos/search?${search.toString()}`);
}

export async function fetchVideoById(videoId: string): Promise<VideoItem> {
  return requestJson<VideoItem>(`/api/videos/${encodeURIComponent(videoId)}`);
}
