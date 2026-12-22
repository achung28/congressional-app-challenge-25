"use client";
import { useEffect, useRef, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import { toJpeg, uploadPhoto } from "@/lib/photos";
import { Button } from "./ui/button";

type Props = {
  onClose: () => void;
  onUpload: (imageUrl: string, caption: string) => void;
};

export default function SelfieCaptureModal({ onClose, onUpload }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [caption, setCaption] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isGeneratingCaption, setIsGeneratingCaption] = useState(false);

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
        alert("Unable to access front camera");
        onClose();
      }
    };
    startCamera();

    const video = videoRef.current;
    return () => {
      closed = true;
      const stream = video?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    // Shrunk to at most 1280 px so uploads stay small and quick.
    setPreviewUrl(toJpeg(video, video.videoWidth, video.videoHeight, 1280));
  };

  const generateCaption = async () => {
    if (!previewUrl) return;
    setIsGeneratingCaption(true);
    try {
      const data = await apiFetch<{ caption: string }>('/api/generate-caption', { imageUrl: previewUrl });
      setCaption(data.caption);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Error generating caption.");
      console.error("Caption generation error:", err);
    } finally {
      setIsGeneratingCaption(false);
    }
  };

  const upload = async () => {
    if (!previewUrl) return;
    setUploading(true);
    try {
      const imageUrl = await uploadPhoto(previewUrl);
      onUpload(imageUrl, caption.trim() ? caption : "No caption");
      onClose();
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Error uploading image");
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-lg p-4 max-w-sm w-full relative">
        <button
          onClick={onClose}
          className="absolute top-2 right-2 text-gray-500 hover:text-gray-700 cursor-pointer"
        >
          ✖
        </button>
        <h2 className="text-xl font-bold mb-2 text-center">Take a Selfie</h2>

        {!previewUrl ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full rounded"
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
              className="w-full rounded mb-2"
            />
            <div className="space-y-2">
              <textarea
                placeholder="Optional caption..."
                className="w-full border border-gray-300 rounded p-2 resize-none text-black"
                rows={2}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
              />
              <Button
                onClick={generateCaption}
                disabled={isGeneratingCaption}
                variant="outline"
                className="w-full text-black"
              >
                {isGeneratingCaption ? "Generating..." : "✨ Generate Caption"}
              </Button>
              <Button
                onClick={upload}
                disabled={uploading || isGeneratingCaption}
                className="w-full"
              >
                {uploading ? "Uploading..." : "Confirm Meetup"}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
