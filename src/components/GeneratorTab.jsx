import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Dumbbell, Check, RotateCcw, Plus, Trash2, GripVertical, Search, X, Play, Save, AlertCircle } from 'lucide-react';
import { MUSCLE_GROUPS, EQUIPMENT, filterExercises, EXERCISES, getRandomExercises, SPLIT_TYPES, getAllExercises } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';
import { generateWorkout } from '@/lib/generator';
import { saveWorkout } from '@/lib/storage';
import { useGamification } from '@/context/GamificationContext';
import { Button, Select, Badge, EmptyState, Skeleton } from '@/components/ui';

export default function GeneratorTab({ onStartWorkout, showToast, prefilledWorkout, clearPrefill, prefilledMuscles, clearPrefilledMuscles, user, onSignInClick }) {
  const { gamification, levelProgress } = useGamification();
  const [selectedMuscles, setSelectedMuscles] = useState([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  const [duration, setDuration] = useState(30);
  const [difficulty, setDifficulty] = useState(2);
  const [selectedEquipment, setSelectedEquipment] = useState([]);
  const [useAI, setUseAI] = useState(false);
  const [loading, setLoading] = useState(false);
  const [workoutResult, setWorkoutResult] = useState(null);
  const [goal, setGoal] = useState('hypertrophy');
  const [agentProgress, setAgentProgress] = useState(null);

  // Swap and edit state variables
  const [swapIndex, setSwapIndex] = useState(null);
  const [swapSearch, setSwapSearch] = useState('');

  // Add exercise state variables
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addFilter, setAddFilter] = useState('All');
  const [addSelectedIds, setAddSelectedIds] = useState([]);

  // Drag and drop state
  const [draggedIndex, setDraggedIndex] = useState(null);

  // Interactive Muscle Map States & Constants
  const [hoveredMuscle, setHoveredMuscle] = useState(null);

  const muscleGroupsFront = [
    { name: 'Chest', label: 'Chest', paths: ['M 100,52 L 82,54 L 80,72 L 100,74 Z', 'M 100,52 L 118,54 L 120,72 L 100,74 Z'] },
    { name: 'Shoulders', label: 'Shoulders', paths: ['M 80,54 L 70,62 L 76,76 L 82,68 Z', 'M 120,54 L 130,62 L 124,76 L 118,68 Z'] },
    { name: 'Biceps', label: 'Biceps', paths: ['M 70,62 L 62,84 L 70,92 L 76,76 Z', 'M 130,62 L 138,84 L 130,92 L 124,76 Z'] },
    { name: 'Abs', label: 'Core (Abs)', paths: ['M 92,76 L 108,76 L 106,108 L 94,108 Z'] },
    { name: 'Obliques', label: 'Core (Obliques)', paths: ['M 80,72 L 92,76 L 94,108 L 82,108 Z', 'M 120,72 L 108,76 L 106,108 L 118,108 Z'] },
    { name: 'Quads', label: 'Quads', paths: ['M 78,122 L 96,122 L 93,170 L 76,164 Z', 'M 122,122 L 104,122 L 107,170 L 124,164 Z'] },
    { name: 'Calves', label: 'Calves', paths: ['M 77,174 L 91,174 L 88,220 L 78,220 Z', 'M 123,174 L 109,174 L 112,220 L 122,220 Z'] },
  ];

  const muscleGroupsBack = [
    { name: 'Shoulders', label: 'Shoulders', paths: ['M 280,54 L 270,62 L 276,76 L 282,68 Z', 'M 320,54 L 330,62 L 324,76 L 318,68 Z'] },
    { name: 'Back', label: 'Back', paths: ['M 300,52 L 282,54 L 282,108 L 300,108 Z', 'M 300,52 L 318,54 L 318,108 L 300,108 Z'] },
    { name: 'Triceps', label: 'Triceps', paths: ['M 270,62 L 262,84 L 270,92 L 276,76 Z', 'M 330,62 L 338,84 L 330,92 L 324,76 Z'] },
    { name: 'Glutes', label: 'Glutes', paths: ['M 280,108 L 300,110 L 300,132 L 278,126 Z', 'M 320,108 L 300,110 L 300,132 L 322,126 Z'] },
    { name: 'Hamstrings', label: 'Hamstrings', paths: ['M 278,126 L 300,132 L 296,170 L 276,164 Z', 'M 322,126 L 300,132 L 304,170 L 324,164 Z'] },
    { name: 'Calves', label: 'Calves', paths: ['M 277,174 L 291,174 L 288,220 L 278,220 Z', 'M 323,174 L 309,174 L 312,220 L 322,220 Z'] },
  ];

  const getMuscleStyle = (muscleName) => {
    let mappedKey = muscleName;
    if (muscleName === 'Abs' || muscleName === 'Obliques') {
      mappedKey = 'Core';
    }
    const active = selectedMuscles.includes(mappedKey);
    return {
      fill: active ? 'rgba(124, 58, 237, 0.7)' : 'var(--heatmap-empty-fill, rgba(255, 255, 255, 0.04))',
      stroke: active ? 'rgba(168, 85, 247, 1)' : 'var(--heatmap-empty-stroke, rgba(255, 255, 255, 0.12))',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    };
  };

  const handleMuscleClick = (muscleName) => {
    let mappedKey = muscleName;
    if (muscleName === 'Abs' || muscleName === 'Obliques') {
      mappedKey = 'Core';
    }
    toggleMuscle(mappedKey);
  };

  // Duration recalculation helper
  const recalculateDuration = (exercises) => {
    const estimatedTime = exercises.reduce((acc, ex) => {
      const setDuration = ((ex.reps || 10) * 3 + (ex.rest || 60)) * (ex.sets || 3);
      return acc + setDuration;
    }, 0);
    return Math.round(estimatedTime / 60);
  };

  const handleUpdateExerciseField = (index, field, value) => {
    setWorkoutResult(prev => {
      const updatedExercises = prev.exercises.map((ex, i) => 
        i === index ? { ...ex, [field]: value } : ex
      );
      return {
        ...prev,
        exercises: updatedExercises,
        estimatedMinutes: recalculateDuration(updatedExercises)
      };
    });
  };

  const handleDeleteExercise = (index) => {
    if (!confirm('Are you sure you want to remove this exercise from the workout?')) return;
    setWorkoutResult(prev => {
      const updatedExercises = prev.exercises.filter((_, i) => i !== index);
      return {
        ...prev,
        exercises: updatedExercises,
        totalExercises: updatedExercises.length,
        estimatedMinutes: recalculateDuration(updatedExercises)
      };
    });
  };

  const handleSwapExercise = (index, newExercise) => {
    setWorkoutResult(prev => {
      const updatedExercises = [...prev.exercises];
      const oldEx = updatedExercises[index];
      updatedExercises[index] = {
        ...newExercise,
        sets: oldEx.sets || 3,
        reps: oldEx.reps || 10,
        rest: oldEx.rest || 60,
      };
      return {
        ...prev,
        exercises: updatedExercises,
        estimatedMinutes: recalculateDuration(updatedExercises)
      };
    });
    setSwapIndex(null);
    setSwapSearch('');
    showToast(`Swapped for ${newExercise.name}! 🔄`, 'success');
  };

  const swapAlternatives = useMemo(() => {
    if (swapIndex === null || !workoutResult) return [];
    const exToSwap = workoutResult.exercises[swapIndex];
    if (!exToSwap) return [];
    const allEx = getAllExercises();
    return allEx.filter(e => {
      const sharesMuscle = e.muscles.some(m => exToSwap.muscles.includes(m));
      const isDifferent = e.id !== exToSwap.id && e.name !== exToSwap.name;
      const matchesSearch = swapSearch 
        ? e.name.toLowerCase().includes(swapSearch.toLowerCase()) || 
          e.muscles.some(m => m.toLowerCase().includes(swapSearch.toLowerCase()))
        : true;
      return sharesMuscle && isDifferent && matchesSearch;
    });
  }, [swapIndex, workoutResult, swapSearch]);

  const allAvailableExercises = useMemo(() => {
    return getAllExercises();
  }, [addModalOpen]);

  const filteredAddExercises = useMemo(() => {
    return allAvailableExercises.filter(ex => {
      const matchSearch = addSearch.trim() === '' || 
        ex.name.toLowerCase().includes(addSearch.toLowerCase()) ||
        (ex.description && ex.description.toLowerCase().includes(addSearch.toLowerCase()));
      
      const matchFilter = addFilter === 'All' || ex.muscles.includes(addFilter);
      return matchSearch && matchFilter;
    });
  }, [allAvailableExercises, addSearch, addFilter]);

  const toggleAddSelection = (exId) => {
    setAddSelectedIds(prev =>
      prev.includes(exId) ? prev.filter(id => id !== exId) : [...prev, exId]
    );
  };

  const handleConfirmAddSelection = () => {
    const selectedExercises = allAvailableExercises.filter(ex => addSelectedIds.includes(ex.id));
    if (selectedExercises.length === 0) return;

    setWorkoutResult(prev => {
      const updatedExercises = [...prev.exercises];
      selectedExercises.forEach(ex => {
        const isComp = ex.type === 'compound';
        updatedExercises.push({
          ...ex,
          sets: isComp ? 4 : 3,
          reps: isComp ? 8 : 12,
          rest: isComp ? 90 : 60
        });
      });
      return {
        ...prev,
        exercises: updatedExercises,
        totalExercises: updatedExercises.length,
        estimatedMinutes: recalculateDuration(updatedExercises)
      };
    });

    setAddModalOpen(false);
    setAddSearch('');
    setAddSelectedIds([]);
    showToast(`Added ${selectedExercises.length} exercise${selectedExercises.length > 1 ? 's' : ''} to workout! 💪`, 'success');
  };

  const handleDragStart = (e, index) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDragOver = (e, index) => {
    e.preventDefault();
  };

  const handleDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;

    setWorkoutResult(prev => {
      const updatedExercises = [...prev.exercises];
      const [draggedItem] = updatedExercises.splice(draggedIndex, 1);
      updatedExercises.splice(targetIndex, 0, draggedItem);
      return {
        ...prev,
        exercises: updatedExercises
      };
    });
    setDraggedIndex(null);
  };

  useEffect(() => {
    if (prefilledWorkout) {
      setWorkoutResult(prefilledWorkout);
      setSelectedMuscles(prefilledWorkout.muscles || []);
      setDuration(prefilledWorkout.duration || 30);
      setDifficulty(prefilledWorkout.difficulty || 2);
      setGoal(prefilledWorkout.goal || 'hypertrophy');
      if (clearPrefill) clearPrefill();
    }
  }, [prefilledWorkout]);

  useEffect(() => {
    if (prefilledMuscles) {
      setSelectedMuscles(prefilledMuscles);
      if (clearPrefilledMuscles) clearPrefilledMuscles();
    }
  }, [prefilledMuscles]);

  useEffect(() => {
    if (user && user.profile) {
      if (user.profile.goal) {
        setGoal(user.profile.goal);
      }
      if (user.profile.fitness_level) {
        const levelMap = { beginner: 1, intermediate: 2, advanced: 3 };
        const levelVal = levelMap[user.profile.fitness_level.toLowerCase()];
        if (levelVal) setDifficulty(levelVal);
      }
    }
  }, [user]);

  useEffect(() => {
    if (addModalOpen || swapIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [addModalOpen, swapIndex]);

  const durationOptions = [15, 30, 45, 60, 90];
  const difficultyLabels = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };

  const toggleMuscle = (muscle) => {
    setSelectedMuscles(prev =>
      prev.includes(muscle) ? prev.filter(m => m !== muscle) : [...prev, muscle]
    );
  };

  const toggleEquipment = (eq) => {
    setSelectedEquipment(prev =>
      prev.includes(eq) ? prev.filter(e => e !== eq) : [...prev, eq]
    );
  };

  const handleGenerate = async () => {
    if (selectedMuscles.length === 0) {
      showToast('Please select at least one muscle group', 'error');
      return;
    }

    setLoading(true);
    setWorkoutResult(null);

    const payload = {
      muscles: selectedMuscles,
      difficulty,
      duration,
      equipment: selectedEquipment,
      goal,
      profile: user?.profile || null,
    };

    if (useAI) {
      setAgentProgress({
        planner: 'running',
        selector: 'pending',
        optimizer: 'pending',
        reviewer: 'pending',
        currentMessage: 'Agent 1: Workout Architect is designing workout structure...'
      });

      try {
        const res = await fetch('/api/workouts/multi-agent-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`Status: ${res.status}`);

        // Handle non-streaming JSON fallback response (rule-based generation from server)
        const contentType = res.headers.get('Content-Type') || '';
        if (contentType.includes('application/json')) {
          const jsonRes = await res.json();
          if (jsonRes.fallback && jsonRes.data) {
            setWorkoutResult(jsonRes.data);
            showToast('Generated with rule-based engine (AI unavailable).', 'info');
            setLoading(false);
            setAgentProgress(null);
            return;
          }
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop(); // Keep the last incomplete line

          for (const line of lines) {
            if (!line.trim()) continue;
            try {
              const event = JSON.parse(line);
              
              if (event.status === 'planner_start') {
                setAgentProgress(prev => ({
                  ...prev,
                  planner: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'planner_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  planner: 'done',
                  selector: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'selector_start') {
                setAgentProgress(prev => ({
                  ...prev,
                  selector: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'selector_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  selector: 'done',
                  optimizer: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'optimizer_start') {
                setAgentProgress(prev => ({
                  ...prev,
                  optimizer: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'optimizer_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  optimizer: 'done',
                  reviewer: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'reviewer_start') {
                setAgentProgress(prev => ({
                  ...prev,
                  reviewer: 'running',
                  currentMessage: event.message
                }));
              } else if (event.status === 'reviewer_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  reviewer: 'done',
                  currentMessage: event.message
                }));
              } else if (event.status === 'completed') {
                setWorkoutResult(event.data);
                showToast('AI workout generated successfully! 🧠', 'success');
              } else if (event.status === 'error') {
                throw new Error(event.message);
              }
            } catch (jsonErr) {
              console.warn("Error parsing chunk:", jsonErr);
            }
          }
        }
      } catch (err) {
        console.warn('AI workout generation failed, falling back to rule-based engine:', err);
        showToast('AI generation failed. Falling back to rule-based engine.', 'warning');
        const fallback = generateWorkout(payload);
        setWorkoutResult(fallback);
      } finally {
        setLoading(false);
        setAgentProgress(null);
      }
    } else {
      setTimeout(() => {
        const result = generateWorkout(payload);
        setWorkoutResult(result);
        setLoading(false);
      }, 600);
    }
  };

  const handleSave = async () => {
    if (!user) {
      showToast('Please sign in to save your workouts! 💾', 'info');
      if (onSignInClick) onSignInClick();
      return;
    }
    if (!workoutResult) return;
    const name = workoutResult.name || `${workoutResult.muscles.join(' & ')} Session`;
    try {
      await saveWorkout({ name, ...workoutResult });
      showToast(`"${name}" saved to library!`, 'success');
    } catch (err) {
      showToast('Failed to save workout', 'error');
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Plain Configuration Form */}
        <div className="lg:col-span-5">
          <div className="border border-border rounded-lg bg-surface p-5 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-text-secondary">Target muscles</span>
                {selectedMuscles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedMuscles([])}
                    className="text-xs text-text-muted hover:text-text-primary cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MUSCLE_GROUPS.filter((m) => m !== 'Full Body').map((muscle) => {
                  const active = selectedMuscles.includes(muscle);
                  return (
                    <button
                      key={muscle}
                      type="button"
                      onClick={() => toggleMuscle(muscle)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-accent-subtle border-accent text-accent'
                          : 'bg-background border-border text-text-secondary hover:text-text-primary hover:border-border-strong'
                      }`}
                    >
                      {muscle}
                    </button>
                  );
                })}
              </div>
            </div>

            <Select
              id="gen-goal"
              label="Goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            >
              <option value="hypertrophy">Hypertrophy</option>
              <option value="strength">Strength</option>
              <option value="endurance">Endurance</option>
              <option value="fat-loss">Fat loss</option>
              <option value="powerlifting">Powerlifting</option>
              <option value="cardio-conditioning">Conditioning</option>
              <option value="mobility-flexibility">Mobility</option>
            </Select>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text-secondary">Session length</span>
              <div className="grid grid-cols-5 gap-1.5">
                {durationOptions.map((mins) => {
                  const active = duration === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDuration(mins)}
                      className={`py-2 rounded-md text-xs font-medium border tabular-nums transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-accent-subtle border-accent text-accent'
                          : 'bg-background border-border text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-secondary">Difficulty</span>
                <span className="text-text-primary font-medium">{difficultyLabels[difficulty]}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {[1, 2, 3].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`py-2 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                      difficulty === lvl
                        ? 'bg-accent-subtle border-accent text-accent'
                        : 'bg-background border-border text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {difficultyLabels[lvl]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text-secondary">Equipment</span>
              <div className="flex flex-wrap gap-1.5">
                {EQUIPMENT.map((eq) => {
                  const active = selectedEquipment.includes(eq);
                  return (
                    <button
                      key={eq}
                      type="button"
                      onClick={() => toggleEquipment(eq)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                        active
                          ? 'bg-accent-subtle border-accent text-accent'
                          : 'bg-background border-border text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {eq}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-text-muted">Leave unselected to include all equipment.</p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border">
              <div>
                <span className="text-sm font-medium text-text-primary block">Use AI planner</span>
                <span className="text-xs text-text-muted">Generates a custom plan via Gemini</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={useAI}
                  onChange={(e) => setUseAI(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-surface-subtle border border-border rounded-full peer peer-checked:bg-accent peer-checked:border-accent transition-colors duration-150 relative after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-transform peer-checked:after:translate-x-5" />
              </label>
            </div>

            <Button
              variant="primary"
              size="lg"
              onClick={handleGenerate}
              disabled={loading}
              className="w-full"
            >
              {loading ? 'Generating plan...' : 'Generate plan'}
            </Button>
          </div>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-7">
          {loading && agentProgress ? (
            <div className="border border-border rounded-lg bg-surface p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-text-primary">Generating plan</h3>
                <p className="text-xs text-text-muted mt-0.5">{agentProgress.currentMessage}</p>
              </div>
              <div className="space-y-2.5 text-xs">
                {[
                  { key: 'planner', label: '1. Structure & split' },
                  { key: 'selector', label: '2. Exercise selection' },
                  { key: 'optimizer', label: '3. Volume & rest' },
                  { key: 'reviewer', label: '4. Safety review' },
                ].map((step) => {
                  const st = agentProgress[step.key];
                  return (
                    <div key={step.key} className="flex items-center justify-between py-1.5 border-b border-border last:border-b-0">
                      <span className={st === 'done' ? 'text-text-primary font-medium' : 'text-text-muted'}>
                        {step.label}
                      </span>
                      <Badge tone={st === 'done' ? 'success' : st === 'running' ? 'accent' : 'neutral'}>
                        {st === 'done' ? 'Done' : st === 'running' ? 'Running' : 'Pending'}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : loading ? (
            <div className="border border-border rounded-lg bg-surface p-5 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : workoutResult ? (
            <div className="border border-border rounded-lg bg-surface overflow-hidden">
              <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-xs text-text-muted block">Generated plan</span>
                  <h3 className="text-base font-semibold text-text-primary">
                    {workoutResult.name || 'Workout plan'}
                  </h3>
                  <p className="text-xs text-text-muted tabular-nums mt-0.5">
                    {workoutResult.totalExercises || workoutResult.exercises?.length} exercises · ~{workoutResult.estimatedMinutes} min
                  </p>
                  {workoutResult.safetyAlert && (
                    <div className="mt-2 p-2.5 rounded-md bg-danger-subtle border border-danger/25 text-danger text-xs flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                      <span>{workoutResult.safetyAlert}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={handleGenerate} title="Regenerate">
                    <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Regenerate
                  </Button>
                  <Button variant="secondary" size="sm" onClick={handleSave}>
                    <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Save
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => onStartWorkout(workoutResult)}>
                    <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Accept &amp; start
                  </Button>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead className="bg-surface-subtle border-b border-border text-xs font-medium text-text-muted">
                    <tr>
                      <th className="py-2 px-3 text-left w-8">#</th>
                      <th className="py-2 px-3 text-left">Exercise</th>
                      <th className="py-2 px-2 text-center w-20">Sets</th>
                      <th className="py-2 px-2 text-center w-20">Reps</th>
                      <th className="py-2 px-2 text-center w-20">Rest</th>
                      <th className="py-2 px-3 text-right w-24">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {workoutResult.exercises.map((ex, i) => (
                      <tr
                        key={ex.id || i}
                        draggable
                        onDragStart={(e) => {
                          if (e.target.closest('input') || e.target.closest('button')) {
                            e.preventDefault();
                            return;
                          }
                          handleDragStart(e, i);
                        }}
                        onDragOver={(e) => handleDragOver(e, i)}
                        onDrop={(e) => handleDrop(e, i)}
                        className={`hover:bg-surface-subtle/50 transition-colors duration-100 ${
                          draggedIndex === i ? 'opacity-40' : ''
                        }`}
                      >
                        <td className="py-2.5 px-3 text-xs text-text-muted tabular-nums">
                          <div className="flex items-center gap-1">
                            <GripVertical className="w-3.5 h-3.5 cursor-grab" strokeWidth={1.75} />
                            <span>{i + 1}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <ExerciseName exercise={ex} className="text-sm font-medium text-text-primary" />
                          <p className="text-xs text-text-muted">
                            {(ex.muscles || []).join(', ')} · {ex.equipment}
                          </p>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="10"
                            value={ex.sets}
                            onChange={(e) => handleUpdateExerciseField(i, 'sets', Math.max(1, parseInt(e.target.value, 10) || 1))}
                            className="w-14 h-9 text-center rounded-md bg-background border border-border text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="50"
                            value={ex.reps}
                            onChange={(e) => handleUpdateExerciseField(i, 'reps', Math.max(1, parseInt(e.target.value, 10) || 1))}
                            className="w-14 h-9 text-center rounded-md bg-background border border-border text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="10"
                            step="5"
                            value={ex.rest}
                            onChange={(e) => handleUpdateExerciseField(i, 'rest', Math.max(10, parseInt(e.target.value, 10) || 30))}
                            className="w-16 h-9 text-center rounded-md bg-background border border-border text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSwapIndex(i)}
                              className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-subtle cursor-pointer"
                              title="Swap exercise"
                            >
                              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteExercise(i)}
                              className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle cursor-pointer"
                              title="Remove exercise"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="p-3 border-t border-border bg-surface-subtle">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAddModalOpen(true);
                    setAddSelectedIds([]);
                  }}
                >
                  <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Add exercise
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Dumbbell}
              title="No plan generated"
              description="Select target muscles, goal, and session length on the left, then generate a plan."
            />
          )}
        </div>
      </div>

      {/* SWAP ALTERNATIVES MODAL */}
      {mounted && workoutResult && swapIndex !== null && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-lg glass-card border border-white/10 bg-[#12121a] rounded-2xl p-6 shadow-2xl space-y-4 animate-slide-up flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-2 border-b border-white/5">
              <div>
                <h4 className="font-heading font-extrabold text-lg text-white">Swap Exercise</h4>
                <p className="text-xs text-text-secondary mt-0.5">
                  Select an alternative exercise targeting {workoutResult.exercises[swapIndex]?.muscles.join(', ')}
                </p>
              </div>
              <button
                onClick={() => { setSwapIndex(null); setSwapSearch(''); }}
                className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Box */}
            <input
              type="text"
              placeholder="Search alternative exercises..."
              value={swapSearch}
              onChange={(e) => setSwapSearch(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-accent-purple transition-colors text-sm"
            />

            {/* Alternatives List */}
            <div className="flex-grow overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {swapAlternatives.length > 0 ? (
                swapAlternatives.map((alt) => (
                  <div
                    key={alt.id}
                    onClick={() => handleSwapExercise(swapIndex, alt)}
                    className="p-3 rounded-xl bg-white/2 border border-white/5 hover:border-white/15 hover:bg-white/5 transition-all cursor-pointer flex justify-between items-center gap-4 group text-left"
                  >
                    <div>
                      <span className="font-bold text-white text-sm block group-hover:text-accent-cyan transition-colors">
                        {alt.name}
                      </span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {alt.muscles.map(m => (
                          <span key={m} className="px-1 py-0.2 rounded bg-white/5 text-[9px] text-text-secondary border border-white/5">
                            {m}
                          </span>
                        ))}
                        <span className="text-[9px] text-text-muted">· {alt.equipment} · {alt.type}</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-accent-indigo opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wider shrink-0">
                      Swap 🔄
                    </span>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-xs text-text-muted">
                  No alternative exercises found.
                </div>
              )}
            </div>

          </div>
        </div>,
        document.body
      )}

      {/* ADD EXERCISE MODAL */}
      {mounted && addModalOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-2xl bg-bg-card border border-white/10 bg-gradient-to-b from-[#12121a] to-[#0a0a0f] rounded-2xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden animate-slide-up">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-white/5 flex justify-between items-center shrink-0">
              <div>
                <h4 className="font-heading font-extrabold text-lg text-white">Add Exercises</h4>
                <p className="text-xs text-text-secondary mt-0.5">Select the exercises you'd like to append to this workout.</p>
              </div>
              <button
                onClick={() => { setAddModalOpen(false); setAddSearch(''); setAddSelectedIds([]); }}
                className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white transition-colors cursor-pointer border border-white/5"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Search and Filters */}
            <div className="p-4 bg-black/20 border-b border-white/5 space-y-3 shrink-0">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                  placeholder="Search exercises..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-accent-purple"
                />
              </div>

              {/* Muscle Filter chips */}
              <div className="flex gap-1.5 overflow-x-auto max-w-full pb-1 custom-scrollbar">
                {['All', ...MUSCLE_GROUPS].map(muscle => {
                  const active = addFilter === muscle;
                  return (
                    <button
                      key={muscle}
                      onClick={() => setAddFilter(muscle)}
                      className={`px-3 py-1 rounded-full text-[10px] font-semibold transition-all shrink-0 cursor-pointer ${
                        active
                          ? 'bg-accent-purple/20 border-accent-purple text-white border'
                          : 'bg-white/5 border-white/5 border text-text-secondary hover:text-white'
                      }`}
                    >
                      {muscle}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Exercises List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
              {filteredAddExercises.length > 0 ? (
                filteredAddExercises.map(ex => {
                  const selected = addSelectedIds.includes(ex.id);
                  return (
                    <div
                      key={ex.id}
                      onClick={() => toggleAddSelection(ex.id)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-4 ${
                        selected
                          ? 'bg-accent-indigo/10 border-accent-indigo'
                          : 'bg-white/2 border-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className="space-y-1">
                        <span className="font-bold text-white text-sm block">{ex.name}</span>
                        <div className="flex flex-wrap gap-1">
                          {ex.muscles.map(m => (
                            <span key={m} className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] text-text-secondary border border-white/5">
                              {m}
                            </span>
                          ))}
                          <span className="text-[9px] text-text-muted">· {ex.equipment} · {ex.type}</span>
                        </div>
                      </div>

                      {/* Check indicator */}
                      <div className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-accent-indigo border-accent-indigo text-white'
                          : 'border-white/20'
                      }`}>
                        {selected && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-xs text-text-muted">
                  No exercises match your search query.
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-white/5 bg-black/20 flex justify-between items-center shrink-0">
              <span className="text-xs text-text-secondary">
                {addSelectedIds.length} exercises selected
              </span>
              <button
                onClick={handleConfirmAddSelection}
                disabled={addSelectedIds.length === 0}
                className={`px-5 py-2.5 rounded-lg text-xs font-bold shadow flex items-center gap-1 cursor-pointer transition-all ${
                  addSelectedIds.length > 0
                    ? 'bg-gradient-to-r from-accent-indigo to-accent-purple text-white hover:opacity-90'
                    : 'bg-white/5 text-text-muted border border-white/5 cursor-not-allowed'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                Add Selected
              </button>
            </div>

          </div>
        </div>,
        document.body
      )}
    </>
  );
}
