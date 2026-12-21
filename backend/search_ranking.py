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


MATCH_TYPE_PRIORITY: Dict[str, int] = {
    "title": 0,
    "metadata": 1,
    "director": 2,
    "cast": 3,
    "crew": 4,
}


def _parse_year(year_val: object) -> int:
    match = re.search(r"\d{4}", str(year_val or ""))
    return int(match.group(0)) if match else 0


def matches_person_query(person_name: str, folded_query: str) -> bool:
    name = fold_text(person_name)
    if not name or not folded_query:
        return False
    if len(folded_query) == 1:
        return any(tok.startswith(folded_query) for tok in name.split())
    if folded_query in name:
        return True
    q_tokens = folded_query.split()
    if len(q_tokens) > 1:
        n_tokens = name.split()
        return all(any(nt.startswith(qt) for nt in n_tokens) for qt in q_tokens)
    return False


def format_credit_label(role: str, person_name: str, media_type: str = "movie") -> str:
    clean = person_name.strip()
    if not clean:
        return ""
    if role == "director":
        return f"Created by {clean}" if media_type == "tv" else f"Directed by {clean}"
    if role == "cast":
        return f"Starring {clean}"
    return f"Crew: {clean}"


def _movie_dedup_key(movie: dict) -> str:
    media_prefix = "tv" if movie.get("mediaType") == "tv" else "tmdb"
    tmdb_id = movie.get("tmdbId")
    if tmdb_id is not None:
        return f"{media_prefix}-{tmdb_id}"
    return str(movie.get("id", "")).lower()


def deduplicate_movies(movies: List[dict]) -> List[dict]:
    by_key: Dict[str, dict] = {}
    for movie in movies:
        key = _movie_dedup_key(movie)
        if not key:
            continue
        existing = by_key.get(key)
        if not existing:
            by_key[key] = dict(movie)
            continue

        e_rank = MATCH_TYPE_PRIORITY.get(str(existing.get("matchType") or ""), 99)
        i_rank = MATCH_TYPE_PRIORITY.get(str(movie.get("matchType") or ""), 99)
        prefer_incoming = i_rank < e_rank or (
            i_rank == e_rank and bool(movie.get("matchLabel")) and not existing.get("matchLabel")
        )
        merged = {**existing, **movie}
        merged["director"] = movie.get("director") or existing.get("director") or ""
        merged["castNames"] = (
            movie.get("castNames")
            if len(movie.get("castNames") or []) >= len(existing.get("castNames") or [])
            else existing.get("castNames") or []
        )
        merged["crewNames"] = (
            movie.get("crewNames")
            if len(movie.get("crewNames") or []) >= len(existing.get("crewNames") or [])
            else existing.get("crewNames") or []
        )
        merged["tags"] = movie.get("tags") or existing.get("tags") or []
        merged["posterUrl"] = movie.get("posterUrl") or existing.get("posterUrl")
        merged["backdropUrl"] = movie.get("backdropUrl") or existing.get("backdropUrl")
        merged["popularity"] = max(float(movie.get("popularity") or 0), float(existing.get("popularity") or 0)) or None
        e_bill, i_bill = existing.get("billingOrder"), movie.get("billingOrder")
        if e_bill is not None and i_bill is not None:
            merged["billingOrder"] = min(e_bill, i_bill)
        else:
            merged["billingOrder"] = i_bill if i_bill is not None else e_bill
        merged["matchType"] = movie.get("matchType") if prefer_incoming else existing.get("matchType")
        merged["matchLabel"] = movie.get("matchLabel") if prefer_incoming else existing.get("matchLabel")
        by_key[key] = merged
    return list(by_key.values())


def _find_credit_match(movie: dict, folded_query: str):
    media_type = str(movie.get("mediaType") or "movie")
    director = str(movie.get("director") or "")
    if director and matches_person_query(director, folded_query):
        return ("director", format_credit_label("director", director, media_type), 0)

    mt = movie.get("matchType")
    if mt in ("director", "cast", "crew"):
        return (mt, str(movie.get("matchLabel") or ""), movie.get("billingOrder"))

    for idx, name in enumerate(movie.get("castNames") or []):
        if matches_person_query(str(name), folded_query):
            return ("cast", format_credit_label("cast", str(name), media_type), idx)

    for name in movie.get("crewNames") or []:
        if matches_person_query(str(name), folded_query):
            return ("crew", format_credit_label("crew", str(name), media_type), None)

    return None


def extract_matched_people(movies: List[dict], raw_query: str) -> List[dict]:
    q = fold_text(raw_query)
    if not q:
        return []
    people: Dict[str, dict] = {}
    seen_movies: Dict[str, Set[str]] = {}

    def add(name: str, dept: str, movie_key: str):
        clean = name.strip()
        if not clean or not matches_person_query(clean, q):
            return
        key = fold_text(clean)
        if key not in people:
            people[key] = {
                "id": f"person-{key.replace(' ', '-')}",
                "name": clean,
                "knownForDepartment": dept,
                "profileUrl": None,
                "creditCount": 1,
            }
            seen_movies[key] = {movie_key}
            return
        if movie_key not in seen_movies[key]:
            seen_movies[key].add(movie_key)
            people[key]["creditCount"] += 1
        if dept == "Directing" and people[key]["knownForDepartment"] != "Directing":
            people[key]["knownForDepartment"] = dept

    for movie in movies:
        mk = _movie_dedup_key(movie)
        if movie.get("director"):
            add(str(movie["director"]), "Directing", mk)
        for cn in movie.get("castNames") or []:
            add(str(cn), "Acting", mk)
        for crn in movie.get("crewNames") or []:
            add(str(crn), "Crew", mk)

    return sorted(
        people.values(),
        key=lambda p: (-p["creditCount"], 0 if fold_text(p["name"]).startswith(q) else 1, p["name"].lower()),
    )


def rank_and_filter_movies(movies: List[dict], raw_query: str) -> List[dict]:
    """
    Ranks non-empty search queries strictly in two tiers:
      - Tier 1: Title prefix > title substring > metadata (genre/tags/overview/tagline)
      - Tier 2: Credit matches (director / cast / crew), ordered by popularity, rating, billing order, release year
    """
    deduped = deduplicate_movies(movies)
    q = fold_text(raw_query)
    if not q:
        return deduped

    is_single_char = len(q) == 1
    matched_genres = normalize_genre_query(raw_query)

    tier1_prefix: List[dict] = []
    tier1_contains: List[dict] = []
    tier1_meta: List[dict] = []
    tier2_credits: List[dict] = []

    for movie in deduped:
        title = fold_text(movie.get("title", ""))
        original_title = fold_text(movie.get("originalTitle") or "")

        if title.startswith(q) or (original_title and original_title.startswith(q)):
            tier1_prefix.append({**movie, "matchType": "title", "matchLabel": None})
            continue

        if q in title or (original_title and q in original_title):
            tier1_contains.append({**movie, "matchType": "title", "matchLabel": None})
            continue

        overview_hit = (not is_single_char) and (q in fold_text(str(movie.get("overview") or "")))
        tagline_hit = (not is_single_char) and (q in fold_text(str(movie.get("tagline") or "")))
        tag_hit = (not is_single_char) and any(q in fold_text(str(t)) for t in (movie.get("tags") or []))
        genre_hit = movie_matches_normalized_genres(movie, matched_genres)

        if genre_hit or tag_hit or overview_hit or tagline_hit:
            if (not is_single_char) or len(tier1_meta) < 6:
                tier1_meta.append({**movie, "matchType": "metadata", "matchLabel": None})
            continue

        credit = _find_credit_match(movie, q)
        if credit:
            role, label, billing = credit
            tier2_credits.append({
                **movie,
                "matchType": role,
                "matchLabel": label or movie.get("matchLabel"),
                "billingOrder": billing if billing is not None else movie.get("billingOrder"),
            })

    import math

    sort_key = lambda m: (-float(m.get("rating", 0.0)), str(m.get("title", "")).lower())

    def credit_sort_key(m: dict):
        mt = m.get("matchType")
        role_boost = 25.0 if mt == "director" else (10.0 if mt == "crew" else 0.0)
        vote_boost = math.log10(max(1, int(m.get("voteCount") or 0)) + 1) * 20.0
        pop_boost = min(25.0, math.log10(max(1.0, float(m.get("popularity") or 0.0)) + 1) * 10.0)
        bill = m.get("billingOrder")
        bill_boost = max(0, 10 - int(bill)) if bill is not None else 0
        score = role_boost + vote_boost + pop_boost + bill_boost + float(m.get("rating", 0.0)) * 1.5
        return (-round(score, 2), -_parse_year(m.get("year")), str(m.get("title", "")).lower())
    tier1_prefix.sort(key=sort_key)
    tier1_contains.sort(key=sort_key)
    tier1_meta.sort(key=sort_key)
    tier2_credits.sort(key=credit_sort_key)

    return [*tier1_prefix, *tier1_contains, *tier1_meta, *tier2_credits]
