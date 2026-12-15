from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import app, get_youtube_service
from app.youtube_service import YouTubeService, parse_iso8601_duration


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        youtube_api_key="test-api-key",
        cache_ttl_seconds=600,
    )


@pytest.fixture
def service(test_settings: Settings) -> YouTubeService:
    return YouTubeService(test_settings)


@pytest.fixture
def client(service: YouTubeService) -> TestClient:
    app.dependency_overrides[get_youtube_service] = lambda: service
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def test_parse_iso8601_duration() -> None:
    assert parse_iso8601_duration("PT59S") == ("0:59", 59)
    assert parse_iso8601_duration("PT1M5S") == ("1:05", 65)
    assert parse_iso8601_duration("PT1H2M3S") == ("1:02:03", 3723)
    assert parse_iso8601_duration(None) == (None, None)


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["database"] == "none"


def test_categories_endpoint(client: TestClient) -> None:
    response = client.get("/api/categories")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 12
    names = [c["name"] for c in data["categories"]]
    assert "Lord Shiva" in names
    assert "Lord Murugan" in names
    assert "Lord Ganesha" in names
    assert "Lord Parvati" in names
    assert "Lord Shivan" in names
    assert "Lord Karuppasamy" in names


def test_missing_api_key_uses_public_fallback() -> None:
    no_key_service = YouTubeService(Settings(youtube_api_key=""))
    mock_fallback = VideoFeedResponse = {
        "videos": [
            {
                "video_id": "shiva001",
                "title": "Om Namah Shivaya Shorts",
                "description": "",
                "thumbnail_url": "https://i.ytimg.com/vi/shiva001/hqdefault.jpg",
                "channel_title": "YouTube Shorts",
                "published_at": "",
                "duration": "Shorts",
                "duration_seconds": None,
                "category": "All Devotional",
                "embed_url": "https://www.youtube.com/embed/shiva001?enablejsapi=1&rel=0&modestbranding=1&playsinline=1",
                "youtube_url": "https://www.youtube.com/shorts/shiva001",
                "source": "youtube_public",
                "downloadable": False,
                "mp4_url": None,
            }
        ],
        "category": "All Devotional",
        "query": "Hindu devotional reels shorts aarti bhajan darshan",
        "next_page_token": None,
        "prev_page_token": None,
        "total_results": 1,
        "cached": False,
    }
    app.dependency_overrides[get_youtube_service] = lambda: no_key_service
    try:
        with patch.object(
            no_key_service,
            "_search_via_youtube_public_metadata",
            new=AsyncMock(return_value=mock_fallback),
        ):
            with TestClient(app) as test_client:
                response = test_client.get("/api/videos")
                assert response.status_code == 200
                data = response.json()
                assert len(data["videos"]) == 1
                assert data["videos"][0]["source"] == "youtube_public"
    finally:
        app.dependency_overrides.clear()


def test_unknown_category_returns_404(client: TestClient) -> None:
    response = client.get("/api/videos/category/non-existent-category")
    assert response.status_code == 404


def test_videos_search_and_caching(client: TestClient, service: YouTubeService) -> None:
    mock_search_payload: dict[str, Any] = {
        "nextPageToken": "NEXT123",
        "items": [
            {
                "id": {"videoId": "abc123XYZ"},
                "snippet": {
                    "title": "Om Namah Shivaya - Lord Shiva Devotional",
                    "description": "Sacred Shiva mantra reel",
                    "channelTitle": "Bhakti Channel",
                    "publishedAt": "2026-01-01T00:00:00Z",
                    "thumbnails": {
                        "high": {"url": "https://i.ytimg.com/vi/abc123XYZ/hqdefault.jpg"}
                    },
                },
            }
        ],
    }
    mock_videos_payload: dict[str, Any] = {
        "items": [
            {
                "id": "abc123XYZ",
                "snippet": mock_search_payload["items"][0]["snippet"],
                "contentDetails": {"duration": "PT45S"},
                "status": {"embeddable": True},
            }
        ]
    }

    with patch.object(
        service,
        "_youtube_get",
        new=AsyncMock(side_effect=[mock_search_payload, mock_videos_payload]),
    ) as mock_get:
        first = client.get("/api/videos/search?q=Lord+Shiva")
        assert first.status_code == 200
        body = first.json()
        assert body["cached"] is False
        assert body["next_page_token"] == "NEXT123"
        assert len(body["videos"]) == 1
        assert body["videos"][0]["video_id"] == "abc123XYZ"
        assert body["videos"][0]["duration"] == "0:45"
        assert body["videos"][0]["downloadable"] is False
        assert body["videos"][0]["mp4_url"] is None

        # Second identical call should be served from in-memory cache without calling YouTube
        second = client.get("/api/videos/search?q=Lord+Shiva")
        assert second.status_code == 200
        assert second.json()["cached"] is True
        assert mock_get.call_count == 2


def test_category_strict_filtering_only_returns_matching_lord(
    client: TestClient, service: YouTubeService
) -> None:
    mock_search_payload: dict[str, Any] = {
        "items": [
            {
                "id": {"videoId": "muruganOnly1"},
                "snippet": {
                    "title": "Palani Murugan Temple Darshan",
                    "description": "Lord Murugan Vel",
                    "channelTitle": "Tamil Temple",
                    "publishedAt": "2026-01-01T00:00:00Z",
                    "thumbnails": {"high": {"url": "https://i.ytimg.com/vi/muruganOnly1/hqdefault.jpg"}},
                },
            },
            {
                "id": {"videoId": "otherVideo2"},
                "snippet": {
                    "title": "Random Cooking Vlog",
                    "description": "Not devotional",
                    "channelTitle": "Food Channel",
                    "publishedAt": "2026-01-01T00:00:00Z",
                    "thumbnails": {"high": {"url": "https://i.ytimg.com/vi/otherVideo2/hqdefault.jpg"}},
                },
            },
        ]
    }
    mock_videos_payload: dict[str, Any] = {
        "items": [
            {
                "id": "muruganOnly1",
                "snippet": mock_search_payload["items"][0]["snippet"],
                "contentDetails": {"duration": "PT35S"},
                "status": {"embeddable": True},
            },
            {
                "id": "otherVideo2",
                "snippet": mock_search_payload["items"][1]["snippet"],
                "contentDetails": {"duration": "PT40S"},
                "status": {"embeddable": True},
            },
        ]
    }

    with patch.object(
        service,
        "_youtube_get",
        new=AsyncMock(side_effect=[mock_search_payload, mock_videos_payload]),
    ):
        res = client.get("/api/videos/category/lord-murugan")
        assert res.status_code == 200
        videos = res.json()["videos"]
        assert len(videos) == 1
        assert videos[0]["video_id"] == "muruganOnly1"


def test_video_by_id_endpoint(client: TestClient, service: YouTubeService) -> None:
    mock_videos_payload: dict[str, Any] = {
        "items": [
            {
                "id": "murugan01",
                "snippet": {
                    "title": "Vel Murugan Harohara",
                    "description": "Lord Murugan devotional",
                    "channelTitle": "Temple Bhakti",
                    "publishedAt": "2026-02-01T00:00:00Z",
                    "thumbnails": {
                        "high": {"url": "https://i.ytimg.com/vi/murugan01/hqdefault.jpg"}
                    },
                },
                "contentDetails": {"duration": "PT1M10S"},
                "status": {"embeddable": True},
            }
        ]
    }

    with patch.object(service, "_youtube_get", new=AsyncMock(return_value=mock_videos_payload)):
        res = client.get("/api/videos/murugan01")
        assert res.status_code == 200
        data = res.json()
        assert data["video_id"] == "murugan01"
        assert data["duration"] == "1:10"
        assert "youtube.com/embed/murugan01" in data["embed_url"]


def test_google_custom_search_fallback_when_no_youtube_key() -> None:
    fallback_service = YouTubeService(
        Settings(
            youtube_api_key="",
            google_search_api_key="test-google-key",
            google_cse_id="test-cse-id",
        )
    )
    mock_gcs_payload: dict[str, Any] = {
        "items": [
            {
                "title": "Lord Murugan Vel Songs - YouTube",
                "link": "https://www.youtube.com/shorts/velMurugan99",
                "snippet": "Sacred Lord Murugan devotional reel",
                "displayLink": "www.youtube.com",
                "pagemap": {
                    "cse_thumbnail": [
                        {"src": "https://i.ytimg.com/vi/velMurugan99/hqdefault.jpg"}
                    ]
                },
            }
        ],
        "queries": {"nextPage": [{"startIndex": 11}]},
    }

    app.dependency_overrides[get_youtube_service] = lambda: fallback_service
    try:
        with patch.object(
            fallback_service,
            "_google_custom_search_get",
            new=AsyncMock(return_value=mock_gcs_payload),
        ):
            with TestClient(app) as test_client:
                res = test_client.get("/api/videos/search?q=Lord+Murugan")
                assert res.status_code == 200
                body = res.json()
                assert len(body["videos"]) == 1
                assert body["videos"][0]["video_id"] == "velMurugan99"
                assert body["videos"][0]["source"] == "google_video_search"
                assert body["next_page_token"] == "gcs:11"
    finally:
        app.dependency_overrides.clear()


def test_authorized_mp4_feed_integration(tmp_path) -> None:
    import json

    feed_file = tmp_path / "mp4_feed.json"
    feed_file.write_text(
        json.dumps(
            [
                {
                    "video_id": "auth-murugan-1",
                    "title": "Palani Murugan Temple Authorized MP4",
                    "description": "Lord Murugan temple",
                    "channel_title": "Temple Archive",
                    "thumbnail_url": "https://example.com/thumb.jpg",
                    "mp4_url": "https://example.com/murugan.mp4",
                }
            ]
        ),
        encoding="utf-8",
    )
    mp4_service = YouTubeService(
        Settings(youtube_api_key="", authorized_mp4_feed_url=str(feed_file))
    )
    app.dependency_overrides[get_youtube_service] = lambda: mp4_service
    try:
        from app.models import VideoFeedResponse

        with patch.object(
            mp4_service,
            "_search_via_youtube_public_metadata",
            new=AsyncMock(
                return_value=VideoFeedResponse(
                    videos=[],
                    category="Lord Murugan",
                    query="Lord Murugan",
                )
            ),
        ):
            with TestClient(app) as test_client:
                res = test_client.get("/api/videos/category/lord-murugan")
                assert res.status_code == 200
                videos = res.json()["videos"]
                assert len(videos) == 1
                assert videos[0]["downloadable"] is True
                assert videos[0]["mp4_url"] == "https://example.com/murugan.mp4"
                assert videos[0]["source"] == "authorized_mp4"
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_temp_video_manager_24h_expiry_and_cleanup(tmp_path) -> None:
    import time
    from app.temp_video_manager import TemporaryVideoManager, is_valid_mp4_header

    assert is_valid_mp4_header(b"\x00\x00\x00\x18ftypmp42") is True
    assert is_valid_mp4_header(b"<html>not mp4</html>") is False

    mgr = TemporaryVideoManager(ttl_seconds=43200, temp_dir=tmp_path)

    # Create a valid temp file and an expired temp file + an incomplete .part file
    valid_path = tmp_path / "valid1.mp4"
    valid_path.write_bytes(b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00")
    expired_path = tmp_path / "expired1.mp4"
    expired_path.write_bytes(b"\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00")
    part_path = tmp_path / "incomplete.mp4.part"
    part_path.write_bytes(b"partial")

    now = time.time()
    mgr._write_manifest_sync(
        {
            "valid1": {
                "file_id": "valid1",
                "video_id": "v1",
                "filename": "valid1.mp4",
                "file_path": str(valid_path),
                "content_type": "video/mp4",
                "size_bytes": 16,
                "created_at": now - 100,
                "expires_at": now + 86300,
            },
            "expired1": {
                "file_id": "expired1",
                "video_id": "v2",
                "filename": "expired1.mp4",
                "file_path": str(expired_path),
                "content_type": "video/mp4",
                "size_bytes": 16,
                "created_at": now - 90000,
                "expires_at": now - 3600,
            },
        }
    )

    removed = await mgr.cleanup_expired_and_orphans()
    assert removed >= 2
    assert valid_path.is_file()
    assert not expired_path.exists()
    assert not part_path.exists()

    entry = await mgr.get_valid_by_file_id("valid1")
    assert entry.video_id == "v1"
    assert await mgr.delete_temp_file("valid1") is True
    assert not valid_path.exists()


def test_prepare_mp4_rejects_youtube_only_video(client: TestClient, service: YouTubeService) -> None:
    with patch.object(service, "_load_authorized_mp4_feed", new=AsyncMock(return_value=[])):
        res = client.post("/api/videos/abc123XYZ/prepare-mp4")
        assert res.status_code == 400
        assert "authorized MP4" in res.json()["detail"]
