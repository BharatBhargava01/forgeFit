'use client';

import React from 'react';
import { AlertTriangle, Play, Pause, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui';

export default function ExitWorkoutModal({
  isOpen,
  onResume,
  onMinimize,
  onDiscard,
  workoutName,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/60"
        onClick={onResume}
      />

      <div className="relative w-full max-w-md rounded-lg p-5 bg-surface border border-border text-text-primary z-10 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-warning">
            <AlertTriangle className="w-4 h-4" strokeWidth={1.75} />
            <h3 className="text-sm font-semibold text-text-primary">Workout in progress</h3>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-subtle cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <p className="text-xs text-text-secondary leading-relaxed">
          Active session{workoutName ? ` (${workoutName})` : ''} is running. Choose how to proceed.
        </p>

        <div className="space-y-2">
          <Button variant="primary" size="lg" onClick={onResume} className="w-full">
            <Play className="w-4 h-4" strokeWidth={1.75} />
            Resume workout
          </Button>

          {onMinimize && (
            <Button variant="secondary" size="lg" onClick={onMinimize} className="w-full">
              <Pause className="w-4 h-4" strokeWidth={1.75} />
              Keep running in background
            </Button>
          )}

          <Button variant="danger" size="lg" onClick={onDiscard} className="w-full">
            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
            Discard workout
          </Button>
        </div>
      </div>
    </div>
  );
}
