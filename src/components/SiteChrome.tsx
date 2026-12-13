import type { ReactNode } from 'react';
import { Scissors } from 'lucide-react';

export type NavKey = 'home' | 'practice' | 'how-to-play' | 'about' | 'privacy';

const NAV_LINKS: Array<{ key: NavKey; label: string; href: string }> = [
  { key: 'home', label: 'Daily Challenge', href: '/' },
  { key: 'practice', label: 'Endless Practice', href: '/practice/' },
  { key: 'how-to-play', label: 'How to Play', href: '/how-to-play/' },
];

export function SiteNavbar({ active }: { active: NavKey }) {
  return (
    <header className="sm:sticky sm:top-0 z-30 border-b border-stone-200 bg-[#FAF8F4]/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:py-3 sm:px-6">
        <a href="/" className="flex items-center gap-2.5 text-gray-900 no-underline">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E11D48] text-white shadow-xs">
            <Scissors className="h-5 w-5" />
          </span>
          <div>
            <span className="text-lg font-extrabold tracking-tight">DailySlice</span>
            <span className="hidden text-xs text-stone-500 sm:block">
              Precision Geometry Cutting Puzzle
            </span>
          </div>
        </a>

        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {NAV_LINKS.map((item) => {
            const isActive = active === item.key;
            return (
              <a
                key={item.key}
                href={item.href}
                className={`rounded-md px-3 py-1.5 font-semibold transition-colors ${
                  isActive
                    ? 'bg-gray-900 text-white'
                    : 'text-stone-600 hover:bg-stone-200/70 hover:text-gray-900'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-stone-200 bg-[#F2EFE8]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-7 text-xs text-stone-600 sm:px-6">
        <div>
          <strong className="text-gray-900">DailySlice</strong> — 5 fresh geometry cuts every day at 00:00 UTC.
        </div>
        <div className="flex flex-wrap gap-4 font-medium">
          <a href="/practice/" className="hover:text-[#E11D48]">Endless Practice</a>
          <a href="/how-to-play/" className="hover:text-[#E11D48]">How to Play</a>
          <a href="/about/" className="hover:text-[#E11D48]">About</a>
          <a href="/privacy/" className="hover:text-[#E11D48]">Privacy</a>
        </div>
      </div>
    </footer>
  );
}

export function StaticPageShell({
  active,
  eyebrow,
  title,
  description,
  children,
}: {
  active: NavKey;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar active={active} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="border-b border-stone-200 pb-6">
          <div className="text-xs font-bold tracking-wider text-[#E11D48] uppercase">{eyebrow}</div>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-3 text-base text-stone-600">{description}</p>
        </div>
        <div className="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
