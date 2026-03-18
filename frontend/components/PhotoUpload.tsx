"use client";

import { useCallback, useRef, useState } from "react";

interface PhotoUploadProps {
  onUpload: (file: File) => void;
}

/**
 * Photo upload component with drag-and-drop and camera capture.
 *
 * Features (UI-001):
 * - Click to select file from device
 * - Drag-and-drop support
 * - Mobile camera capture (input accept='image/*' capture)
 * - Client-side resize to max 2048px before upload
 * - File type validation (JPG, PNG, HEIC)
 * - File size validation (max 30MB)
 */
export default function PhotoUpload({ onUpload }: PhotoUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // TODO: Implement drag-and-drop handlers
  // TODO: Implement file validation (type, size)
  // TODO: Implement client-side image resize to max 2048px
  // TODO: Strip EXIF data for privacy

  const handleFileSelect = useCallback(
    (file: File) => {
      // TODO: Validate and resize before calling onUpload
      onUpload(file);
    },
    [onUpload]
  );

  return (
    <div
      className={`
        w-full max-w-2xl p-12 border-2 border-dashed rounded-2xl
        text-center cursor-pointer transition-colors
        ${isDragOver ? "border-blue-500 bg-blue-50" : "border-gray-300 bg-white hover:border-gray-400"}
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
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/heic"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelect(file);
        }}
      />

      <div className="space-y-4">
        <div className="text-5xl text-gray-400">
          {/* TODO: Add upload icon */}
          &#128247;
        </div>
        <h2 className="text-xl font-semibold text-gray-700">
          Upload a room photo
        </h2>
        <p className="text-gray-500">
          Drag and drop, click to browse, or take a photo
        </p>
        <p className="text-sm text-gray-400">JPG, PNG, or HEIC up to 30MB</p>
      </div>
    </div>
  );
}
