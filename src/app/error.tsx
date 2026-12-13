'use client';

import { Button } from '@/components/ui/button';

export default function Error() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-gray-600">Please try again.</p>
      <Button onClick={() => location.reload()}>Reload</Button>
    </main>
  );
}
