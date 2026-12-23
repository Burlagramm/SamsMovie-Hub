import math
import re
import unicodedata
from typing import Dict, List, Set, Tuple, Optional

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
    "sci-fi": ["sci-fi", "scifi", "science fiction", "bilim kurgu", "bilimkurgu", "bilim"],
    "thriller": ["thriller", "gerilim"],
    "war": ["war", "savas", "savaş"],
    "western": ["western", "kovboy"],
    "neo-noir": ["neo-noir", "noir", "kara film"],
    "architecture": ["architecture", "mimari", "mimarlik", "mimarlık"],
}

MATCH_TYPE_PRIORITY = {"title": 0, "metadata": 1, "director": 2, "cast": 3, "crew": 4}
SCORE = {"director": 25.0, "crew": 10.0, "vote": 20.0, "popularity": 10.0, "rating": 1.5}

def fold_text(value: str) -> str:
    if not value:
        return ""
    normalized = unicodedata.normalize("NFD", value.lower().replace("ı", "i"))
    stripped = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", stripped).strip()

# Sabit olduğu için bir kere hesapla, her aramada tekrar fold etme
FOLDED_ALIASES = {c: [fold_text(a) for a in aliases] for c, aliases in GENRE_ALIASES.items()}

def normalize_genre_query(raw_query: str) -> List[str]:
    q = fold_text(raw_query)
    if not q:
        return []
    matched = []
    for canonical, aliases in FOLDED_ALIASES.items():
        hit = any(a == q or a.startswith(q) or (len(q) > 1 and q in a) for a in aliases)
        if hit:
            matched.append(canonical)
            if len(q) == 1 and len(matched) >= 2:  # tek harfte patlamasın
                break
    return matched

def movie_matches_normalized_genres(movie: dict, targets: List[str]) -> bool:
    if not targets:
        return False
    genres = [fold_text(g) for g in movie.get("genres", [])]
    categories = [fold_text(c) for c in movie.get("categories", [])]
    for canonical in targets:
        aliases = FOLDED_ALIASES.get(canonical, [canonical])
        if any(mg == a or a in mg or mg in a for mg in genres for a in aliases):
            return True
        if any(canonical in mc or a in mc for mc in categories for a in aliases):
            return True
    return False

def movie_matches_genre_label(movie: dict, selected_genre: str) -> bool:
    clean = fold_text(selected_genre)
    if not clean or clean in ("all", "tumu"):
        return True
    return movie_matches_normalized_genres(movie, normalize_genre_query(selected_genre)) or \
        any(clean in fold_text(g) for g in movie.get("genres", []))

def matches_person_query(person_name: str, q: str) -> bool:
    name = fold_text(person_name)
    if not name or not q:
        return False
    if len(q) == 1:
        return any(tok.startswith(q) for tok in name.split())
    if q in name:
        return True
    # "christopher nol" gibi kısmi çok kelimeli arama
    return all(any(nt.startswith(qt) for nt in name.split()) for qt in q.split())

def format_credit_label(role: str, name: str, media_type: str = "movie") -> str:
    name = name.strip()
    if not name:
        return ""
    if role == "director":
        return f"Created by {name}" if media_type == "tv" else f"Directed by {name}"
    return f"Starring {name}" if role == "cast" else f"Crew: {name}"

def iter_credits(movie: dict):
    """Director -> cast -> crew gezme işi tek yerde."""
    if movie.get("director"):
        yield "director", str(movie["director"]), 0
    for i, name in enumerate(movie.get("castNames") or []):
        yield "cast", str(name), i
    for name in movie.get("crewNames") or []:
        yield "crew", str(name), None

def _dedup_key(movie: dict) -> str:
    prefix = "tv" if movie.get("mediaType") == "tv" else "tmdb"
    return f"{prefix}-{movie['tmdbId']}" if movie.get("tmdbId") is not None \
        else str(movie.get("id", "")).lower()

def deduplicate_movies(movies: List[dict]) -> List[dict]:
    by_key: Dict[str, dict] = {}
    for movie in movies:
        key = _dedup_key(movie)
        if not key:
            continue
        old = by_key.get(key)
        if not old:
            by_key[key] = dict(movie)
            continue

        # Daha önemli eşleşme kazansın: title > metadata > director > cast > crew
        old_rank = MATCH_TYPE_PRIORITY.get(old.get("matchType") or "", 99)
        new_rank = MATCH_TYPE_PRIORITY.get(movie.get("matchType") or "", 99)
        prefer_new = new_rank < old_rank or (
            new_rank == old_rank and movie.get("matchLabel") and not old.get("matchLabel"))

        merged = {**old, **movie}
        for field in ("director", "tags", "posterUrl", "backdropUrl"):
            merged[field] = movie.get(field) or old.get(field)
        for field in ("castNames", "crewNames"):  # uzun liste kazansın
            merged[field] = max(old.get(field) or [], movie.get(field) or [], key=len)
        merged["popularity"] = max(float(old.get("popularity") or 0),
                                    float(movie.get("popularity") or 0)) or None
        bills = [b for b in (old.get("billingOrder"), movie.get("billingOrder")) if b is not None]
        merged["billingOrder"] = min(bills) if bills else None
        winner = movie if prefer_new else old
        merged["matchType"], merged["matchLabel"] = winner.get("matchType"), winner.get("matchLabel")
        by_key[key] = merged
    return list(by_key.values())

def _find_credit_match(movie: dict, q: str) -> Optional[Tuple[str, str, Optional[int]]]:
    for role, name, billing in iter_credits(movie):
        if matches_person_query(name, q):
            return role, format_credit_label(role, name, movie.get("mediaType") or "movie"), billing
    mt = movie.get("matchType")
    return (mt, movie.get("matchLabel") or "", movie.get("billingOrder")) \
        if mt in ("director", "cast", "crew") else None

def extract_matched_people(movies: List[dict], raw_query: str) -> List[dict]:
    q = fold_text(raw_query)
    if not q:
        return []
    people, seen = {}, {}
    dept = {"director": "Directing", "cast": "Acting", "crew": "Crew"}

    for movie in movies:
        mk = _dedup_key(movie)
        for role, name, _ in iter_credits(movie):
            if not matches_person_query(name, q):
                continue
            key = fold_text(name)
            person = people.setdefault(key, {
                "id": f"person-{key.replace(' ', '-')}", "name": name.strip(),
                "knownForDepartment": dept[role], "profileUrl": None, "creditCount": 0})
            if mk not in seen.setdefault(key, set()):
                seen[key].add(mk)
                person["creditCount"] += 1
            if role == "director":
                person["knownForDepartment"] = "Directing"

    return sorted(people.values(), key=lambda p: (
        -p["creditCount"], not fold_text(p["name"]).startswith(q), p["name"].lower()))

def _credit_score(m: dict) -> float:
    bill = m.get("billingOrder")
    return (
        SCORE.get(m.get("matchType"), 0.0)
        + math.log10(max(1, int(m.get("voteCount") or 0)) + 1) * SCORE["vote"]
        + min(25.0, math.log10(max(1.0, float(m.get("popularity") or 0)) + 1) * SCORE["popularity"])
        + (max(0, 10 - int(bill)) if bill is not None else 0)
        + float(m.get("rating") or 0) * SCORE["rating"]
    )

def rank_and_filter_movies(movies: List[dict], raw_query: str) -> List[dict]:
    deduped, q = deduplicate_movies(movies), fold_text(raw_query)
    if not q:
        return deduped

    single, genres = len(q) == 1, normalize_genre_query(raw_query)
    prefix, contains, meta, credits = [], [], [], []

    for movie in deduped:
        titles = [fold_text(movie.get("title", "")), fold_text(movie.get("originalTitle") or "")]
        if any(t.startswith(q) for t in titles if t):
            prefix.append({**movie, "matchType": "title", "matchLabel": None})
        elif any(q in t for t in titles if t):
            contains.append({**movie, "matchType": "title", "matchLabel": None})
        elif movie_matches_normalized_genres(movie, genres) or (not single and (
                q in fold_text(str(movie.get("overview") or ""))
                or q in fold_text(str(movie.get("tagline") or ""))
                or any(q in fold_text(str(t)) for t in movie.get("tags") or []))):
            if not single or len(meta) < 6:
                meta.append({**movie, "matchType": "metadata", "matchLabel": None})
        elif credit := _find_credit_match(movie, q):
            role, label, billing = credit
            credits.append({**movie, "matchType": role,
                            "matchLabel": label or movie.get("matchLabel"),
                            "billingOrder": billing if billing is not None else movie.get("billingOrder")})

    by_rating = lambda m: (-float(m.get("rating") or 0), str(m.get("title", "")).lower())
    for tier in (prefix, contains, meta):
        tier.sort(key=by_rating)
    credits.sort(key=lambda m: (-round(_credit_score(m), 2),
                                -int(re.search(r"\d{4}", str(m.get("year") or "")).group(0))
                                if re.search(r"\d{4}", str(m.get("year") or "")) else 0,
                                str(m.get("title", "")).lower()))
    return [*prefix, *contains, *meta, *credits]
