import { db } from "@/app/firebaseConfig";
import { doc, collection, query, where, getDocs, updateDoc } from "firebase/firestore";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import { useGesture } from '@use-gesture/react';
import { animated, useSpring } from '@react-spring/web';
import MainContent from "./main-content";
import { Button } from "./ui/button";
import { apiFetch } from "@/lib/api";
import { MEET_INTERVAL_ON, OLD_PHOTOS_NOTE, PHOTOS_ON } from "@/lib/features";
import LoadProblem from "./load-problem";
import { loadMeetups, type Meetup } from "@/lib/friend-data";
import { closePanels } from "@/lib/panels";
import { usePanel } from "@/lib/use-panel";
import Badges from "./badges";
import type { ProfileStats } from "@/lib/profile-stats";

type SuggestionData = {
  summary: string;
  ideas: string[];
};

export default function FriendInfo({
  friendId,
  connectionId,
  streak,
  onClose,
  currentUserId,
  onFriendRemoved,
  friendUsername,
  friendProfilePicUrl,
}: {
  friendId: string,
  connectionId: string,
  streak: number | undefined,
  onClose: () => void,
  currentUserId: string,
  onFriendRemoved: () => void,
  friendUsername: string,
  friendProfilePicUrl: string,
}) {
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [{ y, scale }, api] = useSpring(() => ({ y: 0, scale: 1 }));
  const tapRef = useRef(0);
  const photoRef = useRef<HTMLDivElement>(null);
  usePanel(zoomedImage !== null, () => {
    // Back to the middle first: the next photo uses the same position.
    api.start({ y: 0, scale: 1, immediate: true });
    setZoomedImage(null);
  }, photoRef);

  // The newest 20 meetups load when the friend is opened, more with "Show more".
  const [meetups, setMeetups] = useState<Meetup[] | null>(null);
  const [nextPage, setNextPage] = useState<Awaited<ReturnType<typeof loadMeetups>>["next"]>(null);
  const [loadingMeetups, setLoadingMeetups] = useState(true);
  const [meetupsFailed, setMeetupsFailed] = useState(false);

  const fetchMeetups = async () => {
    setLoadingMeetups(true);
    setMeetupsFailed(false);
    try {
      const page = await loadMeetups(connectionId, nextPage);
      setMeetups((shown) => (nextPage && shown ? [...shown, ...page.meetups] : page.meetups));
      setNextPage(page.next);
    } catch (err) {
      console.error("Error loading meetups:", err);
      setMeetupsFailed(true);
    } finally {
      setLoadingMeetups(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMeetups();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionId]);

  // Bio, longest streak and badges. Without them the page still works, so a failure shows nothing.
  const [stats, setStats] = useState<ProfileStats | null>(null);
  useEffect(() => {
    let active = true;
    apiFetch<ProfileStats>("/api/profile/stats", { friendId })
      .then((data) => { if (active) setStats(data); })
      .catch((err) => console.error("Error loading a friend's stats:", err));
    return () => { active = false; };
  }, [friendId]);

  const [suggestionData, setSuggestionData] = useState<SuggestionData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const getMeetupIdeas = async () => {
    if (!meetups) return;
    setIsGenerating(true);
    setSuggestionData(null);
    try {
      const data = await apiFetch<SuggestionData>('/api/generate-ideas', {
        friendName: friendUsername,
        meetups: meetups.slice(0, 20).map((m) => ({ caption: m.caption, timestamp: m.timestamp })),
        tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (data.summary && data.ideas) {
        setSuggestionData(data);
      } else {
        throw new Error("Received invalid data from server.");
      }
    } catch (error) {
      console.error('Failed to fetch meetup ideas:', error);
      alert((error as Error).message);
    } finally {
      setIsGenerating(false);
    }
  };

  const bind = useGesture({
    onDrag: ({ event, down, movement: [, my], last }) => {
      event.preventDefault();

      if (my > 100 && last) {
        closePanels();
        return;
      }
      api.start({ y: down ? my : 0, scale: down ? 0.95 : 1 });
    }
  }, {
    drag: {
      from: () => [0, y.get()],
      filterTaps: true,
      threshold: 10,
      axis: 'y',
    }
  });

  const handleImageTap = () => {
    const now = Date.now();
    if (now - tapRef.current < 300) {
      closePanels();
    }
    tapRef.current = now;
  };

  const handleRemoveFriend = async () => {
    const maybePhotos = !!nextPage || meetups?.some((m) => m.selfie_url); // nextPage: older meetups that aren't loaded yet
    if (
      confirm(
        `Are you sure? Removing a friend is permanent and deletes the friendship and your meetups together.${maybePhotos ? " " + OLD_PHOTOS_NOTE : ""}`
      )
    ) {
      if (!currentUserId || !friendId) {
        alert("Something went wrong. Please close this and try again.");
        return;
      }

      try {
        // The server removes the friendship for both of you. It also says ok when your friend was faster.
        await apiFetch("/api/friends/remove", { friendId });

        onClose();
        onFriendRemoved();
      } catch (err) {
        alert("Failed to remove friend.");
        console.error("Error during friend removal:", err);
      }
    }
  };

  // --- New UpdateMeetIntervalButton logic starts here ---

  const [currentConnectionId, setCurrentConnectionId] = useState<string | null>(connectionId || null);
  const [meetInterval, setMeetInterval] = useState<number | "">("");
  const [loadingMeet, setLoadingMeet] = useState(false);
  const [message, setMessage] = useState("");

  const fetchConnection = async () => {
    setLoadingMeet(true);
    setMessage("");
    setCurrentConnectionId(null);
    setMeetInterval("");

    try {
      const connectionsRef = collection(db, "connections");
      const q = query(connectionsRef, where("users", "array-contains", currentUserId));
      const querySnapshot = await getDocs(q);

      let foundConnectionId: string | null = null;

      querySnapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const users: string[] = data.users || [];
        if (users.includes(friendId)) {
          foundConnectionId = docSnap.id;
          setMeetInterval(data.meetInterval ?? "");
        }
      });

      if (foundConnectionId) {
        setCurrentConnectionId(foundConnectionId);
      } else {
        setMessage("No connection found between these users.");
      }
    } catch (error) {
      console.error("Error fetching connection:", error);
      setMessage("Failed to fetch connection.");
    } finally {
      setLoadingMeet(false);
    }
  };

  const updateMeetInterval = async () => {
    if (!currentConnectionId) {
      setMessage("No connection to update.");
      return;
    }

    if (meetInterval === "" || !Number.isInteger(Number(meetInterval)) || Number(meetInterval) < 1 || Number(meetInterval) > 30) {
      setMessage("Please enter a whole number of days from 1 to 30.");
      return;
    }

    setLoadingMeet(true);
    setMessage("");

    try {
      const connectionDocRef = doc(db, "connections", currentConnectionId);
      await updateDoc(connectionDocRef, {
        meetInterval: Number(meetInterval),
      });
      setMessage("meetInterval updated successfully!");
    } catch (error) {
      console.error("Error updating meetInterval:", error);
      setMessage("Failed to update meetInterval.");
    } finally {
      setLoadingMeet(false);
    }
  };

  // --- New UpdateMeetIntervalButton UI ---

  return (
    <div className="fixed inset-0 z-50 max-w-screen overflow-y-auto">
      <MainContent>
        <button
          onClick={onClose}
          className="fixed top-4 right-4 z-10 text-gray-500 cursor-pointer bg-white bg-opacity-80 rounded-full w-10 h-10 flex items-center justify-center text-2xl shadow-lg hover:bg-opacity-100 transition"
          aria-label="Close"
        >
          ✕
        </button>

        {/* Profile Picture and Username */}
        <div className="flex flex-col items-center mb-4">
          {friendProfilePicUrl && (
            <Image
              src={friendProfilePicUrl}
              alt={`${friendUsername}'s profile picture`}
              width={96}
              height={96}
              className="rounded-full border-4"
              style={{ aspectRatio: "1 / 1", objectFit: "cover" }}
            />
          )}
          <h2 className="mt-3 text-2xl font-semibold text-gray-900 max-w-full text-center line-clamp-2 [overflow-wrap:anywhere]">{friendUsername}</h2>
        </div>

        {streak !== undefined && (
          <p className="text-center mb-4"><b>Streak:</b> {streak}</p>
        )}
        {stats && (
          <div className="mb-4 space-y-2 text-center">
            {stats.bio && <p className="text-gray-700 [overflow-wrap:anywhere]">{stats.bio}</p>}
            <p className="text-sm text-gray-600">
              Longest streak: {stats.longestStreak} · Friends in common: {stats.friendsInCommon}
            </p>
            <Badges badges={stats.badges} earnedOnly />
          </div>
        )}
        
        {/* AI Meetup Suggestions */}
        <div className="text-center my-4 p-4 border rounded-lg">
          <Button onClick={getMeetupIdeas} disabled={isGenerating || meetups === null} className="h-auto whitespace-normal">
            Suggest a Meetup Idea
          </Button>
          <p className="mt-2 text-xs text-gray-600">Uses AI: your friend&apos;s name and the dates{PHOTOS_ON || meetups?.some((m) => m.caption) ? " and captions" : ""} of your meetups are sent to OpenAI.</p>

          {isGenerating && <p className="mt-4 text-gray-600">Generating ideas...</p>}

          {suggestionData && (
            <div className="mt-4 text-left">
              <p className="text-gray-600 italic mb-3">{suggestionData.summary}</p>
              <h3 className="font-semibold mb-2">Here are a few ideas:</h3>
              <ul className="list-disc pl-5 space-y-2 text-gray-700">
                {suggestionData.ideas.map((idea, index) => (
                  <li key={index}>{idea}</li>
                ))}
              </ul>
            </div>
          )}
        </div>


        <h3 className="text-lg font-semibold mt-4">Meetups</h3>
        <ul className="space-y-4">
          {meetups === null ? (
            loadingMeetups && <li className="text-gray-600">Loading...</li>
          ) : meetups.length === 0 ? (
            <li className="text-gray-600 italic">No meetups yet.</li>
          ) : (
            meetups.map(meetup => (
              <li key={meetup.id} className="flex items-center bg-gray-50 rounded-lg p-3 shadow-sm">
                {meetup.selfie_url ? (
                <button
                  type="button"
                  aria-label={meetup.caption ? `Open selfie: ${meetup.caption}` : "Open selfie"}
                  onClick={() => setZoomedImage(meetup.selfie_url ?? null)}
                  className="shrink-0 mr-4 rounded-lg cursor-pointer"
                >
                  <Image
                    src={meetup.selfie_url}
                    alt=""
                    width={64}
                    height={64}
                    className="w-16 h-16 rounded-lg object-cover border border-gray-200"
                  />
                </button>
                ) : PHOTOS_ON && (
                <Image
                  src={"https://images.ctfassets.net/nnkxuzam4k38/49gp8M7icXzzcVLEld8xzL/6467d14e5d6769dedc8e8fd63f437e97/pure-white-background.jpg"}
                  alt=""
                  width={64}
                  height={64}
                  className="w-16 h-16 rounded-lg object-cover mr-4 border border-gray-200"
                />
                )}
                <div className="min-w-0">
                  {(PHOTOS_ON || meetup.caption) && (
                    <p className="font-medium text-gray-800 mb-1 [overflow-wrap:anywhere]">
                      {meetup.caption || <span className="italic text-gray-600">No selfie taken</span>}
                    </p>
                  )}
                  <p className="text-sm text-gray-500">
                    <span className="font-semibold">Date:</span>{" "}
                    {meetup.timestamp
                      ? new Date(meetup.timestamp).toLocaleString()
                      : <span className="italic text-gray-600">Unknown</span>}
                  </p>
                </div>
              </li>
            ))
          )}
        </ul>
        {meetupsFailed && (
          <div className="mt-4">
            <LoadProblem text="Couldn't load your meetups. Check your connection." onRetry={fetchMeetups} />
          </div>
        )}
        {nextPage && !meetupsFailed && (
          <Button variant="outline" onClick={fetchMeetups} disabled={loadingMeetups} className="mt-4 cursor-pointer">
            {loadingMeetups ? "Loading..." : "Show more"}
          </Button>
        )}

        {/* Update Meet Interval Section */}
        {MEET_INTERVAL_ON && (
          <div className="border p-4 rounded my-6 max-w-md mx-auto bg-gray-50 shadow">
            {currentConnectionId && (
              <>
                <p className="mt-3 break-words"><strong>Connection ID:</strong> {currentConnectionId}</p>
                <label className="block mt-2">
                  Meet Interval:{" "}
                  <input
                    type="number"
                    min={1}
                    value={meetInterval ?? 1}
                    onChange={(e) =>
                      setMeetInterval(e.target.value === "" ? "" : Number(e.target.value))
                    }
                    className="border rounded px-2 py-1 w-24"
                  />
                </label>

                <button
                  onClick={updateMeetInterval}
                  disabled={loadingMeet}
                  className="bg-green-700 text-white px-4 py-2 rounded mt-3 cursor-pointer"
                >
                  Update meetInterval
                </button>
              </>
            )}

            {message && (
              <p className={`mt-3 text-sm ${message.toLowerCase().includes("failed") ? "text-red-600" : "text-green-700"}`}>
                {message}
              </p>
            )}
          </div>
        )}

        <button
          onClick={handleRemoveFriend}
          className="mt-6 bg-red-700 hover:bg-red-800 text-white px-4 py-2 rounded shadow cursor-pointer"
        >
          Remove Friend
        </button>

        {zoomedImage && (
          <div
            ref={photoRef}
            role="dialog"
            aria-label="Selfie"
            tabIndex={-1}
            onClick={(e) => { if (e.target === e.currentTarget) closePanels(); }}
            className="fixed inset-0 bg-black bg-opacity-90 z-50 pb-16 flex items-center justify-center flex-col outline-none"
            style={{ touchAction: 'none' }}
          >
            <button
              type="button"
              onClick={() => closePanels()}
              className="absolute top-2 right-2 z-10 bg-white text-gray-500 rounded-full w-10 h-10 flex items-center justify-center text-2xl cursor-pointer"
              aria-label="Close"
            >
              ✕
            </button>
            <p className="text-white text-sm mb-2">Double-tap or swipe down to exit</p>
            <animated.img
              {...bind()}
              onClick={handleImageTap}
              src={zoomedImage}
              alt="Zoomed Meetup"
              draggable={false}
              style={{ y, scale }}
              className="max-w-full max-h-[calc(100dvh-8rem)] object-contain touch-zoom-pan"
            />
          </div>
        )}
      </MainContent>
    </div>
  );
}
