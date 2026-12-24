'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { ArrowLeft, Settings, User, UserPlus } from 'lucide-react';
import { auth } from '@/app/firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { closePanels } from '@/lib/panels';
import { usePanel } from '@/lib/use-panel';
import { readList } from '@/lib/friend-data';
import { refreshOn, TAB_TAPPED } from '@/lib/loading';
import { lazyPart, loadSoon } from './lazy-part';

// Only opened on tap, so they load after the page, not with it.
const loadProfile = () => import('./profile');
const loadSettings = () => import('./settings');
const loadAddFriend = () => import('./add-friend');
const ProfileComponent = lazyPart(loadProfile);
const SettingsComponent = lazyPart(loadSettings);
const AddFriendComponent = lazyPart(loadAddFriend);

export default function TopNavbar({ onPanelChange }: { onPanelChange?: (open: boolean) => void } = {}) {
  const [activeOverlay, setActiveOverlay] = useState<'profile' | 'settings' | 'add-friend' | null>(null);
  const pathname = usePathname();
  const [hasIncomingRequests, setHasIncomingRequests] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  usePanel(activeOverlay !== null, () => setActiveOverlay(null), panelRef, barRef);

  useEffect(() => loadSoon(loadProfile, loadSettings, loadAddFriend), []);

  useEffect(() => {
    let currentUid: string | null = null;
    const checkRequests = async (uid: string) => {
      try {
        const requests = await readList(`users/${uid}/inFriendRequests`);
        if (uid === currentUid) setHasIncomingRequests(requests.length > 0);
      } catch (err) {
        console.error('Could not check friend requests', err); // the red dot stays as it is
      }
    };
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        currentUid = user.uid;
        checkRequests(user.uid);
      } else {
        currentUid = null;
        setHasIncomingRequests(false);
      }
    });
    // Sent by the Add Friends panel after a request was accepted or declined.
    const recheck = () => { if (currentUid) checkRequests(currentUid); };
    const stopRefresh = refreshOn(recheck, ['friends-changed', TAB_TAPPED]);
    return () => {
      unsubscribe();
      stopRefresh();
    };
  }, []);

  // The Scan page turns its camera off while a panel covers it.
  useEffect(() => { onPanelChange?.(activeOverlay !== null); }, [activeOverlay, onPanelChange]);

  const handleBack = () => closePanels();

  const overlayLabel =
    activeOverlay === null
      ? ''
      : {
          profile: 'Profile',
          settings: 'Settings',
          'add-friend': 'Add Friends',
        }[activeOverlay];

  const pageTitleMap: Record<string, string> = {
    '/home': 'Home',
    '/scan': 'Scan',
    '/leaderboard': 'Leaderboard',
  };

  const pageTitle = pageTitleMap[pathname] ?? '';

  return (
    <>
      {/* Top Navbar */}
      <div ref={barRef} className="fixed top-0 left-0 right-0 z-50 px-[16px] py-3 pointer-events-none">
        <div className={`h-12 items-center ${activeOverlay ? 'flex' : 'grid grid-cols-[1fr_auto_1fr] gap-[8px]'}`}>
          {activeOverlay ? (
            <div className="pointer-events-auto flex items-center space-x-2">
              <button onClick={handleBack} aria-label="Back" className="bg-white shadow-md rounded-full p-[8px] cursor-pointer">
                <ArrowLeft className="w-6 h-6 text-gray-700" />
              </button>
              <span className="text-lg font-medium text-black">{overlayLabel}</span>
            </div>
          ) : (
            <>
              {/* Left - Profile */}
              <div className="pointer-events-auto justify-self-start">
                <button
                  onClick={() => setActiveOverlay('profile')}
                  aria-label="Profile"
                  className="bg-white shadow-md rounded-full p-[8px] cursor-pointer"
                >
                  <User className="w-6 h-6 text-gray-700" />
                </button>
              </div>

              {/* Center - Page Title */}
              <div className="min-w-0 pointer-events-none">
                <div className="truncate bg-white px-[16px] py-1 rounded-full shadow text-sm font-medium text-gray-800">
                  {pageTitle}
                </div>
              </div>

              {/* Right - Add Friend + Settings */}
              <div className="pointer-events-auto justify-self-end flex space-x-[12px]">
                <button
                  onClick={() => setActiveOverlay('add-friend')}
                  aria-label={hasIncomingRequests ? 'Add Friends, new requests' : 'Add Friends'}
                  className="bg-white shadow-md rounded-full p-[8px] relative cursor-pointer"
                >
                  <UserPlus className="w-6 h-6 text-gray-700" />
                  {hasIncomingRequests && (
                    <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
                  )}
                </button>
                <button
                  onClick={() => setActiveOverlay('settings')}
                  aria-label="Settings"
                  className="bg-white shadow-md rounded-full p-[8px] cursor-pointer"
                >
                  <Settings className="w-6 h-6 text-gray-700" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Overlay Content */}
      {activeOverlay === 'profile' && (
        <div ref={panelRef} role="dialog" aria-label={overlayLabel} tabIndex={-1} className="fixed inset-0 z-40 bg-white overflow-auto outline-none">
          <ProfileComponent />
        </div>
      )}
      {activeOverlay === 'settings' && (
        <div ref={panelRef} role="dialog" aria-label={overlayLabel} tabIndex={-1} className="fixed inset-0 z-40 bg-white overflow-auto outline-none">
          <SettingsComponent />
        </div>
      )}
      {activeOverlay === 'add-friend' && (
        <div ref={panelRef} role="dialog" aria-label={overlayLabel} tabIndex={-1} className="fixed inset-0 z-40 bg-white overflow-auto outline-none">
          <AddFriendComponent />
        </div>
      )}
    </>
  );
}
