from typing import List, Literal, Optional

from pydantic import BaseModel, Field

MediaType = Literal["movie", "tv"]
MovieCategory = Literal[
    "trending",
    "top_rated",
    "now_playing",
    "popular",
    "upcoming",
    "tv_airing",
    "tv_popular",
    "tv_top_rated",
]


MatchType = Literal["title", "metadata", "director", "cast", "crew"]


class MatchedPerson(BaseModel):
    id: str
    name: str
    knownForDepartment: str = "Acting"
    profileUrl: Optional[str] = None
    creditCount: int = 0


class Movie(BaseModel):
    id: str
    tmdbId: Optional[int] = None
    mediaType: Optional[MediaType] = "movie"
    title: str
    originalTitle: Optional[str] = None
    tagline: str = ""
    overview: str = ""
    releaseDate: str = ""
    year: str = "TBA"
    rating: float = 0.0
    voteCount: int = 0
    runtime: int = 0
    genres: List[str] = Field(default_factory=list)
    director: str = ""
    country: str = ""
    language: str = "EN"
    posterUrl: Optional[str] = None
    backdropUrl: Optional[str] = None
    accentTone: str = "#2D3B4C"
    aspectRatio: str = "2.39:1"
    categories: List[MovieCategory] = Field(default_factory=list)
    source: Literal["tmdb", "curated"] = "curated"
    tags: List[str] = Field(default_factory=list)
    castNames: List[str] = Field(default_factory=list)
    crewNames: List[str] = Field(default_factory=list)
    matchType: Optional[MatchType] = None
    matchLabel: Optional[str] = None
    billingOrder: Optional[int] = None
    popularity: Optional[float] = None


class CastMember(BaseModel):
    id: int
    name: str
    character: str
    profileUrl: Optional[str] = None


class CrewMember(BaseModel):
    id: int
    name: str
    job: str
    department: str = ""


class MovieVideo(BaseModel):
    id: str
    key: str
    name: str
    site: str
    type: str


class MovieReview(BaseModel):
    id: str
    userId: Optional[str] = None
    movieId: str
    movieTitle: Optional[str] = None
    author: str
    rating: float
    title: str
    content: str
    createdAt: str
    updatedAt: Optional[str] = None
    source: Literal["tmdb", "user"] = "tmdb"


class MovieDetail(Movie):
    budget: int = 0
    revenue: int = 0
    status: str = "Released"
    cast: List[CastMember] = Field(default_factory=list)
    crew: List[CrewMember] = Field(default_factory=list)
    videos: List[MovieVideo] = Field(default_factory=list)
    reviews: List[MovieReview] = Field(default_factory=list)
    similar: List[Movie] = Field(default_factory=list)


class CatalogResponse(BaseModel):
    results: List[Movie]
    matchedPeople: List[MatchedPerson] = Field(default_factory=list)
    page: int
    totalPages: int
    totalResults: int
    source: Literal["tmdb", "curated"]
    category: Optional[MovieCategory] = None


class HomeShelvesData(BaseModel):
    source: Literal["tmdb", "curated"]
    spotlight: List[Movie]
    trendingMovies: List[Movie]
    nowPlaying: List[Movie]
    popularMovies: List[Movie]
    tvThisWeek: List[Movie]
    popularShows: List[Movie]
    comingSoon: List[Movie]


class NewsArticle(BaseModel):
    id: str
    title: str
    summary: str
    url: str
    source: str
    publishedAt: str
    imageUrl: Optional[str] = None


class NewsApiResponse(BaseModel):
    items: List[NewsArticle]
    source: Literal["live", "cache", "fallback"]
    fetchedAt: str
    note: Optional[str] = None


class RecommendationRequest(BaseModel):
    favoriteGenres: List[str] = Field(default_factory=list)
    watchedIds: List[str] = Field(default_factory=list)
    preferredMediaType: Optional[Literal["movie", "tv", "all"]] = "all"
    limit: int = Field(default=12, ge=1, le=30)


class RecommendationResponse(BaseModel):
    results: List[Movie]
    source: Literal["tmdb", "curated"]
    basedOnGenres: List[str] = Field(default_factory=list)
