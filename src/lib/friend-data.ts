// Reads friends, requests and meetups from the server only: the normal read gives an empty list
// instead of an error when the database can't be reached.
import {
  collection, getDocsFromServer, limit, orderBy, query, startAfter, QueryDocumentSnapshot,
} from "firebase/firestore";
import { db } from "@/app/firebaseConfig";
import { apiFetch } from "@/lib/api";
import { loadInGroups, withTimeout } from "@/lib/loading";

export type Profile = { id: string; displayName: string; avatar: string; email?: string; emailVerified?: boolean };
export type Meetup = { id: string; selfie_url?: string; caption?: string; timestamp: number };

/** All documents of a collection. Throws when the server can't be reached. */
export async function readList(path: string) {
  return (await withTimeout(getDocsFromServer(collection(db, path)))).docs;
}

/** Names and avatars come from the server, which only shares them for people linked to you. */
export function loadProfiles(ids: string[]) {
  return loadInGroups<Profile>(ids, async (group) =>
    (await withTimeout(apiFetch<{ profiles: Profile[] }>("/api/users/profiles", { ids: group }))).profiles,
  );
}

const PAGE = 20;

/** The newest meetups first, 20 at a time. `next` is where the following page starts, or null at the end. */
export async function loadMeetups(connectionId: string, after: QueryDocumentSnapshot | null) {
  const { docs } = await withTimeout(getDocsFromServer(query(
    collection(db, "connections", connectionId, "meetups"),
    orderBy("timestamp", "desc"),
    ...(after ? [startAfter(after)] : []),
    limit(PAGE + 1),
  )));
  const meetups = docs.slice(0, PAGE).map((d): Meetup => {
    const data = d.data();
    return {
      id: d.id,
      selfie_url: data.selfie_url,
      caption: data.caption,
      timestamp: data.timestamp ? data.timestamp.toMillis ? data.timestamp.toMillis() : data.timestamp : 0,
    };
  });
  return { meetups, next: docs.length > PAGE ? docs[PAGE - 1] : null };
}
