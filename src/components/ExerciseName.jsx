'use client';

import React from 'react';
import { Video, Play } from 'lucide-react';
import { useExercisePreview } from '@/context/ExercisePreviewContext';

export default function ExerciseName({ name, exercise, className = '', showIcon = true, children }) {
  const { openExercisePreview } = useExercisePreview();

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openExercisePreview(exercise || name);
  };

  const displayName = name || (typeof exercise === 'string' ? exercise : exercise?.name) || 'Exercise';

  return (
    <span
      onClick={handleClick}
      title={`Click to preview form & video for ${displayName}`}
      className={`inline-flex items-center gap-1.5 cursor-pointer group hover:text-accent-cyan transition-colors ${className}`}
    >
      <span>{children || displayName}</span>
      {showIcon && (
        <span className="opacity-70 group-hover:opacity-100 group-hover:scale-110 text-accent-indigo group-hover:text-accent-cyan transition-all shrink-0">
          <Video className="w-3.5 h-3.5" />
        </span>
      )}
    </span>
  );
}
