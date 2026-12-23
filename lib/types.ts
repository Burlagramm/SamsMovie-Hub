export type MovieCategory =
  | "trending"
  | "top_rated"
  | "now_playing"
  | "popular"
  | "upcoming"
  | "tv_airing"
  | "tv_popular"
  | "tv_top_rated";

export type MediaType = "movie" | "tv";

export interface MovieGenre {
  id: number;
  name: string;
}

export type MatchType = "title" | "metadata" | "director" | "cast" | "crew";

export interface MatchedPerson {
  id: number | string;
  name: string;
  knownForDepartment: string;
  profileUrl: string | null;
  creditCount: number;
}

export interface Movie {
  id: string;
  tmdbId?: number;
  mediaType?: MediaType;
  title: string;
  originalTitle?: string;
  tagline: string;
  overview: string;
  releaseDate: string;
  year: string;
  rating: number;
  voteCount: number;
  runtime: number;
  genres: string[];
  director: string;
  country: string;
  language: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  accentTone: string;
  aspectRatio: string;
  categories: MovieCategory[];
  source: "tmdb" | "curated";
  tags?: string[];
  castNames?: string[];
  crewNames?: string[];
  matchType?: MatchType;
  matchLabel?: string;
  billingOrder?: number;
  popularity?: number;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
}

export interface MovieVideo {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface MovieReview {
  id: string;
  userId?: string;
  movieId: string;
  movieTitle?: string;
  author: string;
  rating: number; // 1 to 10
  title: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  source: "tmdb" | "user";
}

export interface MovieDetail extends Movie {
  budget: number;
  revenue: number;
  status: string;
  cast: CastMember[];
  crew: CrewMember[];
  videos: MovieVideo[];
  reviews: MovieReview[];
  similar: Movie[];
}

export interface WatchlistEntry {
  movieId: string;
  mediaType?: MediaType;
  title: string;
  year: string;
  director: string;
  runtime: number;
  rating: number;
  genres: string[];
  posterUrl: string | null;
  backdropUrl: string | null;
  accentTone: string;
  status: "to_watch" | "watched";
  addedAt: string;
}

export interface CatalogResponse {
  results: Movie[];
  matchedPeople?: MatchedPerson[];
  page: number;
  totalPages: number;
  totalResults: number;
  source: "tmdb" | "curated";
  category?: MovieCategory;
}

export interface HomeShelvesData {
  source: "tmdb" | "curated";
  spotlight: Movie[];
  trendingMovies: Movie[];
  nowPlaying: Movie[];
  popularMovies: Movie[];
  tvThisWeek: Movie[];
  popularShows: Movie[];
  comingSoon: Movie[];
}
