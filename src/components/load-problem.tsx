import { Button } from "./ui/button";

/** "Couldn't load your friends. Check your connection." with a Try again button. */
export default function LoadProblem({ text, onRetry, onClose }: { text: string; onRetry: () => void; onClose?: () => void }) {
  return (
    <div role="alert" className="mb-4 text-gray-700">
      <p className="mb-2">{text}</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onRetry} className="cursor-pointer">Try again</Button>
        {onClose && <Button size="sm" variant="outline" onClick={onClose} className="cursor-pointer">Close</Button>}
      </div>
    </div>
  );
}
