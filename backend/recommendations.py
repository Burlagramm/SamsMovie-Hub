from typing import List, Set

from .search_ranking import deduplicate_movies, fold_text, normalize_genre_query


def score_movie_recommendation(
    movie: dict,
    favorite_canonicals: Set[str],
    favorite_folded: Set[str],
    preferred_media_type: str,
) -> float:
    score = 0.0
    movie_genres = movie.get("genres", [])
    matched_genre_count = 0

    for g in movie_genres:
        fg = fold_text(g)
        if fg in favorite_folded:
            matched_genre_count += 1
            continue
        for c in normalize_genre_query(g):
            if c in favorite_canonicals:
                matched_genre_count += 1
                break

    score += matched_genre_count * 3.0

    # Reward quality and established audience vote count
    rating = float(movie.get("rating") or 0.0)
    votes = int(movie.get("voteCount") or 0)
    score += rating * 0.6
    if votes > 500:
        score += 0.6
    elif votes > 100:
        score += 0.3

    # Subtle affinity boost for preferred media type
    media_type = movie.get("mediaType") or "movie"
    if preferred_media_type in ("movie", "tv") and media_type == preferred_media_type:
        score += 1.2

    return score


def recommend_movies(
    candidates: List[dict],
    favorite_genres: List[str],
    watched_ids: List[str],
    preferred_media_type: str = "all",
    limit: int = 12,
) -> List[dict]:
    excluded = {str(item_id).strip().lower() for item_id in watched_ids if item_id}
    deduped = deduplicate_movies(candidates)

    favorite_folded: Set[str] = set()
    favorite_canonicals: Set[str] = set()
    for g in favorite_genres:
        fg = fold_text(g)
        if not fg:
            continue
        favorite_folded.add(fg)
        for c in normalize_genre_query(g):
            favorite_canonicals.add(c)

    filtered: List[dict] = []
    for movie in deduped:
        mid = str(movie.get("id", "")).lower()
        if mid in excluded:
            continue
        if preferred_media_type in ("movie", "tv"):
            if (movie.get("mediaType") or "movie") != preferred_media_type:
                continue
        filtered.append(movie)

    scored = [
        (
            score_movie_recommendation(
                movie,
                favorite_canonicals,
                favorite_folded,
                preferred_media_type,
            ),
            -float(movie.get("rating") or 0.0),
            str(movie.get("title", "")).lower(),
            movie,
        )
        for movie in filtered
    ]
    scored.sort(key=lambda row: (-row[0], row[1], row[2]))

    safe_limit = max(1, min(30, limit))
    return [row[3] for row in scored[:safe_limit]]
