'use client';

import { useEffect, useRef, useState } from 'react';
import QrScanner from 'qr-scanner';
import QRCode from '@/components/qr-code';
import { motion, AnimatePresence } from 'framer-motion';

import PageProtected from '@/components/authentication';
import TopNavbar from "@/components/top-navbar";
import BottomNavbar from '@/components/bottom-navbar';
import SelfieCaptureModal from '@/components/SelfieCaptureModal';

import { db } from '@/app/firebaseConfig';
import { doc, setDoc } from 'firebase/firestore';
import { apiFetch, ApiError } from '@/lib/api';
import Link from 'next/dist/client/link';
import { Button } from '@/components/ui/button';
import StreakAnimation from '@/components/streak-animation';
import Image from 'next/image';

type MeetUpResult = [boolean, string, number?, boolean?, string?, string?];

function getPosition(timeout = 10000): Promise<GeolocationPosition | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout });
  });
}

// The server checks the friend's signed QR code (who, when, where, used once), then works out streak and points.
async function processMeetUp(code: string): Promise<MeetUpResult> {
  const pos = await getPosition();
  if (!pos) return [false, "Location is needed to confirm a meetup. Please allow location and try again."];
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
  const showResultPanel = processMeetUpSuccess !== null;

  useEffect(() => {
    const startScanner = async () => {
      try {
        streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });

        if (videoRef.current && streamRef.current) {
          videoRef.current.srcObject = streamRef.current;

          scannerRef.current = new QrScanner(
            videoRef.current,
            (result) => {
              if (!hasScanned.current) {
                hasScanned.current = true;
                setScannedData(result.data);
                processMeetUp(result.data).then(setProcessMeetUpSuccess);
                // scannerRef.current?.stop();
                // streamRef.current?.getTracks().forEach(track => track.stop());
              }
            },
            {
              highlightScanRegion: false,
              highlightCodeOutline: true,
            }
          );

          scannerRef.current.start();
        }
      } catch (err: any) {
        setError("Camera access denied: " + err.message);
      }
    };

    startScanner();

    return () => {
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
                  ✅ Scanned: <strong>Loading</strong>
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

              {error && (
                <div className="bg-red-600 bg-opacity-80 p-4 rounded text-white text-lg mt-4">
                  ⚠️ Error: {error}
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
  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [geoPermission, setGeoPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [expanded, setExpanded] = useState(false);
  const [qrSize, setQrSize] = useState<number | null>(null);
  const [qrText, setQrText] = useState<string>('0');
  const [qrNotice, setQrNotice] = useState<string>('');
  const [permissionsChecked, setPermissionsChecked] = useState(false);
  const [firstPermissionCheck, setFirstPermissionCheck] = useState(true);
  const showPermissionPopup =
    permissionsChecked &&
    (cameraPermission !== 'granted' || (geoPermission !== 'granted' && geoPermission !== 'prompt'));

  const checkPermissions = async () => {
    let cameraStatus: 'granted' | 'denied' | 'prompt' | 'unknown' = 'unknown';
    let geoStatus: 'granted' | 'denied' | 'prompt' | 'unknown' = 'unknown';

    // Camera
    try {
      await navigator.mediaDevices.getUserMedia({ video: true });
      cameraStatus = 'granted';
    } catch (err: any) {
      if (err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')) {
        cameraStatus = 'denied';
      } else {
        cameraStatus = 'prompt';
      }
    }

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

    setCameraPermission(cameraStatus);
    setGeoPermission(geoStatus);
    setPermissionsChecked(true);
  };

  // on first load
  useEffect(() => {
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
  }, []);

  useEffect(() => {
    const updateSize = () => {
      setQrSize(Math.min(window.innerWidth * 0.75, window.innerHeight * 0.75));
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Show a signed QR code that the server refreshes every 10 seconds (each code works for 30 seconds, once).
  useEffect(() => {
    if (showPermissionPopup) return;
    let isMounted = true;
    const updateQrText = async () => {
      const pos = await getPosition(5000);
      // A meetup only counts when both phones share their location, so no location means no QR code.
      if (!pos) {
        if (isMounted) { setQrText(''); setQrNotice('Turn on location to show your QR code.'); }
        return;
      }
      try {
        const { token } = await apiFetch<{ token: string }>('/api/qr-token', {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
        if (isMounted) { setQrText(token); setQrNotice(''); }
      } catch (err) {
        console.error('Could not refresh QR code', err);
      }
    };
    const first = setTimeout(updateQrText, 250);
    const interval = setInterval(updateQrText, 10000);
    return () => {
      isMounted = false;
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [showPermissionPopup]);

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
                    onClick={() => { setFirstPermissionCheck(false); checkPermissions(); }}
                  >
                    {firstPermissionCheck ? 'Ok' : 'Check again'}
                  </button>
                </div>
              </div>
            )}
            <div className="relative w-full h-[calc(100vh-4rem)] overflow-hidden">
              {!showPermissionPopup && <QrScannerComponent />}
              {expanded && qrSize !== null ? (
                <div
                  className="fixed inset-0 z-25 flex flex-col items-center justify-center bg-black bg-opacity-80 cursor-pointer"
                  onClick={() => setExpanded(false)}
                >
                  <span className="mb-2 text-white font-semibold">Your QR code</span>
                  <div className="shadow flex flex-col items-center">
                    {qrNotice ? (
                      <p className="bg-white rounded p-4 text-center text-black max-w-xs">{qrNotice}</p>
                    ) : (
                      <QRCode
                        text={qrText || '0'}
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
                    {qrNotice ? (
                      <p className="w-[100px] text-xs text-center text-black">{qrNotice}</p>
                    ) : (
                      <QRCode text={qrText || '0'} width={100} />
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
