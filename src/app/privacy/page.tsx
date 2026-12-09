import Link from "next/link";
import MainContent from "@/components/main-content";
import { privacySections, privacyUpdated } from "@/content/privacy";

export const metadata = { title: "Privacy | UnReel" };

export default function Privacy() {
  return (
    <MainContent>
      <article className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">Privacy</h1>
        <p className="text-sm text-gray-600 mb-8">Last updated {privacyUpdated}</p>
        {privacySections.map((section) => (
          <section key={section.heading} className="mb-8">
            <h2 className="text-xl font-semibold mb-3">{section.heading}</h2>
            <ul className="list-disc pl-5 space-y-2 text-gray-800">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex flex-wrap gap-4">
          <Link href="/" className="underline underline-offset-4">Home</Link>
          <Link href="/about" className="underline underline-offset-4">About the creators</Link>
        </div>
      </article>
    </MainContent>
  );
}
