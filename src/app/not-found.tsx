import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata = { title: 'Page not found' };

// Shown for any address that doesn't exist, with a way back into the app.
export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <Link href="/" className="text-lg font-extrabold text-blue-600">UnReel</Link>
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-gray-600">That page doesn&apos;t exist. It may have moved, or the address has a typo.</p>
      <Button asChild>
        <Link href="/">Back to home</Link>
      </Button>
    </main>
  );
}
