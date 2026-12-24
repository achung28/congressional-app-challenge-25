"use client";

import { useEffect, useState, type ComponentType } from "react";
import LoadProblem from "./load-problem";

/**
 * A panel whose file loads when it is first shown. Without a connection only the panel says so, with Try again;
 * with next/dynamic the whole page turned into "Something went wrong" until a reload.
 */
export function lazyPart<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  return function LazyPart(props: P) {
    const [Part, setPart] = useState<ComponentType<P> | null>(null);
    const [failed, setFailed] = useState(false);

    const start = () => {
      load().then((file) => setPart(() => file.default), () => setFailed(true));
    };
    useEffect(start, []);

    if (Part) return <Part {...props} />;
    if (!failed) return <p className="p-6 text-gray-500">Loading...</p>;
    return (
      <div className="fixed inset-0 z-50 bg-gray-100 px-4 pt-20">
        <LoadProblem
          text="No connection."
          onRetry={() => { setFailed(false); start(); }}
          onClose={"onClose" in props ? (props.onClose as () => void) : undefined}
        />
      </div>
    );
  };
}

/** Loads the files in the background once the page is ready. Returns the clean-up. */
export function loadSoon(...files: (() => Promise<unknown>)[]): () => void {
  const timer = setTimeout(() => files.forEach((load) => load().catch(() => {})), 1500); // a tap tries again
  return () => clearTimeout(timer);
}
