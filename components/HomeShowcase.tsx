"use client";

import type { HomeShelvesData } from "@/lib/types";
import { HeroCarousel } from "./HeroCarousel";
import { MediaShelf } from "./MediaShelf";

interface HomeShowcaseProps {
  shelves: HomeShelvesData;
}

export function HomeShowcase({ shelves }: HomeShowcaseProps) {
  return (
    <div className="mx-auto max-w-[1320px] px-5 pb-8 md:px-10">
      {/* Trending Spotlight Hero (3s auto-advance) */}
      <HeroCarousel movies={shelves.spotlight} source={shelves.source} />

      {/* 6 Home Page Shelves in Exact Required Order */}
      <div className="mt-6 space-y-12 md:mt-8 md:space-y-14">
        <MediaShelf
          title="Trending This Week"
          subtitle="what everyone is watching"
          items={shelves.trendingMovies}
          href="/movies?cat=trending"
          from="movies"
        />

        <MediaShelf
          title="Now Playing"
          subtitle="in cinemas this week"
          items={shelves.nowPlaying}
          href="/movies?cat=now_playing"
          from="movies"
        />

        <MediaShelf
          title="Popular Movies"
          subtitle="crowd favourites"
          items={shelves.popularMovies}
          href="/movies?cat=popular"
          from="movies"
        />

        <MediaShelf
          title="On TV This Week"
          subtitle="airing now"
          items={shelves.tvThisWeek}
          href="/tv?cat=tv_airing"
          from="tv"
        />

        <MediaShelf
          title="Popular Shows"
          subtitle="binge-worthy picks"
          items={shelves.popularShows}
          href="/tv?cat=tv_popular"
          from="tv"
        />

        <MediaShelf
          title="Coming Soon"
          subtitle="add to your watchlist before release"
          items={shelves.comingSoon}
          href="/movies?cat=upcoming"
          from="movies"
        />
      </div>
    </div>
  );
}
