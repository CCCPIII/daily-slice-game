import { HowToPlayPage, SliceAboutPage, SlicePrivacyPage } from './components/PageSections';
import { SiteFooter, SiteNavbar, type NavKey } from './components/SiteChrome';
import { SliceGame } from './components/SliceGame';

export type SliceRoute = 'home' | 'practice' | 'how-to-play' | 'about' | 'privacy' | 'not-found';

export function resolveSliceRoute(pathname: string): SliceRoute {
  const clean = pathname.toLowerCase().replace(/index\.html$/, '').replace(/\/+$/, '') || '/';
  if (clean === '/') return 'home';
  if (clean === '/practice') return 'practice';
  if (clean === '/how-to-play') return 'how-to-play';
  if (clean === '/about') return 'about';
  if (clean === '/privacy') return 'privacy';
  return 'not-found';
}

export default function App({ initialRoute }: { initialRoute?: SliceRoute } = {}) {
  const attrPage =
    typeof document !== 'undefined'
      ? (document.documentElement.dataset.page as SliceRoute | undefined)
      : undefined;
  const route =
    initialRoute ||
    attrPage ||
    (typeof window !== 'undefined' ? resolveSliceRoute(window.location.pathname) : 'home');

  if (route === 'how-to-play') return <HowToPlayPage />;
  if (route === 'about') return <SliceAboutPage />;
  if (route === 'privacy') return <SlicePrivacyPage />;
  if (route === 'not-found') {
    return (
      <div className="min-h-screen flex flex-col">
        <SiteNavbar active="home" />
        <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
          <div className="text-xs font-bold tracking-widest text-[#E11D48] uppercase">404</div>
          <h1 className="mt-2 text-3xl font-extrabold text-gray-900">Puzzle Not Found</h1>
          <a
            href="/"
            className="mt-6 rounded-lg bg-[#E11D48] px-5 py-2.5 text-sm font-bold text-white"
          >
            Play Today’s DailySlice
          </a>
        </main>
        <SiteFooter />
      </div>
    );
  }

  const navKey: NavKey = route;
  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar active={navKey} />
      <main className="flex-1">
        <SliceGame initialMode={route === 'practice' ? 'practice' : 'daily'} />
      </main>
      <SiteFooter />
    </div>
  );
}
