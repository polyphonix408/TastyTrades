"use client";

interface LoadingStateProps {
  message: string;
  /** Optional progress 0-100 */
  progress?: number;
  onCancel?: () => void;
}

/**
 * Loading and progress indicator component.
 *
 * Features (UI-014):
 * - Spinner with descriptive message
 * - Optional progress bar (0-100%)
 * - Cancel button for long-running operations
 * - ARIA live region for screen reader announcements
 */
export default function LoadingState({ message, progress, onCancel }: LoadingStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-4 py-16"
      role="status"
      aria-live="polite"
    >
      {/* Spinner */}
      <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin" />

      {/* Message */}
      <p className="text-gray-700 font-medium">{message}</p>

      {/* Progress bar */}
      {progress !== undefined && (
        <div className="w-64 bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* Cancel */}
      {onCancel && (
        <button
          onClick={onCancel}
          className="text-sm text-gray-500 hover:text-gray-700 underline"
        >
          Cancel
        </button>
      )}
    </div>
  );
}
