'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { HomeIcon, QrCodeIcon, UserIcon } from 'lucide-react';
import { anyPanelOpen, closePanels } from '@/lib/panels';
import { TAB_TAPPED } from '@/lib/loading';

export default function BottomNavbar() {
  const pathname = usePathname();
  const router = useRouter();

  const onTabClick = (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // opens a new tab or window
    if (pathname === href) {
      if (anyPanelOpen()) {
        e.preventDefault();
        closePanels(Infinity);
      }
      window.dispatchEvent(new Event(TAB_TAPPED)); // Home and the red dot load again
    } else if (anyPanelOpen()) {
      // The new page takes the place of the panel, so Back goes to the page and not to a closed panel.
      e.preventDefault();
      router.replace(href);
    }
  };

  const tabs = [
    { name: 'Home', href: '/home', icon: HomeIcon },
    { name: 'Scan', href: '/scan', icon: QrCodeIcon },
    { name: 'Leaderboard', href: '/leaderboard', icon: UserIcon },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-inner z-50 h-16">
      <div className="grid grid-cols-3 h-full py-3">
        {tabs.map(({ name, href, icon: Icon }) => {
          const active = pathname === href;
          return (
        <Link key={name} href={href} onClick={(e) => onTabClick(e, href)} aria-current={active ? 'page' : undefined} className="flex flex-col items-center text-sm">
          <Icon className={`w-6 h-6 ${active ? 'text-blue-600' : 'text-gray-400'}`} />
          <span className={active ? 'text-blue-600' : 'text-gray-500'}>{name}</span>
        </Link>
          );
        })}
      </div>
    </nav>
  );
}
