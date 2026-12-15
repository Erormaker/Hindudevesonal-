import asyncio
from contextlib import asynccontextmanager
from functools import lru_cache

from fastapi import Depends, FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.categories import CATEGORIES
from app.config import Settings, get_settings
from app.models import CategoriesResponse, HealthResponse, VideoFeedResponse, VideoItem
from app.temp_video_manager import TemporaryVideoManager
from app.youtube_service import YouTubeService

settings = get_settings()


@lru_cache
def get_youtube_service() -> YouTubeService:
    return YouTubeService(get_settings())


@lru_cache
def get_temp_video_manager() -> TemporaryVideoManager:
    s = get_settings()
    return TemporaryVideoManager(
        ttl_seconds=s.temp_video_ttl_seconds,
        max_bytes=s.max_temp_video_bytes,
    )


async def _periodic_temp_cleanup(manager: TemporaryVideoManager) -> None:
    while True:
        try:
            await asyncio.sleep(1800)
            await manager.cleanup_expired_and_orphans()
        except asyncio.CancelledError:
            break
        except Exception:
            pass


@asynccontextmanager
async def lifespan(_: FastAPI):
    manager = get_temp_video_manager()
    await manager.cleanup_expired_and_orphans()
    cleanup_task = asyncio.create_task(_periodic_temp_cleanup(manager))
    try:
        yield
    finally:
        cleanup_task.cancel()
        try:
            await cleanup_task
        except asyncio.CancelledError:
            pass


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    lifespan=lifespan,
    description=(
        "Database-free REST API for the Hindu Devotional Reels Web Application. "
        "Powered by the official YouTube Data API v3 with in-memory TTL caching."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


class PrepareTempMp4Response(BaseModel):
    eligible: bool
    file_id: str
    video_id: str
    size_bytes: int
    expires_at: float
    temp_url: str


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
async def health_check(
    app_settings: Settings = Depends(get_settings),
) -> HealthResponse:
    yt_key = app_settings.youtube_api_key.strip()
    yt_configured = bool(yt_key and yt_key != "your_youtube_data_api_v3_key_here")
    google_key = app_settings.google_search_api_key.strip() or (yt_key if yt_configured else "")
    google_configured = bool(google_key and app_settings.google_cse_id.strip())
    return HealthResponse(
        status="ok",
        service=app_settings.app_name,
        version=app_settings.app_version,
        youtube_api_configured=yt_configured,
        google_search_configured=google_configured,
        database="none",
        cache_ttl_seconds=app_settings.cache_ttl_seconds,
    )


@app.get("/api/categories", response_model=CategoriesResponse, tags=["Categories"])
async def list_categories(response: Response) -> CategoriesResponse:
    response.headers["Cache-Control"] = "public, max-age=3600"
    return CategoriesResponse(categories=CATEGORIES, total=len(CATEGORIES))


@app.get("/api/videos", response_model=VideoFeedResponse, tags=["Videos"])
async def get_videos(
    response: Response,
    category: str | None = Query(default=None, description="Optional category slug or name"),
    page_token: str | None = Query(default=None, description="YouTube pagination token"),
    max_results: int = Query(default=12, ge=1, le=25, description="Results per page (1-25)"),
    service: YouTubeService = Depends(get_youtube_service),
) -> VideoFeedResponse:
    response.headers["Cache-Control"] = "public, max-age=300"
    return await service.get_feed(
        category=category,
        page_token=page_token,
        max_results=max_results,
    )


@app.get("/api/videos/search", response_model=VideoFeedResponse, tags=["Videos"])
async def search_videos(
    response: Response,
    q: str = Query(..., min_length=1, max_length=120, description="Search query"),
    page_token: str | None = Query(default=None, description="YouTube pagination token"),
    max_results: int = Query(default=12, ge=1, le=25, description="Results per page (1-25)"),
    service: YouTubeService = Depends(get_youtube_service),
) -> VideoFeedResponse:
    response.headers["Cache-Control"] = "public, max-age=300"
    return await service.search_videos(
        query=q,
        category_name="Search Results",
        page_token=page_token,
        max_results=max_results,
        enforce_devotional_query=True,
    )


@app.get(
    "/api/videos/category/{category}",
    response_model=VideoFeedResponse,
    tags=["Videos"],
)
async def get_videos_by_category(
    category: str,
    response: Response,
    page_token: str | None = Query(default=None, description="YouTube pagination token"),
    max_results: int = Query(default=12, ge=1, le=25, description="Results per page (1-25)"),
    service: YouTubeService = Depends(get_youtube_service),
) -> VideoFeedResponse:
    response.headers["Cache-Control"] = "public, max-age=300"
    return await service.get_feed(
        category=category,
        page_token=page_token,
        max_results=max_results,
    )


@app.get("/api/videos/{video_id}", response_model=VideoItem, tags=["Videos"])
async def get_video_detail(
    video_id: str,
    response: Response,
    service: YouTubeService = Depends(get_youtube_service),
) -> VideoItem:
    response.headers["Cache-Control"] = "public, max-age=600"
    return await service.get_video_by_id(video_id)


@app.post(
    "/api/videos/{video_id}/prepare-mp4",
    response_model=PrepareTempMp4Response,
    tags=["Temporary MP4"],
)
async def prepare_temporary_mp4(
    video_id: str,
    service: YouTubeService = Depends(get_youtube_service),
    manager: TemporaryVideoManager = Depends(get_temp_video_manager),
) -> PrepareTempMp4Response:
    """
    Check whether video_id belongs to an authorized MP4 source and download it
    into 24-hour temporary storage. Never extracts YouTube streams.
    """
    authorized_items = await service._load_authorized_mp4_feed(
        category_name="Hindu Devotional",
        required_keywords=None,
    )
    match = next((item for item in authorized_items if item.video_id == video_id), None)
    if not match or not match.downloadable or not match.mp4_url:
        raise HTTPException(
            status_code=400,
            detail=(
                "This YouTube-hosted video is not eligible for MP4 extraction. "
                "Only separately authorized MP4 sources can be prepared for file sharing."
            ),
        )

    entry = await manager.prepare_authorized_mp4(
        video_id=match.video_id,
        mp4_url=match.mp4_url,
    )
    return PrepareTempMp4Response(
        eligible=True,
        file_id=entry.file_id,
        video_id=entry.video_id,
        size_bytes=entry.size_bytes,
        expires_at=entry.expires_at,
        temp_url=f"/api/temp-videos/{entry.file_id}",
    )


@app.get("/api/temp-videos/{file_id}", tags=["Temporary MP4"])
async def get_temporary_mp4(
    file_id: str,
    manager: TemporaryVideoManager = Depends(get_temp_video_manager),
) -> FileResponse:
    entry = await manager.get_valid_by_file_id(file_id)
    return FileResponse(
        path=entry.file_path,
        media_type="video/mp4",
        filename=entry.filename,
        headers={"Cache-Control": "no-store"},
    )


@app.delete("/api/temp-videos/{file_id}", tags=["Temporary MP4"])
async def delete_temporary_mp4(
    file_id: str,
    manager: TemporaryVideoManager = Depends(get_temp_video_manager),
) -> dict[str, bool]:
    deleted = await manager.delete_temp_file(file_id)
    return {"deleted": deleted}
