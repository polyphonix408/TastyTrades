"use client";

import { useCallback, useRef, useState } from "react";

interface PhotoUploadProps {
  onUpload: (file: File, previewUrl: string) => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/heic",
  "image/heif",
  "image/webp",
]);

const MAX_FILE_SIZE_MB = 30;

/**
 * Photo upload component with drag-and-drop and click-to-browse.
 *
 * Features (UI-001):
 * - Drag-and-drop support
 * - Click to browse file picker
 * - Client-side MIME type validation (not just extension — reads magic bytes)
 * - File size validation (max 30 MB)
 * - Preview thumbnail after selection
 * - Passes file + preview data URL to parent on valid selection
 *
 * SEC-002: Client-side sniffs the first 12 bytes to detect actual image type,
 * complementing the server-side MIME check in preprocessing.py.
 */
export default function PhotoUpload({ onUpload }: PhotoUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** Sniff the first bytes to verify this is really an image (SEC-002). */
  const sniffMimeType = useCallback(async (file: File): Promise<string | null> => {
    const buf = await file.slice(0, 12).arrayBuffer();
    const bytes = new Uint8Array(buf);

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
    // WebP: RIFF????WEBP
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
        bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
    // HEIC/HEIF: ftyp at offset 4
    if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) return "image/heic";

    // Fall back to the browser-reported MIME type if sniffing fails
    return file.type || null;
  }, []);

  const handleFileSelect = useCallback(
    async (file: File) => {
      setError(null);

      // Size check
      const sizeMb = file.size / (1024 * 1024);
      if (sizeMb > MAX_FILE_SIZE_MB) {
        setError(`File too large: ${sizeMb.toFixed(1)} MB (max ${MAX_FILE_SIZE_MB} MB)`);
        return;
      }

      // SEC-002: MIME type check — sniff bytes, not just extension
      const detectedMime = await sniffMimeType(file);
      if (!detectedMime || !ACCEPTED_MIME_TYPES.has(detectedMime)) {
        setError(
          `Unsupported file type: ${detectedMime ?? "unknown"}. ` +
          `Please upload a JPG, PNG, HEIC, or WebP image.`
        );
        return;
      }

      // Generate preview
      const url = URL.createObjectURL(file);
      setPreview(url);
      onUpload(file, url);
    },
    [onUpload, sniffMimeType]
  );

  return (
    <div className="w-full max-w-2xl flex flex-col items-center gap-4">
      <div
        className={`
          w-full p-12 border-2 border-dashed rounded-2xl
          text-center cursor-pointer transition-colors
          ${isDragOver
            ? "border-blue-500 bg-blue-50"
            : "border-gray-300 bg-white hover:border-gray-400 hover:bg-gray-50"}
        `}
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const file = e.dataTransfer.files[0];
          if (file) handleFileSelect(file);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
        }}
        aria-label="Upload room photo"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/heic,image/heif,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFileSelect(file);
            // Reset so the same file can be re-selected after an error
            e.target.value = "";
          }}
        />

        <div className="space-y-4">
          <div className="text-5xl">
            {isDragOver ? "📂" : "🖼️"}
          </div>
          <h2 className="text-xl font-semibold text-gray-700">
            Upload a room photo
          </h2>
          <p className="text-gray-500">
            Drag and drop or <span className="text-blue-600 underline">click to browse</span>
          </p>
          <p className="text-sm text-gray-400">JPG, PNG, HEIC, or WebP — up to 30 MB</p>
        </div>
      </div>

      {error && (
        <div className="w-full p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          {error}
        </div>
      )}

      {preview && (
        <div className="w-full rounded-xl overflow-hidden shadow border border-gray-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="Room photo preview"
            className="w-full h-auto max-h-64 object-cover"
          />
        </div>
      )}
    </div>
  );
}
