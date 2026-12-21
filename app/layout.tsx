import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { CinemaField3D } from "@/components/CinemaField3D";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SearchOverlay } from "@/components/SearchOverlay";
import { AuthModal } from "@/components/AuthModal";
import { WatchlistToast } from "@/components/WatchlistToast";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500;1,600&family=IBM+Plex+Mono:wght@400;500&family=Manrope:wght@400;500;600;700&display=swap";

export const metadata: Metadata = {
  title: "SamsMovie Hub — Curated Cinema Archive & Reviews",
  description:
    "Minimal editorial cinema showcase with TMDB movie discovery, live search, user reviews, Framer Motion transitions, subtle Three.js 3D atmosphere, and dark mode.",
  openGraph: {
    title: "SamsMovie Hub",
    description:
      "Minimal editorial cinema showcase with TMDB movie discovery, live search, user reviews, and immersive motion.",
    type: "website",
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('samsmovie_theme_v1');
    if (t === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)] antialiased">
        <AppProvider>
          <CinemaField3D />
          <SiteHeader />
          <main className="relative z-10 flex-1">{children}</main>
          <SiteFooter />
          <SearchOverlay />
          <AuthModal />
          <WatchlistToast />
        </AppProvider>
      </body>
    </html>
  );
}
