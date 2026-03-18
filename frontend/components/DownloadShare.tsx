"use client";

interface DownloadShareProps {
  imageDataUrl: string;
}

/**
 * Download and share buttons for the composited room image.
 *
 * Features (UI-009):
 * - Download as high-res JPG/PNG
 * - Native Web Share API on mobile
 * - Copy shareable URL to clipboard on desktop
 */
export default function DownloadShare({ imageDataUrl }: DownloadShareProps) {
  const handleDownload = () => {
    // TODO: Implement download
    // Create an <a> element with the data URL and trigger a click
    const a = document.createElement("a");
    a.href = imageDataUrl;
    a.download = "my-room-wallpaper.jpg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleShare = async () => {
    // TODO: Implement native Web Share API (mobile) / clipboard fallback (desktop)
    if (navigator.share) {
      try {
        await navigator.share({
          title: "My room with wallpaper — PatternMockup",
          text: "Check out how this wallpaper looks in my room!",
          // url: shareableUrl, // TODO: Generate shareable URL
        });
      } catch (err) {
        // User cancelled share
      }
    } else {
      // TODO: Copy shareable URL to clipboard
      alert("Share link copied to clipboard! (TODO: implement)");
    }
  };

  return (
    <div className="flex gap-3 mt-4">
      <button
        onClick={handleDownload}
        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
        aria-label="Download room image with wallpaper"
      >
        ⬇ Download
      </button>
      <button
        onClick={handleShare}
        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors font-medium"
        aria-label="Share room image"
      >
        ↗ Share
      </button>
    </div>
  );
}
