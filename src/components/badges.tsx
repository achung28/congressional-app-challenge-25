import type { ProfileStats } from "@/lib/profile-stats";

const BADGES = [
  { key: "streak10", icon: "🔥", name: "10-day streak", how: "Reach a 10-day streak with a friend" },
  { key: "streak100", icon: "💯", name: "100-day streak", how: "Reach a 100-day streak with a friend" },
  { key: "top10", icon: "🏆", name: "Top 10%", how: "Have one of the longest streaks running right now" },
] as const;

/** Your badges. The ones you don't have yet are grey and say how to get them; `earnedOnly` leaves them out. */
export default function Badges({ badges, earnedOnly }: { badges: ProfileStats["badges"]; earnedOnly?: boolean }) {
  const shown = BADGES.filter((b) => !earnedOnly || badges[b.key]);
  if (!shown.length) return null;
  return (
    <ul aria-label="Badges" className={earnedOnly ? "flex flex-wrap justify-center gap-2" : "grid grid-cols-3 gap-2"}>
      {shown.map((b) => {
        const earned = badges[b.key];
        if (earnedOnly) {
          return <li key={b.key} className="rounded-full border border-yellow-300 bg-yellow-100 px-3 py-1 text-sm font-medium text-gray-800"><span aria-hidden="true">{b.icon}</span> {b.name}</li>;
        }
        return (
          <li key={b.key} className={`rounded-lg border p-3 text-center ${earned ? "border-yellow-300 bg-yellow-100" : "bg-white"}`}>
            <div aria-hidden="true" className={`text-3xl ${earned ? "" : "opacity-40 grayscale"}`}>{b.icon}</div>
            <div className="mt-1 text-sm font-semibold text-gray-800">{b.name}</div>
            <div className="mt-1 text-xs text-gray-600">{earned ? "Earned" : b.how}</div>
          </li>
        );
      })}
    </ul>
  );
}
