import re
import unicodedata
from typing import Dict, List, Set

GENRE_ALIASES: Dict[str, List[str]] = {
    "action": ["action", "aksiyon"],
    "adventure": ["adventure", "macera"],
    "animation": ["animation", "animasyon"],
    "comedy": ["comedy", "komedi"],
    "crime": ["crime", "suc", "suç"],
    "documentary": ["documentary", "belgesel"],
    "drama": ["drama", "dram"],
    "family": ["family", "aile"],
    "fantasy": ["fantasy", "fantastik"],
    "history": ["history", "tarih", "tarihi"],
    "horror": ["horror", "korku"],
    "music": ["music", "muzik", "müzik"],
    "mystery": ["mystery", "gizem"],
    "romance": ["romance", "romantik", "ask", "aşk"],
    "sci-fi": [
        "sci-fi",
        "scifi",
        "science fiction",
        "bilim kurgu",
        "bilimkurgu",
        "bilim",
    ],
    "thriller": ["thriller", "gerilim"],
    "war": ["war", "savas", "savaş"],
    "western": ["western", "kovboy"],
    "neo-noir": ["neo-noir", "noir", "kara film"],
    "architecture": ["architecture", "mimari", "mimarlik", "mimarlık"],
}


def fold_text(value: str) -> str:
    if not value:
        return ""
    lowered = value.lower().replace("ı", "i")
    normalized = unicodedata.normalize("NFD", lowered)
    stripped = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped).strip()


def normalize_genre_query(raw_query: str) -> List[str]:
    q = fold_text(raw_query)
    if not q:
        return []

    matched: List[str] = []
    seen: Set[str] = set()
    is_single_char = len(q) == 1
    max_single_char_expansions = 2

    for canonical, aliases in GENRE_ALIASES.items():
        folded_aliases = [fold_text(a) for a in aliases]
        canonical_folded = fold_text(canonical)
        exact = any(a == q or canonical_folded == q for a in folded_aliases)
        prefix = any(a.startswith(q) for a in folded_aliases)
        sub = (not is_single_char) and any(q in a for a in folded_aliases)

        if (exact or prefix or sub) and canonical not in seen:
            matched.append(canonical)
            seen.add(canonical)
            if is_single_char and len(matched) >= max_single_char_expansions:
                break

    return matched


def movie_matches_normalized_genres(movie: dict, target_canonicals: List[str]) -> bool:
    if not target_canonicals:
        return False
    movie_genres = [fold_text(g) for g in movie.get("genres", [])]
    movie_categories = [fold_text(c) for c in movie.get("categories", [])]

    for canonical in target_canonicals:
        aliases = [fold_text(a) for a in GENRE_ALIASES.get(canonical, [canonical])]
        for mg in movie_genres:
            if any(mg == alias or alias in mg or mg in alias for alias in aliases):
                return True
        for mc in movie_categories:
            if canonical in mc or any(alias in mc for alias in aliases):
                return True
    return False


def movie_matches_genre_label(movie: dict, selected_genre: str) -> bool:
    clean = fold_text(selected_genre)
    if not clean or clean in ("all", "tumu"):
        return True
    targets = normalize_genre_query(selected_genre)
    if targets and movie_matches_normalized_genres(movie, targets):
        return True
    return any(clean in fold_text(g) for g in movie.get("genres", []))


def deduplicate_movies(movies: List[dict]) -> List[dict]:
    seen: Set[str] = set()
    output: List[dict] = []
    for movie in movies:
        media_prefix = "tv" if movie.get("mediaType") == "tv" else "tmdb"
        tmdb_id = movie.get("tmdbId")
        if tmdb_id is not None:
            key = f"{media_prefix}-{tmdb_id}"
        else:
            key = str(movie.get("id", "")).lower()
        if not key or key in seen:
            continue
        seen.add(key)
        output.append(movie)
    return output


def rank_and_filter_movies(movies: List[dict], raw_query: str) -> List[dict]:
    """
    Ranks non-empty search queries strictly in order:
      1) Titles starting with the query (case-insensitive)
      2) Titles containing the query
      3) Genre/category match (EN/TR normalized; capped for single-letter queries)
    """
    deduped = deduplicate_movies(movies)
    q = fold_text(raw_query)
    if not q:
        return deduped

    is_single_char = len(q) == 1
    matched_genres = normalize_genre_query(raw_query)

    tier1: List[dict] = []
    tier2: List[dict] = []
    tier3: List[dict] = []

    for movie in deduped:
        title = fold_text(movie.get("title", ""))
        original_title = fold_text(movie.get("originalTitle") or "")

        if title.startswith(q) or (original_title and original_title.startswith(q)):
            tier1.append(movie)
            continue

        if q in title or (original_title and q in original_title):
            tier2.append(movie)
            continue

        if movie_matches_normalized_genres(movie, matched_genres):
            if (not is_single_char) or len(tier3) < 6:
                tier3.append(movie)

    sort_key = lambda m: (-float(m.get("rating", 0.0)), str(m.get("title", "")).lower())
    tier1.sort(key=sort_key)
    tier2.sort(key=sort_key)
    tier3.sort(key=sort_key)

    return [*tier1, *tier2, *tier3]
