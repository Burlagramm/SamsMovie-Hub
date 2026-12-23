import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-[var(--hairline)] bg-[var(--canvas)]/90">
      <div className="mx-auto flex max-w-[1320px] items-center px-5 py-8 md:px-10">
        <Link href="/" className="font-display text-sm font-semibold text-[var(--ink)] whitespace-nowrap">
          SamsMovie
        </Link>
      </div>
    </footer>
  );
}
