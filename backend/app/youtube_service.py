import html
import json
import re
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
from cachetools import TTLCache
from fastapi import HTTPException

from app.categories import (
    ALL_CATEGORY_KEYWORDS,
    CATEGORIES,
    matches_category_keywords,
    resolve_category,
)
from app.config import Settings
from app.models import VideoFeedResponse, VideoItem

ISO_DURATION_RE = re.compile(r"^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$")


def extract_youtube_video_id(url: str) -> str | None:
    """Extract a YouTube video ID from watch, shorts, embed, or youtu.be URLs."""
    try:
        parsed = urlparse(url)
    except ValueError:
        return None
    host = (parsed.hostname or "").lower()
    if "youtu.be" in host:
        vid = parsed.path.strip("/").split("/")[0]
        return vid if re.fullmatch(r"[A-Za-z0-9_-]{6,20}", vid) else None
    if "youtube.com" in host:
        if parsed.path.startswith("/watch"):
            vid = parse_qs(parsed.query).get("v", [None])[0]
            return vid if vid and re.fullmatch(r"[A-Za-z0-9_-]{6,20}", vid) else None
        for prefix in ("/shorts/", "/embed/", "/live/"):
            if parsed.path.startswith(prefix):
                vid = parsed.path[len(prefix):].split("/")[0]
                return vid if re.fullmatch(r"[A-Za-z0-9_-]{6,20}", vid) else None
    return None


def parse_iso8601_duration(duration: str | None) -> tuple[str | None, int | None]:
    """Convert ISO 8601 duration (e.g. PT1M25S) into (MM:SS, total_seconds)."""
    if not duration:
        return None, None
    match = ISO_DURATION_RE.match(duration)
    if not match:
        return None, None
    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)
    seconds = int(match.group(3) or 0)
    total = hours * 3600 + minutes * 60 + seconds
    if hours > 0:
        return f"{hours}:{minutes:02d}:{seconds:02d}", total
    return f"{minutes}:{seconds:02d}", total


def pick_best_thumbnail(thumbnails: dict[str, Any]) -> str:
    """Select the highest quality available YouTube thumbnail URL."""
    for key in ("maxres", "standard", "high", "medium", "default"):
        entry = thumbnails.get(key)
        if isinstance(entry, dict) and entry.get("url"):
            return str(entry["url"])
    return ""


def is_hindu_devotional(title: str, description: str, channel_title: str) -> bool:
    """Check whether video metadata matches any Hindu temple/lord category keyword."""
    return matches_category_keywords(title, description, channel_title, ALL_CATEGORY_KEYWORDS)


def _iter_dict_key(obj: Any, target_key: str):
    """Recursively yield values for a given dict key in nested JSON."""
    if isinstance(obj, dict):
        if target_key in obj:
            yield obj[target_key]
        for val in obj.values():
            yield from _iter_dict_key(val, target_key)
    elif isinstance(obj, list):
        for item in obj:
            yield from _iter_dict_key(item, target_key)


class YouTubeService:
    """Database-free YouTube Data API v3 client with in-memory TTL caching."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._cache: TTLCache[str, Any] = TTLCache(
            maxsize=settings.cache_max_size,
            ttl=settings.cache_ttl_seconds,
        )

    def _has_youtube_key(self) -> bool:
        key = self.settings.youtube_api_key.strip()
        return bool(key and key != "your_youtube_data_api_v3_key_here")

    def _get_google_search_credentials(self) -> tuple[str, str] | None:
        cse_id = self.settings.google_cse_id.strip()
        api_key = self.settings.google_search_api_key.strip()
        if not api_key and self._has_youtube_key():
            api_key = self.settings.youtube_api_key.strip()
        if api_key and cse_id:
            return api_key, cse_id
        return None

    def _ensure_api_key(self) -> str:
        key = self.settings.youtube_api_key.strip()
        if not key or key == "your_youtube_data_api_v3_key_here":
            raise HTTPException(
                status_code=503,
                detail=(
                    "YouTube Data API key is not configured. "
                    "Set YOUTUBE_API_KEY (or GOOGLE_SEARCH_API_KEY + GOOGLE_CSE_ID) "
                    "in backend/.env to fetch live Hindu devotional videos."
                ),
            )
        return key

    async def _youtube_get(self, path: str, params: dict[str, Any]) -> dict[str, Any]:
        api_key = self._ensure_api_key()
        url = f"{self.settings.youtube_api_base_url}/{path.lstrip('/')}"
        request_params = {**params, "key": api_key}

        try:
            async with httpx.AsyncClient(timeout=self.settings.http_timeout_seconds) as client:
                response = await client.get(url, params=request_params)
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=504,
                detail="YouTube Data API request timed out. Please try again.",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to connect to YouTube Data API: {exc}",
            ) from exc

        if response.status_code == 200:
            return response.json()

        error_reason = ""
        error_message = f"YouTube API error ({response.status_code})"
        try:
            payload = response.json()
            err = payload.get("error", {})
            error_message = err.get("message", error_message)
            errors = err.get("errors", [])
            if errors and isinstance(errors, list):
                error_reason = str(errors[0].get("reason", ""))
        except ValueError:
            pass

        if response.status_code in (403, 429) and error_reason in (
            "quotaExceeded",
            "dailyLimitExceeded",
            "rateLimitExceeded",
            "userRateLimitExceeded",
        ):
            raise HTTPException(
                status_code=429,
                detail="YouTube Data API quota or rate limit reached. Please try again later.",
            )

        if response.status_code == 400:
            raise HTTPException(status_code=400, detail=error_message)

        raise HTTPException(status_code=502, detail=error_message)

    async def _fetch_video_details(self, video_ids: list[str]) -> dict[str, dict[str, Any]]:
        if not video_ids:
            return {}
        data = await self._youtube_get(
            "videos",
            {
                "part": "snippet,contentDetails,status",
                "id": ",".join(video_ids),
            },
        )
        details: dict[str, dict[str, Any]] = {}
        for item in data.get("items", []):
            vid = item.get("id")
            if vid:
                details[str(vid)] = item
        return details

    def _build_video_item(
        self,
        video_id: str,
        snippet: dict[str, Any],
        category_name: str,
        detail: dict[str, Any] | None = None,
    ) -> VideoItem | None:
        if detail:
            status = detail.get("status", {})
            if status.get("embeddable") is False:
                return None
            detail_snippet = detail.get("snippet", {})
            if detail_snippet:
                snippet = detail_snippet

        title = html.unescape(str(snippet.get("title", "")).strip())
        description = html.unescape(str(snippet.get("description", "")).strip())
        channel_title = html.unescape(str(snippet.get("channelTitle", "")).strip())
        published_at = str(snippet.get("publishedAt", ""))
        thumbnail_url = pick_best_thumbnail(snippet.get("thumbnails", {}))

        if not title or not thumbnail_url:
            return None

        duration_raw = (
            detail.get("contentDetails", {}).get("duration") if detail else None
        )
        duration_formatted, duration_seconds = parse_iso8601_duration(duration_raw)

        return VideoItem(
            video_id=video_id,
            title=title,
            description=description,
            thumbnail_url=thumbnail_url,
            channel_title=channel_title,
            published_at=published_at,
            duration=duration_formatted,
            duration_seconds=duration_seconds,
            category=category_name,
            embed_url=f"https://www.youtube.com/embed/{video_id}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1",
            youtube_url=f"https://www.youtube.com/watch?v={video_id}",
            source="youtube",
            downloadable=False,
            mp4_url=None,
        )

    async def _google_custom_search_get(self, params: dict[str, Any]) -> dict[str, Any]:
        creds = self._get_google_search_credentials()
        if not creds:
            raise HTTPException(
                status_code=503,
                detail="Google Custom Search JSON API is not configured.",
            )
        api_key, cse_id = creds
        request_params = {**params, "key": api_key, "cx": cse_id}
        try:
            async with httpx.AsyncClient(timeout=self.settings.http_timeout_seconds) as client:
                response = await client.get(
                    self.settings.google_search_base_url,
                    params=request_params,
                )
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=504,
                detail="Google Video Search API request timed out. Please try again.",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to connect to Google Video Search API: {exc}",
            ) from exc

        if response.status_code == 200:
            return response.json()

        error_message = f"Google Search API error ({response.status_code})"
        try:
            error_message = response.json().get("error", {}).get("message", error_message)
        except ValueError:
            pass
        raise HTTPException(status_code=502, detail=error_message)

    async def _search_via_google_custom_search(
        self,
        effective_query: str,
        cleaned_query: str,
        category_name: str,
        page_token: str | None,
        max_results: int,
        required_keywords: list[str] | tuple[str, ...] | None = None,
    ) -> VideoFeedResponse:
        start_index = 1
        if page_token and page_token.startswith("gcs:"):
            try:
                start_index = max(1, int(page_token.split(":", 1)[1]))
            except ValueError:
                start_index = 1

        data = await self._google_custom_search_get(
            {
                "q": f"{effective_query} site:youtube.com",
                "num": min(max_results, 10),
                "start": start_index,
                "safe": "active",
            }
        )

        videos: list[VideoItem] = []
        seen_ids: set[str] = set()
        for item in data.get("items", []):
            link = str(item.get("link", ""))
            video_id = extract_youtube_video_id(link)
            if not video_id or video_id in seen_ids:
                continue
            seen_ids.add(video_id)

            pagemap = item.get("pagemap", {})
            cse_thumbs = pagemap.get("cse_thumbnail", [])
            thumb_url = (
                str(cse_thumbs[0].get("src"))
                if cse_thumbs and isinstance(cse_thumbs[0], dict) and cse_thumbs[0].get("src")
                else f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
            )
            title = html.unescape(str(item.get("title", "")).replace(" - YouTube", "").strip())
            description = html.unescape(str(item.get("snippet", "")).strip())
            channel_title = html.unescape(
                str(item.get("displayLink", "YouTube")).replace("www.", "")
            )
            if not title:
                continue
            if required_keywords and not matches_category_keywords(
                title, description, channel_title, required_keywords
            ):
                continue

            videos.append(
                VideoItem(
                    video_id=video_id,
                    title=title,
                    description=description,
                    thumbnail_url=thumb_url,
                    channel_title=channel_title,
                    published_at="",
                    duration=None,
                    duration_seconds=None,
                    category=category_name,
                    embed_url=f"https://www.youtube.com/embed/{video_id}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1",
                    youtube_url=f"https://www.youtube.com/watch?v={video_id}",
                    source="google_video_search",
                    downloadable=False,
                    mp4_url=None,
                )
            )

        next_token: str | None = None
        next_pages = data.get("queries", {}).get("nextPage", [])
        if next_pages and isinstance(next_pages, list):
            next_start = next_pages[0].get("startIndex")
            if next_start:
                next_token = f"gcs:{next_start}"

        return VideoFeedResponse(
            videos=videos,
            category=category_name,
            query=cleaned_query,
            next_page_token=next_token,
            prev_page_token=None,
            total_results=len(videos),
            cached=False,
        )

    async def _search_via_youtube_public_metadata(
        self,
        effective_query: str,
        cleaned_query: str,
        category_name: str,
        max_results: int,
        page_token: str | None = None,
        required_keywords: list[str] | tuple[str, ...] | None = None,
    ) -> VideoFeedResponse:
        """Fallback: fetch public YouTube search metadata (no stream extraction)."""
        page_num = 1
        if page_token and page_token.startswith("ytp:"):
            try:
                page_num = max(1, int(page_token.split(":", 1)[1]))
            except ValueError:
                page_num = 1

        page_suffixes = (
            "",
            "latest",
            "aarti",
            "kovil",
            "status",
            "abhishekam",
            "darshan",
            "special",
            "temple",
        )
        suffix = page_suffixes[(page_num - 1) % len(page_suffixes)]
        paged_query = f"{effective_query} {suffix}".strip()

        try:
            async with httpx.AsyncClient(timeout=self.settings.http_timeout_seconds) as client:
                response = await client.get(
                    "https://www.youtube.com/results",
                    params={"search_query": paged_query},
                    headers={
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
                        "Accept-Language": "en-US,en;q=0.9",
                    },
                )
        except httpx.TimeoutException as exc:
            raise HTTPException(
                status_code=504,
                detail="YouTube search request timed out. Please try again.",
            ) from exc
        except httpx.RequestError as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Failed to connect to YouTube: {exc}",
            ) from exc

        if response.status_code != 200:
            raise HTTPException(
                status_code=502,
                detail=f"YouTube search returned HTTP {response.status_code}",
            )

        marker = "var ytInitialData = "
        idx = response.text.find(marker)
        if idx == -1:
            return VideoFeedResponse(
                videos=[],
                category=category_name,
                query=cleaned_query,
                total_results=0,
                cached=False,
            )

        try:
            data, _ = json.JSONDecoder().raw_decode(response.text, idx + len(marker))
        except ValueError:
            return VideoFeedResponse(
                videos=[],
                category=category_name,
                query=cleaned_query,
                total_results=0,
                cached=False,
            )

        videos: list[VideoItem] = []
        seen_ids: set[str] = set()

        # 1. Extract Shorts items (9:16 Reels-style)
        for sl in _iter_dict_key(data, "shortsLockupViewModel"):
            if len(videos) >= max_results:
                break
            if not isinstance(sl, dict):
                continue
            url = (
                sl.get("onTap", {})
                .get("innertubeCommand", {})
                .get("commandMetadata", {})
                .get("webCommandMetadata", {})
                .get("url", "")
            )
            video_id = extract_youtube_video_id(f"https://www.youtube.com{url}") if url else None
            if not video_id:
                entity_id = str(sl.get("entityId", ""))
                if entity_id.startswith("shorts-shelf-item-"):
                    video_id = entity_id.replace("shorts-shelf-item-", "", 1)
            if not video_id or video_id in seen_ids:
                continue

            overlay_meta = sl.get("overlayMetadata", {})
            title = (
                overlay_meta.get("primaryText", {}).get("content")
                or str(sl.get("accessibilityText", "")).split(", ")[0]
            )
            title = html.unescape(str(title or "").strip())
            if not title:
                continue
            if required_keywords and not matches_category_keywords(
                title, "", "YouTube Shorts", required_keywords
            ):
                continue

            thumbs = sl.get("thumbnail", {}).get("sources", [])
            thumb_url = (
                str(thumbs[-1].get("url"))
                if thumbs and isinstance(thumbs[-1], dict) and thumbs[-1].get("url")
                else f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
            )

            seen_ids.add(video_id)
            videos.append(
                VideoItem(
                    video_id=video_id,
                    title=title,
                    description="",
                    thumbnail_url=thumb_url,
                    channel_title="YouTube Shorts",
                    published_at="",
                    duration="Shorts",
                    duration_seconds=None,
                    category=category_name,
                    embed_url=f"https://www.youtube.com/embed/{video_id}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1",
                    youtube_url=f"https://www.youtube.com/shorts/{video_id}",
                    source="youtube_public",
                    downloadable=False,
                    mp4_url=None,
                )
            )

        # 2. Extract standard videoRenderer items if needed
        for vr in _iter_dict_key(data, "videoRenderer"):
            if len(videos) >= max_results:
                break
            if not isinstance(vr, dict):
                continue
            video_id = str(vr.get("videoId", "")).strip()
            if not video_id or video_id in seen_ids:
                continue

            title_runs = vr.get("title", {}).get("runs", [])
            title = html.unescape(
                str(title_runs[0].get("text", "") if title_runs else "").strip()
            )
            if not title:
                continue

            owner_runs = vr.get("ownerText", {}).get("runs", [])
            channel_title = html.unescape(
                str(owner_runs[0].get("text", "YouTube") if owner_runs else "YouTube").strip()
            )
            duration = vr.get("lengthText", {}).get("simpleText")
            if required_keywords and not matches_category_keywords(
                title, "", channel_title, required_keywords
            ):
                continue
            thumbs = vr.get("thumbnail", {}).get("thumbnails", [])
            thumb_url = (
                str(thumbs[-1].get("url"))
                if thumbs and isinstance(thumbs[-1], dict) and thumbs[-1].get("url")
                else f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"
            )

            seen_ids.add(video_id)
            videos.append(
                VideoItem(
                    video_id=video_id,
                    title=title,
                    description="",
                    thumbnail_url=thumb_url,
                    channel_title=channel_title,
                    published_at="",
                    duration=str(duration) if duration else None,
                    duration_seconds=None,
                    category=category_name,
                    embed_url=f"https://www.youtube.com/embed/{video_id}?enablejsapi=1&rel=0&modestbranding=1&playsinline=1",
                    youtube_url=f"https://www.youtube.com/watch?v={video_id}",
                    source="youtube_public",
                    downloadable=False,
                    mp4_url=None,
                )
            )

        next_token = f"ytp:{page_num + 1}" if page_num < 9 and len(videos) > 0 else None
        return VideoFeedResponse(
            videos=videos,
            category=category_name,
            query=cleaned_query,
            next_page_token=next_token,
            prev_page_token=None,
            total_results=len(videos),
            cached=False,
        )

    async def _load_authorized_mp4_feed(
        self,
        category_name: str,
        required_keywords: list[str] | tuple[str, ...] | None = None,
    ) -> list[VideoItem]:
        """Load separately authorized MP4 items from AUTHORIZED_MP4_FEED_URL (URL or JSON file)."""
        feed_source = self.settings.authorized_mp4_feed_url.strip()
        if not feed_source:
            return []

        raw_items: list[dict[str, Any]] = []
        try:
            if feed_source.startswith(("http://", "https://")):
                async with httpx.AsyncClient(timeout=self.settings.http_timeout_seconds) as client:
                    resp = await client.get(feed_source)
                    if resp.status_code == 200:
                        payload = resp.json()
                        raw_items = payload if isinstance(payload, list) else payload.get("videos", [])
            else:
                path = Path(feed_source)
                if path.is_file():
                    payload = json.loads(path.read_text(encoding="utf-8"))
                    raw_items = payload if isinstance(payload, list) else payload.get("videos", [])
        except Exception:
            return []

        items: list[VideoItem] = []
        for idx, entry in enumerate(raw_items):
            if not isinstance(entry, dict):
                continue
            mp4_url = str(entry.get("mp4_url", "")).strip()
            title = str(entry.get("title", "")).strip()
            if not mp4_url or not title:
                continue
            description = str(entry.get("description", "")).strip()
            channel_title = str(entry.get("channel_title", "Authorized Devotional")).strip()
            if required_keywords and not matches_category_keywords(
                title, description, channel_title, required_keywords
            ):
                continue

            vid = str(entry.get("video_id") or f"mp4-{idx + 1}")
            thumb = str(entry.get("thumbnail_url") or "")
            items.append(
                VideoItem(
                    video_id=vid,
                    title=title,
                    description=description,
                    thumbnail_url=thumb,
                    channel_title=channel_title,
                    published_at=str(entry.get("published_at", "")),
                    duration=entry.get("duration"),
                    duration_seconds=entry.get("duration_seconds"),
                    category=str(entry.get("category") or category_name),
                    embed_url=mp4_url,
                    youtube_url=mp4_url,
                    source="authorized_mp4",
                    downloadable=True,
                    mp4_url=mp4_url,
                )
            )
        return items

    async def search_videos(
        self,
        query: str,
        category_name: str = "Hindu Devotional",
        page_token: str | None = None,
        max_results: int = 12,
        enforce_devotional_query: bool = True,
        required_keywords: list[str] | tuple[str, ...] | None = None,
    ) -> VideoFeedResponse:
        cleaned_query = query.strip()
        if not cleaned_query:
            raise HTTPException(status_code=400, detail="Search query cannot be empty.")

        effective_query = cleaned_query
        if enforce_devotional_query and not any(
            kw in cleaned_query.lower() for kw in ("hindu", "devotional", "bhajan", "aarti", "mantra", "temple", "kovil")
        ):
            effective_query = f"{cleaned_query} Hindu temple"

        cache_key = f"search:{effective_query.lower()}:{category_name}:{page_token or ''}:{max_results}"
        if cache_key in self._cache:
            cached_resp: VideoFeedResponse = self._cache[cache_key]
            return cached_resp.model_copy(update={"cached": True})

        # Use Google Custom Search JSON API or public YouTube metadata fallback if API key is missing
        use_google_fallback = not self._has_youtube_key() or (
            page_token is not None and page_token.startswith("gcs:")
        )
        if use_google_fallback:
            authorized_items = await self._load_authorized_mp4_feed(
                category_name=category_name,
                required_keywords=required_keywords,
            )
            if self._get_google_search_credentials():
                result = await self._search_via_google_custom_search(
                    effective_query=effective_query,
                    cleaned_query=cleaned_query,
                    category_name=category_name,
                    page_token=page_token,
                    max_results=max_results,
                    required_keywords=required_keywords,
                )
                if authorized_items and not page_token:
                    merged = authorized_items + result.videos
                    result = result.model_copy(update={"videos": merged, "total_results": len(merged)})
                self._cache[cache_key] = result
                return result
            result = await self._search_via_youtube_public_metadata(
                effective_query=effective_query,
                cleaned_query=cleaned_query,
                category_name=category_name,
                max_results=max_results,
                page_token=page_token,
                required_keywords=required_keywords,
            )
            if authorized_items and not page_token:
                merged = authorized_items + result.videos
                result = result.model_copy(update={"videos": merged, "total_results": len(merged)})
            self._cache[cache_key] = result
            return result

        search_params: dict[str, Any] = {
            "part": "snippet",
            "type": "video",
            "q": effective_query,
            "maxResults": max_results,
            "videoEmbeddable": "true",
            "safeSearch": "strict",
            "order": "relevance",
        }
        if page_token:
            search_params["pageToken"] = page_token

        try:
            search_data = await self._youtube_get("search", search_params)
        except HTTPException as exc:
            if exc.status_code == 429 and self._get_google_search_credentials():
                result = await self._search_via_google_custom_search(
                    effective_query=effective_query,
                    cleaned_query=cleaned_query,
                    category_name=category_name,
                    page_token=page_token,
                    max_results=max_results,
                    required_keywords=required_keywords,
                )
                self._cache[cache_key] = result
                return result
            raise
        items = search_data.get("items", [])

        video_ids: list[str] = []
        snippets_by_id: dict[str, dict[str, Any]] = {}
        for item in items:
            vid = item.get("id", {}).get("videoId")
            if vid:
                vid_str = str(vid)
                video_ids.append(vid_str)
                snippets_by_id[vid_str] = item.get("snippet", {})

        details_by_id = await self._fetch_video_details(video_ids)

        active_keywords = required_keywords if required_keywords is not None else ALL_CATEGORY_KEYWORDS
        videos: list[VideoItem] = []
        for vid in video_ids:
            detail = details_by_id.get(vid)
            snippet = snippets_by_id[vid]
            video_item = self._build_video_item(
                video_id=vid,
                snippet=snippet,
                category_name=category_name,
                detail=detail,
            )
            if video_item and matches_category_keywords(
                video_item.title, video_item.description, video_item.channel_title, active_keywords
            ):
                videos.append(video_item)

        result = VideoFeedResponse(
            videos=videos,
            category=category_name,
            query=cleaned_query,
            next_page_token=search_data.get("nextPageToken"),
            prev_page_token=search_data.get("prevPageToken"),
            total_results=len(videos),
            cached=False,
        )
        self._cache[cache_key] = result
        return result

    async def get_feed(
        self,
        category: str | None = None,
        page_token: str | None = None,
        max_results: int = 12,
    ) -> VideoFeedResponse:
        if category:
            cat_info = resolve_category(category)
            if not cat_info:
                raise HTTPException(
                    status_code=404,
                    detail=f"Category '{category}' not found.",
                )
            return await self.search_videos(
                query=cat_info.query,
                category_name=cat_info.name,
                page_token=page_token,
                max_results=max_results,
                enforce_devotional_query=False,
                required_keywords=cat_info.match_keywords,
            )

        return await self.search_videos(
            query="Tamil Hindu temple darshan Shiva Murugan Ganesha Parvati Karuppasamy shorts",
            category_name="Tamil Hindu Temples",
            page_token=page_token,
            max_results=max_results,
            enforce_devotional_query=False,
            required_keywords=ALL_CATEGORY_KEYWORDS,
        )

    async def get_video_by_id(self, video_id: str) -> VideoItem:
        cleaned_id = video_id.strip()
        if not re.fullmatch(r"[A-Za-z0-9_-]{6,20}", cleaned_id):
            raise HTTPException(status_code=400, detail="Invalid YouTube video ID format.")

        cache_key = f"video:{cleaned_id}"
        if cache_key in self._cache:
            return self._cache[cache_key]

        details = await self._fetch_video_details([cleaned_id])
        detail = details.get(cleaned_id)
        if not detail:
            raise HTTPException(status_code=404, detail=f"Video '{cleaned_id}' not found.")

        video_item = self._build_video_item(
            video_id=cleaned_id,
            snippet=detail.get("snippet", {}),
            category_name="Hindu Devotional",
            detail=detail,
        )
        if not video_item:
            raise HTTPException(
                status_code=403,
                detail="This video cannot be embedded in the official YouTube player.",
            )

        self._cache[cache_key] = video_item
        return video_item
