import React, { useEffect } from 'react';
import GeneratorTab from './GeneratorTab';
import RoutinesTab from './RoutinesTab';
import { Tabs } from '@/components/ui';

export default function PlannerTab({
  user,
  onSignInClick,
  onStartWorkout,
  showToast,
  prefilledWorkout,
  clearPrefillWorkout,
  clearPrefill,
  prefilledMuscles,
  clearPrefilledMuscles,
  prefilledRoutine,
  clearPrefillRoutine,
  clearPrefilledRoutine,
  setPrefilledWorkout,
  plannerTab,
  activePlannerTab,
  setPlannerTab,
}) {
  const currentTab = activePlannerTab || plannerTab || 'workout';
  const handleClearPrefillWorkout = clearPrefillWorkout || clearPrefill;
  const handleClearPrefillRoutine = clearPrefillRoutine || clearPrefilledRoutine;

  const handleSetPlannerTab = (tab) => {
    if (typeof setPlannerTab === 'function') {
      setPlannerTab(tab);
    }
  };

  useEffect(() => {
    if (prefilledRoutine) {
      handleSetPlannerTab('routine');
    } else if (prefilledWorkout || prefilledMuscles) {
      handleSetPlannerTab('workout');
    }
  }, [prefilledRoutine, prefilledWorkout, prefilledMuscles, setPlannerTab]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Planner</h1>
          <p className="text-xs text-text-muted">
            Generate a single workout or build a weekly routine.
          </p>
        </div>

        <Tabs
          value={currentTab}
          onChange={handleSetPlannerTab}
          items={[
            { value: 'workout', label: 'Workout generator' },
            { value: 'routine', label: 'Routine builder' },
          ]}
        />
      </div>

      {currentTab === 'workout' ? (
        <GeneratorTab
          onStartWorkout={onStartWorkout}
          showToast={showToast}
          user={user}
          onSignInClick={onSignInClick}
          prefilledWorkout={prefilledWorkout}
          clearPrefill={handleClearPrefillWorkout}
          prefilledMuscles={prefilledMuscles}
          clearPrefilledMuscles={clearPrefilledMuscles}
        />
      ) : (
        <RoutinesTab
          showToast={showToast}
          user={user}
          onSignInClick={onSignInClick}
          prefilledRoutine={prefilledRoutine}
          clearPrefill={handleClearPrefillRoutine}
          onStartWorkout={onStartWorkout}
          onSendToGenerator={(workout) => {
            if (setPrefilledWorkout) setPrefilledWorkout(workout);
            handleSetPlannerTab('workout');
            if (showToast) showToast('Day loaded into workout generator.', 'success');
          }}
        />
      )}
    </div>
  );
}
