import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Timer, Check, Plus, Trash2, X, Play, Pause, Search, GripVertical } from 'lucide-react';
import { saveWorkoutLog, getCustomExercises, saveCustomExercise, getWorkoutLogs } from '@/lib/storage';
import { EXERCISES } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';
import { Button } from '@/components/ui';

export default function TrackerTab({
  workout,
  activeWorkout,
  onCancelWorkout,
  onCancel,
  onFinishWorkout,
  onFinish,
  showToast
}) {
  const currentWorkout = workout || activeWorkout;
  const handleFinishCb = onFinishWorkout || onFinish;
  const handleCancelCb = onCancelWorkout || onCancel;

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  
  // Exercises state: map exercises to sets structures
  const [loggedExercises, setLoggedExercises] = useState([]);
  
  // Custom exercise mid-workout state
  const [isAddExModalOpen, setIsAddExModalOpen] = useState(false);
  const [allExerciseSuggestions, setAllExerciseSuggestions] = useState([]);
  const [exSearchQuery, setExSearchQuery] = useState('');
  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscles, setCustomMuscles] = useState([]);
  const [customEquipment, setCustomEquipment] = useState('Dumbbell');
  const [customRest, setCustomRest] = useState(60);
  
  // Rest Timer State
  const [restOpen, setRestOpen] = useState(false);
  const [restSeconds, setRestSeconds] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  
  // Timer references
  const mainTimerRef = useRef(null);
  const restTimerRef = useRef(null);

  // Pause & Initialization State
  const [isPaused, setIsPaused] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [previousMap, setPreviousMap] = useState({});

  // Load previous workout logs to display "last time" values inline
  useEffect(() => {
    let cancelled = false;
    getWorkoutLogs()
      .then((logs) => {
        if (cancelled || !Array.isArray(logs)) return;
        const map = {};
        for (const log of logs) {
          for (const ex of log.exercises || []) {
            const key = (ex.name || '').toLowerCase();
            if (key && !map[key] && Array.isArray(ex.sets) && ex.sets.length > 0) {
              map[key] = ex.sets;
            }
          }
        }
        setPreviousMap(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Load all exercise options for addition
  useEffect(() => {
    async function loadSuggestions() {
      try {
        const custom = await getCustomExercises();
        setAllExerciseSuggestions([...(custom || []), ...EXERCISES]);
      } catch (err) {
        setAllExerciseSuggestions(EXERCISES);
      }
    }
    if (isAddExModalOpen) {
      loadSuggestions();
    }
  }, [isAddExModalOpen]);

  // Initialize tracker exercises or restore from saved session
  useEffect(() => {
    const saved = localStorage.getItem('wg_active_session');
    if (saved) {
      try {
        const session = JSON.parse(saved);
        if (session.workout && session.loggedExercises) {
          setLoggedExercises(session.loggedExercises);
          setElapsedSeconds(session.elapsedSeconds || 0);
          setIsPaused(session.isPaused || false);
          setIsInitialized(true);
          return;
        }
      } catch (e) {
        console.error('Error restoring saved session:', e);
      }
    }

    if (currentWorkout && currentWorkout.exercises) {
      const formatted = currentWorkout.exercises.map((ex, idx) => {
        // Create initial sets
        const setsArray = [];
        const count = ex.sets || 3;
        for (let s = 0; s < count; s++) {
          setsArray.push({
            id: s + 1,
            weight: 0,
            reps: ex.reps || 10,
            completed: false
          });
        }
        return {
          id: ex.id ? `${ex.id}-${idx}` : `ex-${idx}`,
          name: ex.name,
          muscles: ex.muscles,
          equipment: ex.equipment,
          type: ex.type,
          rest: ex.rest || 60,
          sets: setsArray
        };
      });
      setLoggedExercises(formatted);
      setElapsedSeconds(0);
      setIsPaused(false);
    }
    setIsInitialized(true);
  }, [currentWorkout]);

  // Main session timer effect
  useEffect(() => {
    if (isPaused) {
      if (mainTimerRef.current) {
        clearInterval(mainTimerRef.current);
      }
      return;
    }

    mainTimerRef.current = setInterval(() => {
      setElapsedSeconds(prev => prev + 1);
    }, 1000);

    return () => {
      if (mainTimerRef.current) {
        clearInterval(mainTimerRef.current);
      }
    };
  }, [isPaused]);

  // Auto-save session state to localStorage
  useEffect(() => {
    if (!isInitialized) return;
    
    if (currentWorkout && loggedExercises.length > 0) {
      const sessionData = {
        workout: currentWorkout,
        elapsedSeconds,
        loggedExercises,
        isPaused,
        lastUpdated: Date.now()
      };
      localStorage.setItem('wg_active_session', JSON.stringify(sessionData));
    }
  }, [currentWorkout, elapsedSeconds, loggedExercises, isPaused, isInitialized]);

  // Rest countdown timer effect
  useEffect(() => {
    if (restOpen && restSeconds > 0) {
      restTimerRef.current = setInterval(() => {
        setRestSeconds(prev => prev - 1);
      }, 1000);
    } else if (restSeconds === 0) {
      setRestOpen(false);
      clearInterval(restTimerRef.current);
    }

    return () => clearInterval(restTimerRef.current);
  }, [restOpen, restSeconds]);

  // Format Elapsed Time (MM:SS)
  const formatTime = (totalSecs) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Add Set
  const handleAddSet = (exId) => {
    setLoggedExercises(prev => prev.map(ex => {
      if (ex.id === exId) {
        const nextSetId = ex.sets.length > 0 ? Math.max(...ex.sets.map(s => s.id)) + 1 : 1;
        // Copy weight and reps from the last set for helper prefill
        const lastSet = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: nextSetId,
              weight: lastSet ? lastSet.weight : 0,
              reps: lastSet ? lastSet.reps : 10,
              completed: false
            }
          ]
        };
      }
      return ex;
    }));
  };

  // Remove Set
  const handleRemoveSet = (exId, setId) => {
    setLoggedExercises(prev => prev.map(ex => {
      if (ex.id === exId) {
        return {
          ...ex,
          sets: ex.sets.filter(s => s.id !== setId)
        };
      }
      return ex;
    }));
  };

  // Remove Exercise
  const handleRemoveExercise = (exId) => {
    if (confirm('Are you sure you want to remove this exercise and all its sets from this tracking session?')) {
      setLoggedExercises(prev => prev.filter(ex => ex.id !== exId));
    }
  };

  const [draggedIndex, setDraggedIndex] = useState(null);

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    setLoggedExercises(prev => {
      const updated = [...prev];
      const item = updated[draggedIndex];
      updated.splice(draggedIndex, 1);
      updated.splice(index, 0, item);
      return updated;
    });
    setDraggedIndex(index);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // Update Set Weight / Reps
  const handleUpdateSetField = (exId, setId, field, value) => {
    setLoggedExercises(prev => prev.map(ex => {
      if (ex.id === exId) {
        return {
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, [field]: value } : s)
        };
      }
      return ex;
    }));
  };

  // Toggle Set Complete (trigging rest timer on check)
  const handleToggleSetComplete = (exId, setId, currentStatus, restDuration) => {
    const nextStatus = !currentStatus;
    
    setLoggedExercises(prev => prev.map(ex => {
      if (ex.id === exId) {
        return {
          ...ex,
          sets: ex.sets.map(s => s.id === setId ? { ...s, completed: nextStatus } : s)
        };
      }
      return ex;
    }));

    if (nextStatus) {
      // Trigger rest timer
      setRestSeconds(restDuration);
      setRestTotal(restDuration);
      setRestOpen(true);
    }
  };

  // Add existing exercise to tracker
  const handleAddExistingExercise = (ex) => {
    const newEx = {
      id: `ex-added-${Date.now()}-${Math.random()}`,
      name: ex.name,
      muscles: ex.muscles || ['Full Body'],
      equipment: ex.equipment || 'Dumbbell',
      type: ex.type || 'Strength',
      rest: ex.rest || 60,
      sets: [{ id: 1, weight: 0, reps: 10, completed: false }]
    };
    setLoggedExercises(prev => [...prev, newEx]);
    setIsAddExModalOpen(false);
    setExSearchQuery('');
    showToast(`Added "${ex.name}" to session`, 'success');
  };

  // Create custom exercise and add to tracker
  const handleCreateAndAddExercise = async () => {
    if (!customName.trim()) {
      showToast('Please enter an exercise name', 'error');
      return;
    }
    if (customMuscles.length === 0) {
      showToast('Please select at least one target muscle', 'error');
      return;
    }

    const newExPayload = {
      name: customName.trim(),
      muscles: customMuscles,
      equipment: customEquipment,
      difficulty: 2,
      type: 'compound',
      description: 'Added during workout tracking'
    };

    try {
      const savedEx = await saveCustomExercise(newExPayload);
      
      const newExTracker = {
        id: `ex-added-${Date.now()}-${Math.random()}`,
        name: savedEx.name,
        muscles: savedEx.muscles,
        equipment: savedEx.equipment,
        type: 'compound',
        rest: parseInt(customRest) || 60,
        sets: [{ id: 1, weight: 0, reps: 10, completed: false }]
      };
      
      setLoggedExercises(prev => [...prev, newExTracker]);
      setIsAddExModalOpen(false);
      
      // Reset form
      setCustomName('');
      setCustomMuscles([]);
      setCustomEquipment('Dumbbell');
      setCustomRest(60);
      setIsCreatingCustom(false);
      setExSearchQuery('');
      
      showToast(`Created & Added "${savedEx.name}"!`, 'success');
    } catch (err) {
      showToast('Failed to create custom exercise', 'error');
    }
  };

  // Rest Timer Controls
  const handleAddRestTime = (seconds) => {
    setRestSeconds(prev => prev + seconds);
    setRestTotal(prev => prev + seconds);
  };

  const handleSkipRest = () => {
    setRestOpen(false);
    setRestSeconds(0);
  };

  // Submit Workout Log
  const handleFinish = async () => {
    // Audit check: did they log anything?
    let completedSetsCount = 0;
    loggedExercises.forEach(ex => {
      ex.sets.forEach(s => {
        if (s.completed) completedSetsCount++;
      });
    });

    if (completedSetsCount === 0) {
      if (!confirm('You haven\'t completed any sets! Save workout session anyway?')) {
        return;
      }
    }

    const payload = {
      name: currentWorkout?.name || 'Custom Workout Session',
      durationSeconds: elapsedSeconds,
      date: new Date().toISOString(),
      exercises: loggedExercises.map(ex => ({
        name: ex.name,
        muscles: ex.muscles,
        equipment: ex.equipment,
        type: ex.type,
        sets: ex.sets.map(s => ({
          weight: parseFloat(s.weight) || 0,
          reps: parseInt(s.reps) || 0,
          completed: s.completed
        }))
      }))
    };

    try {
      await saveWorkoutLog(payload);
      showToast('Workout session completed and logged! 🔥', 'success');
      
      // Cleanup timers
      clearInterval(mainTimerRef.current);
      clearInterval(restTimerRef.current);
      
      // Clear saved session from localStorage
      localStorage.removeItem('wg_active_session');
      
      if (handleFinishCb) handleFinishCb();
    } catch (err) {
      showToast('Failed to log workout session', 'error');
    }
  };

  const handleCancel = () => {
    if (confirm('Are you sure you want to cancel tracking? Your current progress will be lost.')) {
      clearInterval(mainTimerRef.current);
      clearInterval(restTimerRef.current);
      // Clear saved session from localStorage
      localStorage.removeItem('wg_active_session');
      if (handleCancelCb) handleCancelCb();
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-4 pb-24">
      {/* Slim Persistent Header */}
      <div className="sticky top-0 z-30 -mx-3 sm:-mx-4 px-3 sm:px-4 py-2.5 bg-background border-b border-border mb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-text-primary truncate">
              {currentWorkout?.name || 'Active workout'}
            </h1>
            <div className="flex items-center gap-2 text-xs text-text-muted tabular-nums">
              <button
                type="button"
                onClick={() => setIsPaused(!isPaused)}
                className="inline-flex items-center gap-1 hover:text-text-primary cursor-pointer"
                title={isPaused ? 'Resume timer' : 'Pause timer'}
              >
                {isPaused ? <Play className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} /> : <Pause className="w-3.5 h-3.5" strokeWidth={1.75} />}
                <span className={isPaused ? 'text-text-muted' : 'text-text-primary font-medium'}>
                  {formatTime(elapsedSeconds)}
                </span>
              </button>
              <span>·</span>
              <span>{loggedExercises.length} exercises</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Inline Rest Timer */}
            {restOpen && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-subtle border border-border text-xs tabular-nums">
                <Timer className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} />
                <span className="font-medium text-text-primary">{restSeconds}s</span>
                <button
                  type="button"
                  onClick={() => handleAddRestTime(30)}
                  className="px-1.5 py-0.5 rounded bg-surface border border-border text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  +30s
                </button>
                <button
                  type="button"
                  onClick={handleSkipRest}
                  className="px-1.5 py-0.5 rounded text-text-muted hover:text-text-primary cursor-pointer"
                >
                  Skip
                </button>
              </div>
            )}

            <Button variant="ghost" size="sm" onClick={handleCancel}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleFinish}>
              Finish
            </Button>
          </div>
        </div>
      </div>

      {/* Dense Exercise Set Tables */}
      <div className="space-y-4">
        {loggedExercises.map((ex, exIdx) => {
          const prevSets = previousMap[(ex.name || '').toLowerCase()] || [];
          return (
            <section
              key={ex.id || exIdx}
              onDragOver={(e) => handleDragOver(e, exIdx)}
              className={`border border-border rounded-lg bg-surface overflow-hidden transition-opacity duration-150 ${
                draggedIndex === exIdx ? 'opacity-50 border-dashed border-accent' : ''
              }`}
            >
              {/* Exercise Header */}
              <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-surface-subtle border-b border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    draggable
                    onDragStart={(e) => handleDragStart(e, exIdx)}
                    onDragEnd={handleDragEnd}
                    className="cursor-grab active:cursor-grabbing text-text-muted hover:text-text-primary p-1 shrink-0"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" strokeWidth={1.75} />
                  </div>
                  <div className="min-w-0">
                    <ExerciseName exercise={ex} className="text-sm font-semibold text-text-primary truncate" />
                    <p className="text-xs text-text-muted truncate">
                      {(ex.muscles || []).join(', ')} · {ex.equipment} · {ex.rest}s rest
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => handleAddSet(ex.id)}>
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Add set
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleRemoveExercise(ex.id)}
                    className="p-2 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle transition-colors duration-150 cursor-pointer"
                    title="Remove exercise"
                  >
                    <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {/* Set Table */}
              {ex.sets.length > 0 ? (
                <div className="w-full overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-text-muted">
                        <th className="py-2 px-2.5 text-center w-10">Set</th>
                        <th className="py-2 px-2 text-left">Previous</th>
                        <th className="py-2 px-2 text-center w-24">kg</th>
                        <th className="py-2 px-2 text-center w-20">Reps</th>
                        <th className="py-2 px-2.5 text-right w-24">Done</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {ex.sets.map((set, sIdx) => {
                        const prev = prevSets[sIdx];
                        return (
                          <tr
                            key={set.id}
                            className={`transition-colors duration-150 ${
                              set.completed ? 'bg-success-subtle' : ''
                            }`}
                          >
                            <td className="py-1.5 px-2.5 text-center text-xs font-medium text-text-secondary tabular-nums">
                              {sIdx + 1}
                            </td>
                            <td className="py-1.5 px-2 text-xs text-text-muted tabular-nums whitespace-nowrap">
                              {prev ? `${prev.weight || 0} × ${prev.reps || 0}` : '—'}
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="0.5"
                                disabled={set.completed}
                                value={set.weight || ''}
                                onChange={(e) =>
                                  handleUpdateSetField(ex.id, set.id, 'weight', parseFloat(e.target.value) || 0)
                                }
                                placeholder={prev ? String(prev.weight || 0) : '0'}
                                className="w-full min-h-[44px] text-center px-2 py-1 rounded-md bg-background border border-border text-sm font-medium text-text-primary tabular-nums focus:outline-none focus:border-accent disabled:opacity-60"
                              />
                            </td>
                            <td className="py-1.5 px-1.5">
                              <input
                                type="number"
                                inputMode="numeric"
                                min="0"
                                disabled={set.completed}
                                value={set.reps || ''}
                                onChange={(e) =>
                                  handleUpdateSetField(ex.id, set.id, 'reps', parseInt(e.target.value) || 0)
                                }
                                placeholder={prev ? String(prev.reps || 10) : '10'}
                                className="w-full min-h-[44px] text-center px-2 py-1 rounded-md bg-background border border-border text-sm font-medium text-text-primary tabular-nums focus:outline-none focus:border-accent disabled:opacity-60"
                              />
                            </td>
                            <td className="py-1.5 px-2.5">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveSet(ex.id, set.id)}
                                  disabled={set.completed}
                                  className="min-h-[44px] min-w-[36px] flex items-center justify-center rounded-md text-text-muted hover:text-danger disabled:opacity-30 cursor-pointer"
                                  title="Delete set"
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSetComplete(ex.id, set.id, set.completed, ex.rest)}
                                  aria-label={set.completed ? 'Mark set incomplete' : 'Complete set'}
                                  className={`min-h-[44px] min-w-[44px] rounded-md border flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                                    set.completed
                                      ? 'bg-success border-success text-white'
                                      : 'bg-background border-border hover:border-border-strong text-text-muted hover:text-text-primary'
                                  }`}
                                >
                                  <Check className="w-4 h-4" strokeWidth={2} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-text-muted">
                  No sets in this exercise. Use &ldquo;Add set&rdquo; above.
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Add Exercise Trigger */}
      <div className="mt-4">
        <Button
          variant="secondary"
          size="lg"
          onClick={() => setIsAddExModalOpen(true)}
          className="w-full"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          Add exercise
        </Button>
      </div>

      {mounted && isAddExModalOpen && createPortal(
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 animate-fade-in text-white text-left animate-fade-in">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/75  cursor-pointer"
            onClick={() => {
              setIsAddExModalOpen(false);
              setIsCreatingCustom(false);
            }}
          />
          
          {/* Card */}
          <div className="relative w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-lg border border-border bg-background p-6 animate-scale-up z-10 scrollbar-none space-y-6">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="font-heading font-black text-lg text-white">Add Exercise</h3>
                <p className="text-text-secondary text-xs mt-0.5">Customize your active training session.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsAddExModalOpen(false);
                  setIsCreatingCustom(false);
                }}
                className="p-1.5 rounded-xl hover:bg-white/5 text-text-muted hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Toggle tabs for Search vs Create Custom */}
            <div className="flex bg-white/5 border border-border rounded-xl p-1">
              <button
                type="button"
                onClick={() => setIsCreatingCustom(false)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  !isCreatingCustom
                    ? 'bg-accent text-white shadow'
                    : 'text-text-secondary hover:text-white'
                }`}
              >
                Search Exercises
              </button>
              <button
                type="button"
                onClick={() => setIsCreatingCustom(true)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  isCreatingCustom
                    ? 'bg-accent text-white shadow'
                    : 'text-text-secondary hover:text-white'
                }`}
              >
                Create Custom
              </button>
            </div>

            {!isCreatingCustom ? (
              /* Search Existing tab */
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 bg-white/5 border border-border rounded-xl px-3.5 py-2.5">
                  <Search className="w-4 h-4 text-text-muted shrink-0" />
                  <input
                    type="text"
                    value={exSearchQuery}
                    onChange={(e) => setExSearchQuery(e.target.value)}
                    placeholder="Search e.g. Bench Press, Squat..."
                    className="w-full bg-transparent border-none text-sm text-white focus:outline-none placeholder-text-muted"
                  />
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-white/5 border border-border rounded-lg bg-black/20 scrollbar-none">
                  {allExerciseSuggestions
                    .filter(ex => ex.name.toLowerCase().includes(exSearchQuery.toLowerCase()))
                    .slice(0, 30)
                    .map(ex => (
                      <button
                        key={ex.id || ex.name}
                        type="button"
                        onClick={() => handleAddExistingExercise(ex)}
                        className="w-full px-4 py-3 hover:bg-surface hover:bg-opacity-50 text-left transition-colors cursor-pointer flex items-center justify-between gap-4 border-none bg-transparent"
                      >
                        <div>
                          <span className="font-bold text-sm text-white block">{ex.name}</span>
                          <span className="text-[10px] text-text-muted capitalize">{ex.equipment}</span>
                        </div>
                        <span className="text-[9px] text-text-secondary bg-white/5 px-2 py-0.5 rounded border border-border uppercase font-bold shrink-0">
                          {ex.muscles?.slice(0, 2).join(', ')}
                        </span>
                      </button>
                    ))}
                  {allExerciseSuggestions.filter(ex => ex.name.toLowerCase().includes(exSearchQuery.toLowerCase())).length === 0 && (
                    <div className="px-4 py-8 text-center text-xs text-text-muted italic">
                      No matching exercises found. Click "Create Custom" to add one!
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Create Custom form */
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] text-text-muted font-bold uppercase tracking-wider block text-left mb-1.5">
                    Exercise Name
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Incline Cable Press"
                    className="w-full bg-white/5 border border-border rounded-xl px-4 py-3 text-sm text-white placeholder-text-muted focus:border-accent-purple/50 focus:outline-none transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] text-text-muted font-bold uppercase tracking-wider block text-left mb-1.5">
                      Equipment
                    </label>
                    <select
                      value={customEquipment}
                      onChange={(e) => setCustomEquipment(e.target.value)}
                      className="w-full bg-surface border border-border rounded-xl px-4 py-3 text-sm text-white focus:border-accent-purple/50 focus:outline-none transition-all"
                    >
                      {['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Bodyweight', 'Kettlebell', 'Band'].map(eq => (
                        <option key={eq} value={eq}>{eq}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] text-text-muted font-bold uppercase tracking-wider block text-left mb-1.5">
                      Rest Duration (seconds)
                    </label>
                    <input
                      type="number"
                      value={customRest}
                      onChange={(e) => setCustomRest(parseInt(e.target.value) || 0)}
                      placeholder="e.g. 60"
                      className="w-full bg-white/5 border border-border rounded-xl px-4 py-3 text-sm text-white placeholder-text-muted focus:border-accent-purple/50 focus:outline-none transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-text-muted font-bold uppercase tracking-wider block text-left mb-1.5">
                    Target Muscles Hit
                  </label>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2 bg-black/25 rounded-lg border border-border">
                    {['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'].map(muscle => {
                      const isSelected = customMuscles.includes(muscle);
                      return (
                        <button
                          key={muscle}
                          type="button"
                          onClick={() => {
                            setCustomMuscles(prev =>
                              isSelected ? prev.filter(m => m !== muscle) : [...prev, muscle]
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-accent-purple/20 border-accent-purple text-white shadow'
                              : 'bg-white/5 border-border text-text-secondary hover:border-border hover:text-white'
                          }`}
                        >
                          {muscle}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-border">
                  <button
                    type="button"
                    onClick={() => setIsCreatingCustom(false)}
                    className="px-4 py-2.5 rounded-xl bg-white/5 border border-border text-white font-semibold text-xs hover:bg-white/10 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateAndAddExercise}
                    className="px-5 py-2.5 rounded-xl bg-accent hover:opacity-90 font-bold text-white text-xs transition-all cursor-pointer"
                  >
                    Create & Add
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
