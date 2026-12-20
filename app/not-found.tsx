import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[1320px] flex-col items-start justify-center gap-5 px-6 py-20 md:px-10">
      <p className="font-mono text-xs text-[var(--ink-muted)]">404</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--ink)] md:text-5xl">
        This frame isn&apos;t in the archive.
      </h1>
      <p className="max-w-md text-sm text-[var(--ink-muted)]">
        The film or page you requested could not be found. Return to the showcase to keep exploring.
      </p>
      <Link
        href="/"
        className="inline-flex h-10 items-center rounded-md bg-[var(--ink)] px-5 text-sm font-medium text-[var(--canvas)] hover:opacity-88 transition-opacity"
      >
        Return home
      </Link>
    </div>
  );
}
