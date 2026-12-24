"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { apiFetch, ApiError } from "@/lib/api";
import { toJpeg, uploadPhoto } from "@/lib/photos";
import { CAPTION_MAX, clipCaption } from "@/lib/scan";
import { closePanels } from "@/lib/panels";
import { usePanel } from "@/lib/use-panel";
import { Button } from "./ui/button";

type Props = {
  onClose: () => void;
  /** Saves the selfie: rejects when that failed, and saves nothing once isCancelled() is true. */
  onUpload: (imageUrl: string, caption: string, isCancelled: () => boolean) => Promise<void>;
};

export default function SelfieCaptureModal({ onClose, onUpload }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);
  const [error, setError] = useState("");
  const [saveTried, setSaveTried] = useState(false); // the caption may be saved already, and it can't be changed after that
  const [taken, setTaken] = useState(false); // the meetup has another selfie, so trying again can't help
  const boxRef = useRef<HTMLDivElement | null>(null);
  const cancelled = useRef(false); // set by the X, Back and Escape: the photo must not be added any more
  const uploadedUrl = useRef<string | null>(null); // kept for a second try, so the photo isn't uploaded twice
  const lastAiCaption = useRef("");
  usePanel(true, () => { cancelled.current = true; onClose(); }, boxRef, undefined, true);

  useEffect(() => {
    let closed = false;
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
        });
        if (closed) stream.getTracks().forEach((track) => track.stop()); // closed while the camera was starting
        else if (videoRef.current) videoRef.current.srcObject = stream;
      } catch (err) {
        if (closed) return;
        alert("Unable to access front camera");
        closePanels();
      }
    };
    startCamera();

    const video = videoRef.current;
    return () => {
      closed = true;
      const stream = video?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Shrunk to at most 1280 px so uploads stay small and quick.
    setPreviewUrl(toJpeg(video, video.videoWidth, video.videoHeight, 1280));
    // There is no second photo in this box, so the camera isn't needed any more.
    (video.srcObject as MediaStream | null)?.getTracks().forEach((track) => track.stop());
  };

  const generateCaption = async () => {
    if (!previewUrl) return;
    if (caption.trim() && caption !== lastAiCaption.current && !confirm("Replace your caption with a new one?")) return;
    setIsGeneratingCaption(true);
    try {
      const data = await apiFetch<{ caption: string }>('/api/generate-caption', { imageUrl: previewUrl });
      lastAiCaption.current = clipCaption(data.caption);
      setCaption(lastAiCaption.current);
    } catch (err) {
      if (cancelled.current) return;
      alert(err instanceof Error ? err.message : "Error generating caption.");
      console.error("Caption generation error:", err);
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const upload = async () => {
    if (!previewUrl) return;
    setUploading(true);
    setError("");
    try {
      uploadedUrl.current ??= await uploadPhoto(previewUrl);
      if (cancelled.current) return;
      setSaveTried(true);
      await onUpload(uploadedUrl.current, caption.trim() ? caption : "No caption", () => cancelled.current);
      if (!cancelled.current) closePanels();
    } catch (err) {
      if (cancelled.current) return;
      setTaken(err instanceof ApiError && err.code === "has-selfie");
      const unclear = uploadedUrl.current ? "We can't tell if your selfie was saved." : "Your selfie wasn't saved.";
      setError(err instanceof ApiError ? err.message : `${unclear} Check your connection and try again.`);
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
    }
  };

  // On the body, so that it lies above the bars at the top and bottom (z-50) and not inside the result panel.
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black bg-opacity-50">
      <div ref={boxRef} role="dialog" aria-modal="true" aria-label="Take a Selfie" tabIndex={-1} className="bg-white rounded-lg p-4 max-w-sm w-full relative max-h-[100dvh] overflow-y-auto outline-none">
        <button
          onClick={() => closePanels()}
          aria-label="Close"
          className="absolute top-2 right-2 text-gray-500 hover:text-gray-700 cursor-pointer"
        >
          ✖
        </button>
        <h2 className="text-xl font-bold mb-2 text-center text-gray-900">Take a Selfie</h2>

        {!previewUrl ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full max-h-[50dvh] object-contain rounded"
            />
            <Button
              onClick={capturePhoto}
              className="mt-2 w-full"
            >
              Capture
            </Button>
          </>
        ) : (
          <>
            {/* A local preview (data URL): next/image would add nothing here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Preview"
              className="w-full max-h-[50dvh] object-contain rounded mb-2"
            />
            <div className="space-y-2">
              <textarea
                placeholder="Optional caption..."
                aria-label="Caption (optional)"
                className="w-full border border-gray-300 rounded p-2 resize-none text-black read-only:bg-gray-100"
                rows={2}
                maxLength={CAPTION_MAX}
                readOnly={isGeneratingCaption || uploading || saveTried}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
              <Button
                onClick={generateCaption}
                disabled={isGeneratingCaption || uploading || saveTried}
                variant="outline"
                className="w-full text-black"
              >
                {isGeneratingCaption ? "Generating..." : "✨ Generate Caption"}
              </Button>
              <p className="-mt-1 text-xs text-gray-600">Uses AI: this photo is sent to OpenAI.</p>
              {error && <p role="alert" className="text-sm text-center text-red-600">{error}</p>}
              {!taken && (
                <Button
                  onClick={upload}
                  disabled={uploading || isGeneratingCaption}
                  className="w-full"
                >
                  {uploading ? "Uploading..." : error ? "Try again" : "Add selfie"}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
