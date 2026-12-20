import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Cormorant_Garamond,
  IBM_Plex_Mono,
  Manrope,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { CinemaField3D } from "@/components/CinemaField3D";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SearchOverlay } from "@/components/SearchOverlay";
import { AuthModal } from "@/components/AuthModal";
import { WatchlistToast } from "@/components/WatchlistToast";
import { ThemeDock } from "@/components/ThemeDock";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bricolage",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const ibmMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-mono",
  display: "swap",
});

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
    <html
      lang="en"
      className={`dark ${bricolage.variable} ${cormorant.variable} ${manrope.variable} ${ibmMono.variable}`}
      suppressHydrationWarning
    >
      <head>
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
          <ThemeDock />
        </AppProvider>
      </body>
    </html>
  );
}
