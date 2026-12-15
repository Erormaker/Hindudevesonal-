from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables (no database)."""

    app_name: str = "Hindu Devotional Reels API"
    app_version: str = "1.0.0"
    youtube_api_key: str = ""
    youtube_api_base_url: str = "https://www.googleapis.com/youtube/v3"
    google_search_api_key: str = ""
    google_cse_id: str = ""
    google_search_base_url: str = "https://www.googleapis.com/customsearch/v1"
    cors_origins: str = "http://localhost:8081,http://localhost:19006,http://localhost:3000,http://127.0.0.1:8081"
    cache_ttl_seconds: int = 900
    cache_max_size: int = 256
    authorized_mp4_feed_url: str = ""
    http_timeout_seconds: float = 3.5
    temp_video_ttl_seconds: int = 43200  # 12 hours max retention
    max_temp_video_bytes: int = 100 * 1024 * 1024  # 100 MB limit

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
