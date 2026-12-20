import os
from dataclasses import dataclass, field
from typing import List


def _parse_cors_origins(raw: str) -> List[str]:
    if not raw.strip():
        return [
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    return origins or ["http://localhost:3000"]


@dataclass(frozen=True)
class Settings:
    tmdb_base_url: str = "https://api.themoviedb.org/3"
    tmdb_image_base: str = "https://image.tmdb.org/t/p"
    tmdb_api_key: str = field(default_factory=lambda: os.getenv("TMDB_API_KEY", "").strip())
    tmdb_read_access_token: str = field(
        default_factory=lambda: os.getenv("TMDB_READ_ACCESS_TOKEN", "").strip()
    )
    tmdb_timeout_seconds: float = 6.0
    news_timeout_seconds: float = 4.5
    news_cache_ttl_seconds: int = 600
    tmdb_cache_ttl_seconds: int = 300
    cors_origins: List[str] = field(
        default_factory=lambda: _parse_cors_origins(os.getenv("CORS_ORIGINS", ""))
    )

    @property
    def has_tmdb_credentials(self) -> bool:
        return bool(self.tmdb_read_access_token or self.tmdb_api_key)


def load_settings() -> Settings:
    try:
        from dotenv import load_dotenv  # type: ignore

        load_dotenv()
    except ImportError:
        pass
    return Settings()


settings = load_settings()
