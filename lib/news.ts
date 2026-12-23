export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl?: string | null;
}

export interface NewsApiResponse {
  items: NewsArticle[];
  source: "live" | "cache" | "fallback";
  fetchedAt: string;
  note?: string;
}

export const FALLBACK_NEWS_ITEMS: NewsArticle[] = [
  {
    id: "fallback-variety-festivals",
    title: "International Festival Lineups Spotlight Independent Cinematography",
    summary:
      "Major seasonal festivals are leaning into medium-format restorations, debut international directors, and theatrical-first premieres.",
    url: "https://variety.com/v/film/",
    source: "Variety Film",
    publishedAt: "2026-12-19T14:00:00.000Z",
    imageUrl: "/images/hero-cinema.jpg",
  },
  {
    id: "fallback-thr-boxoffice",
    title: "Theatrical Windows Expand as Audiences Return for Original Features",
    summary:
      "Studios and specialty distributors report renewed momentum for mid-budget thrillers and event cinema across global screens.",
    url: "https://www.hollywoodreporter.com/c/movies/",
    source: "The Hollywood Reporter",
    publishedAt: "2026-12-18T18:30:00.000Z",
    imageUrl: "/images/velvet-meridian.jpg",
  },
  {
    id: "fallback-collider-tv",
    title: "Prestige Limited Series Lead This Season's Most Anticipated TV Releases",
    summary:
      "From neo-noir mysteries to character-driven sci-fi dramas, streaming and broadcast networks are betting on tighter episode runs.",
    url: "https://collider.com/tv-news/",
    source: "Collider",
    publishedAt: "2026-12-17T11:15:00.000Z",
    imageUrl: "/images/glass-horizon.jpg",
  },
  {
    id: "fallback-indiewire-restorations",
    title: "4K Archive Restorations Bring Classic World Cinema Back to Repertory Houses",
    summary:
      "Film preservationists unveiled a new slate of scanned negatives heading to independent theaters and collector editions next year.",
    url: "https://www.indiewire.com/c/film/",
    source: "IndieWire",
    publishedAt: "2026-12-16T09:45:00.000Z",
    imageUrl: "/images/paper-harbor.jpg",
  },
  {
    id: "fallback-variety-scores",
    title: "Film Composers Blend Analog Synthesizers with Live Chamber Ensembles",
    summary:
      "A closer look at how contemporary movie scores are moving away from wall-to-wall percussion toward restrained melodic motifs.",
    url: "https://variety.com/v/music/",
    source: "Variety Film",
    publishedAt: "2026-12-15T16:20:00.000Z",
    imageUrl: "/images/copper-echo.jpg",
  },
  {
    id: "fallback-thr-awards",
    title: "Critics Groups Begin Unveiling Year-End Film and Performance Shortlists",
    summary:
      "Early regional critics awards highlight standout ensemble casts, screenplay craft, and visual design across drama and animation.",
    url: "https://www.hollywoodreporter.com/t/awards/",
    source: "The Hollywood Reporter",
    publishedAt: "2026-12-14T20:00:00.000Z",
    imageUrl: "/images/solstice-drift.jpg",
  },
];

export function formatNewsTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Recent";
  const diffMs = Date.now() - date.getTime();
  const diffHours = Math.floor(diffMs / 36e5);
  if (diffHours >= 0 && diffHours < 1) return "Just now";
  if (diffHours >= 1 && diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays >= 1 && diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
