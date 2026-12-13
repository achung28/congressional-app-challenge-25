import Link from 'next/link';
import { PublicOnly } from './site-chrome';
import { linkClass } from '@/lib/site-paths';

// A server component, so the year is worked out once on the server and the page can't mismatch on 1 January.
export default function SiteFooter() {
  return (
    <PublicOnly>
      <footer className="bg-white border-t border-gray-200">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 px-2 text-sm text-gray-600 sm:px-4">
          <span className="px-3 py-2">&copy; {new Date().getFullYear()} UnReel</span>
          <PublicOnly only={['/']}>
            <Link href="https://www.vecteezy.com/free-photos/autumn" className={`${linkClass} text-gray-600`}>Autumn Stock photos by Vecteezy</Link>
          </PublicOnly>
          <Link href="/privacy" className={`${linkClass} text-gray-600`}>Privacy</Link>
        </div>
      </footer>
    </PublicOnly>
  );
}
