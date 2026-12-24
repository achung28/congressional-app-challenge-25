'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PUBLIC_PATHS, linkClass } from '@/lib/site-paths';

/** Shows its (server-rendered) children only on the public pages, or only on `only` when given. */
export function PublicOnly({ children, only }: { children: React.ReactNode; only?: string[] }) {
  const pathname = usePathname();
  return (only ?? PUBLIC_PATHS).includes(pathname) ? <>{children}</> : null;
}

const links = [
  { href: '/about', label: 'About' },
  { href: '/sign-in', label: 'Sign In' },
  { href: '/sign-up', label: 'Sign Up' },
];

export function SiteHeader() {
  const pathname = usePathname();
  if (!PUBLIC_PATHS.includes(pathname)) return null;
  return (
    <header className="bg-white">
      <nav aria-label="Main" className="mx-auto flex max-w-4xl flex-wrap items-center justify-between px-2 sm:px-4">
        <Link href="/" className={`${linkClass} text-lg! font-extrabold! text-blue-600`} aria-current={pathname === '/' ? 'page' : undefined}>
          UnReel
        </Link>
        <ul className="flex flex-wrap items-center">
          {links.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                prefetch={href === '/about' ? undefined : false}
                aria-current={pathname === href ? 'page' : undefined}
                className={`${linkClass} ${pathname === href ? 'text-blue-600 font-semibold!' : 'text-gray-700'}`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
