'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { getExerciseByName } from '@/lib/data';
import ExercisePreviewModal from '@/components/ExercisePreviewModal';

const ExercisePreviewContext = createContext({
  openExercisePreview: () => {},
  closeExercisePreview: () => {},
  selectedExercise: null,
  isOpen: false,
});

export function ExercisePreviewProvider({ children }) {
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const openExercisePreview = useCallback((exerciseNameOrObject) => {
    if (!exerciseNameOrObject) return;
    const resolved = getExerciseByName(exerciseNameOrObject);
    if (resolved) {
      setSelectedExercise(resolved);
      setIsOpen(true);
    }
  }, []);

  const closeExercisePreview = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <ExercisePreviewContext.Provider
      value={{
        openExercisePreview,
        closeExercisePreview,
        selectedExercise,
        isOpen,
      }}
    >
      {children}
      <ExercisePreviewModal
        exercise={selectedExercise}
        isOpen={isOpen}
        onClose={closeExercisePreview}
      />
    </ExercisePreviewContext.Provider>
  );
}

export function useExercisePreview() {
  const context = useContext(ExercisePreviewContext);
  if (!context) {
    throw new Error('useExercisePreview must be used within an ExercisePreviewProvider');
  }
  return context;
}
