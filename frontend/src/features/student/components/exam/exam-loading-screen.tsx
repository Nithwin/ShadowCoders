'use client';

import { Loader2 } from 'lucide-react';

/**
 * Full-page spinner shown while attempt data is being fetched and validated.
 *
 * @returns The loading screen.
 */
export default function ExamLoadingScreen() {
  return (
    <div className="min-h-screen bg-secondary flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="w-12 h-12 animate-spin text-foreground/50 mx-auto mb-4" />
        <p className="text-foreground/70">Loading exam...</p>
      </div>
    </div>
  );
}
