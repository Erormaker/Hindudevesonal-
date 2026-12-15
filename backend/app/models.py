from pydantic import BaseModel, Field


class CategoryInfo(BaseModel):
    id: str
    name: str
    slug: str
    query: str
    icon: str
    description: str
    accent_color: str
    match_keywords: list[str] = Field(default_factory=list)


class VideoItem(BaseModel):
    video_id: str
    title: str
    description: str = ""
    thumbnail_url: str
    channel_title: str
    published_at: str
    duration: str | None = None
    duration_seconds: int | None = None
    category: str
    embed_url: str
    youtube_url: str
    source: str = "youtube"
    downloadable: bool = False
    mp4_url: str | None = None


class VideoFeedResponse(BaseModel):
    videos: list[VideoItem] = Field(default_factory=list)
    category: str | None = None
    query: str | None = None
    next_page_token: str | None = None
    prev_page_token: str | None = None
    total_results: int = 0
    cached: bool = False


class CategoriesResponse(BaseModel):
    categories: list[CategoryInfo]
    total: int


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    youtube_api_configured: bool
    google_search_configured: bool = False
    database: str = "none"
    cache_ttl_seconds: int
