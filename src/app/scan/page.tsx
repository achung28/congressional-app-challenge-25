'use client';

import { useEffect, useRef, useState } from 'react';
import QrScanner from 'qr-scanner';
import QRCode from '@/components/qr-code';
import { motion, AnimatePresence } from 'framer-motion';

import PageProtected from '@/components/authentication';
import TopNavbar from "@/components/top-navbar";
import BottomNavbar from '@/components/bottom-navbar';
import SelfieCaptureModal from '@/components/SelfieCaptureModal';

import { auth, db } from '@/app/firebaseConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { apiFetch, ApiError } from '@/lib/api';
import Link from 'next/dist/client/link';
import { Button } from '@/components/ui/button';
import StreakAnimation from '@/components/streak-animation';
import Image from 'next/image';

type MeetUpResult = [boolean, string, number?, boolean?, string?, string?];

// Without a position, `denied` says why: true = location is off or not allowed, false = the phone didn't find it in time.
function getPosition(): Promise<{ pos: GeolocationPosition | null; denied: boolean }> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve({ pos: null, denied: true });
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ pos, denied: false }),
      (err) => resolve({ pos: null, denied: err.code === err.PERMISSION_DENIED }),
      { timeout: 10000, maximumAge: 30000 },
    );
  });
}

// The server checks the friend's signed QR code (who, when, where, used once), then works out streak and points.
async function processMeetUp(code: string): Promise<MeetUpResult> {
  const { pos, denied } = await getPosition();
  if (!pos) {
    return [false, denied
      ? "Location is needed to confirm a meetup. Please allow location and try again."
      : "We couldn't find your location in time. Please try again."];
  }
  try {
    const res = await apiFetch<{ streak: number; streakIncreased: boolean; connectionId: string; meetupId: string }>(
      '/api/meetups',
      {
        token: code,
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    );
    return [true, "Success", res.streak, res.streakIncreased, res.connectionId, res.meetupId];
  } catch (err) {
    return [false, err instanceof ApiError ? err.message : "Couldn't reach the server. Please try again."];
  }
}

function QrScannerComponent() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [scannedData, setScannedData] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [processMeetUpSuccess, setProcessMeetUpSuccess] = useState<MeetUpResult | null>(null);
  const scannerRef = useRef<QrScanner | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const hasScanned = useRef(false);
  const [showSelfieModal, setShowSelfieModal] = useState(false);
  const [showStreak, setShowStreak] = useState(false)
  const showResultPanel = processMeetUpSuccess !== null || scannedData !== '';

  useEffect(() => {
    let left = false;
    const startScanner = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (left) {
          // The page was closed while the camera was starting.
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        streamRef.current = stream;

        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;

          scannerRef.current = new QrScanner(
            videoRef.current,
            (result) => {
              if (!hasScanned.current) {
                hasScanned.current = true;
                setScannedData(result.data);
                processMeetUp(result.data).then(setProcessMeetUpSuccess);
                // Some phones can't open the selfie camera while this one is on.
                scannerRef.current?.stop();
                streamRef.current?.getTracks().forEach(track => track.stop());
              }
            },
            {
              highlightScanRegion: false,
              highlightCodeOutline: true,
            }
          );

          // Also fails when the page is left just before the picture shows: nothing to report then.
          scannerRef.current.start().catch((err) => { if (!left) console.error('Could not start the scanner', err); });
        }
      } catch (err) {
        console.error('Could not start the camera', err);
        setError("The camera couldn't start. Close other apps that use it and try again.");
      }
    };

    startScanner();

    return () => {
      left = true;
      scannerRef.current?.stop();
      scannerRef.current?.destroy();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="relative w-screen h-[calc(100vh-4rem)] bg-black">
      <video
        ref={videoRef}
        className={`absolute top-0 left-0 w-full h-full object-cover`}
        autoPlay
        muted
        playsInline
      />
      {/* At the top, so a friend can still scan your own code below it. */}
      {error && (
        <div className="absolute inset-x-0 top-16 z-21 flex justify-center text-center p-4">
          <div className="bg-red-600 bg-opacity-80 p-4 rounded text-white text-lg mt-4">
            ⚠️ Error: {error}
            <br />
            <Button onClick={() => { window.location.reload() }}>Try again</Button>
          </div>
        </div>
      )}
      {/* Result Panel */}
      <AnimatePresence>
        {showResultPanel && (
          <motion.div
            key="result-panel"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.4 }}
            className="absolute inset-0 bg-white bg-opacity-95 z-30 flex flex-col justify-center items-center text-center p-6"
          >
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-4">
              {!scannedData && (
                <h1 className="text-3xl font-bold mb-4">Scan a friend's QR Code</h1>
              )}

              {scannedData && !processMeetUpSuccess && (
                <div className="bg-green-600 bg-opacity-80 p-4 rounded text-white text-lg">
                  ✅ Scanned, checking...
                </div>
              )}

              {(processMeetUpSuccess && processMeetUpSuccess[0] == true) && (
                <div className="bg-blue-600 bg-opacity-80 p-4 rounded text-white text-lg mt-4">
                  🎉 Meetup confirmed!
                  <br />
                  {(!showStreak) ? (
                    <>
                      <p>Optional: </p>
                      <button
                        className="mt-2 bg-white text-black px-3 py-1 rounded cursor-pointer hover:bg-gray-100 transition"
                        onClick={() => setShowSelfieModal(true)}
                      >
                        Add a Selfie
                      </button>
                      <button className="mt-2 bg-white text-black px-3 py-1 rounded cursor-pointer hover:bg-gray-100 transition ml-2" onClick={() => setShowStreak(true)}>No</button>
                    </>
                  ) : (
                    <>
                      {(processMeetUpSuccess[2] === 1) ? (
                        <p>Log another meetup in a day or the set interval to start a streak</p>
                      ) : (
                        <>
                          Streak: <br />
                          {processMeetUpSuccess[3] ? (<StreakAnimation streak={((processMeetUpSuccess[2] ?? 0) - 1)}></StreakAnimation>) : (<p>{processMeetUpSuccess[2]} (Streak not increased)</p>)}
                          <Image src="https://media2.giphy.com/media/v1.Y2lkPTZjMDliOTUyM2JpaHBvdnJoaXZkMGJsMWZrb2N5a3p2eXptdHF5N252a2FjNnR6ZiZlcD12MV9zdGlja2Vyc19zZWFyY2gmY3Q9ZQ/J2awouDsf23R2vo2p5/source.gif" width={24} height={24} alt='GIF of flame' />
                          {(processMeetUpSuccess[2] === 2) && (<p>Log another meetup within the set interval to grow your streak</p>)}
                          {/* TODO: add sharing streaks (need to generate like an image of the streak like duolingo) */}
                        </>
                      )}
                      <Button onClick={() => window.location.reload()}>OK</Button>
                    </>
                  )}

                </div>
              )}

              {(processMeetUpSuccess && processMeetUpSuccess[0] === false) && (
                <div className="bg-yellow-600 bg-opacity-80 p-4 rounded text-white text-lg mt-4">
                  ❌ Meetup failed. Please try again. {processMeetUpSuccess[1]}
                  <br />
                  <Button onClick={() => { window.location.reload() }}>Try again</Button>
                </div>
              )}


              {showSelfieModal && (
                <SelfieCaptureModal
                  onClose={() => setShowSelfieModal(false)}
                  onUpload={(imgUrl, caption) => {
                    if (!processMeetUpSuccess || !processMeetUpSuccess[4] || !processMeetUpSuccess[5]) {
                      console.error("No connection ID or meetup ID available for selfie upload");
                      return;
                    }
                    const meetupDocRef = doc(
                      db,
                      "connections",
                      processMeetUpSuccess[4] as string,
                      "meetups",
                      processMeetUpSuccess[5] as string
                    );
                    setDoc(
                      meetupDocRef,
                      {
                        selfie_url: imgUrl,
                        caption,
                      },
                      { merge: true }
                    );

                    setShowStreak(true)
                  }}
                />
              )}

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function QrScanPage() {
  const [signedIn, setSignedIn] = useState(false);
  const [checkingCamera, setCheckingCamera] = useState(true);
  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [geoPermission, setGeoPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [expanded, setExpanded] = useState(false);
  const [qrSize, setQrSize] = useState<number | null>(null);
  const [qrText, setQrText] = useState<string>('');
  const [qrNotice, setQrNotice] = useState<string>('');
  const [permissionsChecked, setPermissionsChecked] = useState(false);
  const [firstPermissionCheck, setFirstPermissionCheck] = useState(true);
  const showPermissionPopup =
    permissionsChecked &&
    (cameraPermission !== 'granted' || (geoPermission !== 'granted' && geoPermission !== 'prompt'));
  // Some phones refuse a second camera, so the scanner waits until the check below has turned its camera off.
  const showScanner = !checkingCamera && cameraPermission === 'granted' && !showPermissionPopup;

  // Signed-out visitors go to Sign In (PageProtected), so don't ask them for the camera or their location.
  useEffect(() => onAuthStateChanged(auth, (user) => setSignedIn(!!user)), []);

  const checkPermissions = async () => {
    let cameraStatus: 'granted' | 'denied' | 'prompt' | 'unknown' = 'unknown';
    let geoStatus: 'granted' | 'denied' | 'prompt' | 'unknown' = 'unknown';

    // Camera
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.getTracks().forEach((track) => track.stop());
      cameraStatus = 'granted';
    } catch (err: any) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        cameraStatus = 'denied';
      } else if (err && err.name === 'NotReadableError') {
        cameraStatus = 'granted'; // allowed, but in use by another app: the scanner says so
      } else {
        cameraStatus = 'prompt';
      }
    }
    setCameraPermission(cameraStatus);
    setCheckingCamera(false);

    // Location
    if (navigator.geolocation) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => {
            geoStatus = 'granted';
            resolve();
          },
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              geoStatus = 'denied';
            } else {
              geoStatus = 'prompt';
            }
            resolve();
          },
          { timeout: 5000 }
        );
      });
    } else {
      geoStatus = 'unknown';
    }

    setGeoPermission(geoStatus);
    setPermissionsChecked(true);
  };

  // on first load
  useEffect(() => {
    if (!signedIn) return;
    // checkPermissions is async: it sets state only after the browser answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    checkPermissions();
    let cameraPerm: any, geoPerm: any;
    if (typeof navigator !== 'undefined' && navigator.permissions) {
      navigator.permissions.query({ name: 'camera' as PermissionName }).then((perm) => {
        cameraPerm = perm;
        perm.onchange = () => setCameraPermission(perm.state);
      });
      navigator.permissions.query({ name: 'geolocation' as PermissionName }).then((perm) => {
        geoPerm = perm;
        perm.onchange = () => setGeoPermission(perm.state);
      });
    }
    return () => {
      if (cameraPerm) cameraPerm.onchange = null;
      if (geoPerm) geoPerm.onchange = null;
    };
  }, [signedIn]);

  useEffect(() => {
    const updateSize = () => {
      setQrSize(Math.min(window.innerWidth * 0.75, window.innerHeight * 0.75));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Show a signed QR code that the server refreshes every 10 seconds (each code works for 30 seconds, once).
  // Without a new code, the last one goes away when it is 20 seconds old: the friend's phone may need the other 10.
  useEffect(() => {
    if (!signedIn || showPermissionPopup) return;
    let isMounted = true;
    let shownAskedAt = 0;
    let tooOld: ReturnType<typeof setTimeout>;
    const updateQrText = async () => {
      const { pos, denied } = await getPosition();
      if (!isMounted) return;
      // A meetup only counts when both phones share their location, so no location means no QR code.
      if (!pos) {
        if (denied) setQrText('');
        setQrNotice(denied ? 'Turn on location to show your QR code.' : 'Finding your location. Check that it is on.');
        return;
      }
      const askedAt = Date.now();
      try {
        const { token } = await apiFetch<{ token: string }>('/api/qr-token', {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        if (!isMounted || askedAt < shownAskedAt) return; // an older answer that came in late
        shownAskedAt = askedAt;
        setQrText(token);
        setQrNotice('');
        clearTimeout(tooOld);
        tooOld = setTimeout(() => setQrText(''), askedAt + 20000 - Date.now());
      } catch (err) {
        console.error('Could not refresh QR code', err);
        if (isMounted) setQrNotice(err instanceof ApiError ? err.message : "Couldn't reach the server. Trying again...");
      }
    };
    const first = setTimeout(updateQrText, 250);
    const interval = setInterval(updateQrText, 10000);
    return () => {
      isMounted = false;
      clearTimeout(first);
      clearTimeout(tooOld);
      clearInterval(interval);
      setQrText('');
      setQrNotice('');
    };
  }, [signedIn, showPermissionPopup]);

  return (
    <PageProtected>
      {(user) => {
        return (
          <>
            <TopNavbar />
            {showPermissionPopup && (
              <div className="fixed inset-0 z-49 flex flex-col items-center justify-center bg-black bg-opacity-90">
                <div className="bg-white rounded-lg shadow-lg p-8 max-w-sm w-full flex flex-col items-center">
                  <h2 className="text-xl font-bold mb-4 text-center">Permissions Required</h2>
                  <p className="mb-4 text-gray-700 text-center">
                    This app needs access to your <b>camera</b> to scan your friend's QR code, and your <b>location</b> to verify you are together for a meetup.
                  </p>
                  <ul className="mb-4 w-full">
                    <li className="flex items-center mb-2">
                      {cameraPermission === 'granted' ? (
                        <span className="text-green-600 mr-2">✅</span>
                      ) : (
                        <span className="text-red-600 mr-2">❌</span>
                      )}
                      <span>Camera Permission</span>
                    </li>
                    <li className="flex items-center">
                      {geoPermission === 'granted' || geoPermission === 'prompt' ? (
                        <span className="text-green-600 mr-2">✅</span>
                      ) : (
                        <span className="text-red-600 mr-2">❌</span>
                      )}
                      <span>Location Permission</span>
                    </li>
                  </ul>
                  {firstPermissionCheck ? (<p className='text-gray-700 text-center mb-4'>Please grant the required permissions in the following popups to continue.</p>) : (<Link href="https://www.computerhope.com/issues/ch002358.htm" target="_blank" className='text-blue-600 hover:underline mb-4'>How to enable permissions manually</Link>)}
                  <button
                    className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2 rounded transition cursor-pointer"
                    onClick={() => { setFirstPermissionCheck(false); setCheckingCamera(true); checkPermissions(); }}
                  >
                    {firstPermissionCheck ? 'Ok' : 'Check again'}
                  </button>
                </div>
              </div>
            )}
            <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden bg-black">
              {showScanner && <QrScannerComponent />}
              {expanded && qrSize !== null ? (
                <div
                  className="fixed inset-0 z-25 flex flex-col items-center justify-center bg-black bg-opacity-80 cursor-pointer"
                  onClick={() => setExpanded(false)}
                >
                  <span className="mb-2 text-white font-semibold">Your QR code</span>
                  <div className="shadow flex flex-col items-center">
                    {!qrText ? (
                      <p className="bg-white rounded p-4 text-center text-black max-w-xs">{qrNotice || 'Getting your code...'}</p>
                    ) : (
                      <QRCode
                        text={qrText}
                        width={qrSize}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className="absolute bottom-5 left-1/2 transform -translate-x-1/2 z-20 cursor-pointer flex flex-col items-center"
                  onClick={() => setExpanded(true)}
                >
                  <span className="mb-1 text-white font-semibold drop-shadow-md">Your QR code</span>
                  <div className="bg-white bg-opacity-80 p-2 rounded shadow">
                    {!qrText ? (
                      <p className="w-[100px] min-h-[100px] flex items-center justify-center text-xs text-center text-black">{qrNotice || 'Getting your code...'}</p>
                    ) : (
                      <QRCode text={qrText} width={100} />
                    )}
                  </div>
                </div>
              )}
            </div>
            <BottomNavbar />
          </>
        );
      }}
    </PageProtected>
  );
}
