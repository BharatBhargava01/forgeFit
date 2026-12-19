import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Check, Save, Play, Dumbbell, Plus, Trash2, GripVertical, Search, X, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';
import { Button, Select, Badge, EmptyState, Skeleton } from '@/components/ui';
import { MUSCLE_GROUPS, EQUIPMENT, filterExercises, EXERCISES, SPLIT_TYPES } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';
import { getSplitOptions, generateRoutine } from '@/lib/routine';
import { saveRoutine } from '@/lib/storage';
import { getAllExercises } from '@/lib/data';

const mapSplitToKey = (splitName) => {
  if (!splitName) return 'push-pull-legs';
  const name = splitName.toLowerCase();
  if (name.includes('push') || name.includes('pull') || name.includes('ppl') || name.includes('legs')) return 'push-pull-legs';
  if (name.includes('upper') || name.includes('lower')) return 'upper-lower';
  if (name.includes('full')) return 'full-body';
  if (name.includes('bro') || name.includes('body part') || name.includes('single')) return 'bro-split';
  if (name.includes('arnold')) return 'arnold';
  return 'push-pull-legs';
};

export default function RoutinesTab({ showToast, prefilledRoutine, clearPrefill, user, onSignInClick, onStartWorkout, onSendToGenerator }) {
  const [goal, setGoal] = useState('hypertrophy');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  const [splitType, setSplitType] = useState('push-pull-legs');
  const [daysPerWeek, setDaysPerWeek] = useState(4);
  const [splitList, setSplitList] = useState([]);
  const [useAI, setUseAI] = useState(false);
  const [loading, setLoading] = useState(false);
  const [routineResult, setRoutineResult] = useState(null);
  const [expandedDays, setExpandedDays] = useState({});
  const [agentProgress, setAgentProgress] = useState(null);

  // Edit, delete, swap states for routines
  const [swapDayIndex, setSwapDayIndex] = useState(null);
  const [swapExIdx, setSwapExIdx] = useState(null);
  const [swapSearch, setSwapSearch] = useState('');

  // Drag and drop state for routine days
  const [draggedDayIndex, setDraggedDayIndex] = useState(null);

  // Drag and drop state for exercises
  const [draggedExDayIndex, setDraggedExDayIndex] = useState(null);
  const [draggedExIndex, setDraggedExIndex] = useState(null);

  // Add exercise states
  const [addExerciseDayIndex, setAddExerciseDayIndex] = useState(null);
  const [addSearch, setAddSearch] = useState('');
  const [addFilter, setAddFilter] = useState('All');
  const [addSelectedIds, setAddSelectedIds] = useState([]);

  const handleUpdateRoutineExerciseField = (dayIndex, exIdx, field, value) => {
    setRoutineResult(prev => {
      const updatedWeek = prev.week.map(day => {
        if (day.dayIndex === dayIndex) {
          const updatedExercises = day.exercises.map((ex, i) => 
            i === exIdx ? { ...ex, [field]: value } : ex
          );
          return { ...day, exercises: updatedExercises };
        }
        return day;
      });
      return { ...prev, week: updatedWeek };
    });
  };

  const handleDeleteRoutineExercise = (dayIndex, exIdx) => {
    if (!confirm('Are you sure you want to remove this exercise from this routine day?')) return;
    setRoutineResult(prev => {
      const updatedWeek = prev.week.map(day => {
        if (day.dayIndex === dayIndex) {
          return {
            ...day,
            exercises: day.exercises.filter((_, i) => i !== exIdx)
          };
        }
        return day;
      });
      return { ...prev, week: updatedWeek };
    });
  };

  const handleSwapRoutineExercise = (dayIndex, exIdx, newExercise) => {
    setRoutineResult(prev => {
      const updatedWeek = prev.week.map(day => {
        if (day.dayIndex === dayIndex) {
          const updatedExercises = [...day.exercises];
          const oldEx = updatedExercises[exIdx];
          updatedExercises[exIdx] = {
            ...newExercise,
            sets: oldEx.sets || 3,
            reps: oldEx.reps || 10,
            rest: oldEx.rest || 60,
          };
          return { ...day, exercises: updatedExercises };
        }
        return day;
      });
      return { ...prev, week: updatedWeek };
    });
    setSwapDayIndex(null);
    setSwapExIdx(null);
    setSwapSearch('');
    showToast(`Swapped for ${newExercise.name}! 🔄`, 'success');
  };

  const swapAlternatives = useMemo(() => {
    if (swapDayIndex === null || swapExIdx === null || !routineResult) return [];
    const day = routineResult.week.find(d => d.dayIndex === swapDayIndex);
    if (!day) return [];
    const exToSwap = day.exercises[swapExIdx];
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
  }, [swapDayIndex, swapExIdx, routineResult, swapSearch]);

  const handleDayDragStart = (e, index) => {
    setDraggedDayIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index);
  };

  const handleDayDragOver = (e, index) => {
    e.preventDefault();
  };

  const handleDayDrop = (e, targetIndex) => {
    e.preventDefault();
    if (draggedDayIndex === null || draggedDayIndex === targetIndex) return;

    setRoutineResult(prev => {
      const updatedWeek = [...prev.week];
      const [draggedDay] = updatedWeek.splice(draggedDayIndex, 1);
      updatedWeek.splice(targetIndex, 0, draggedDay);

      // Re-map dayIndex and dayName sequentially so Day 1 through Day 7 labels stay correct
      const remappedWeek = updatedWeek.map((day, idx) => ({
        ...day,
        dayIndex: idx,
        dayName: `Day ${idx + 1}`
      }));

      return {
        ...prev,
        week: remappedWeek
      };
    });
    setDraggedDayIndex(null);
  };

  const handleExDragStart = (e, dayIndex, exIdx) => {
    e.stopPropagation();
    setDraggedExDayIndex(dayIndex);
    setDraggedExIndex(exIdx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ dayIndex, exIdx }));
  };

  const handleExDragOver = (e) => {
    e.preventDefault();
  };

  const handleExDrop = (e, targetDayIndex, targetExIdx) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedExDayIndex === null || draggedExIndex === null) return;

    setRoutineResult(prev => {
      const sourceDay = prev.week.find(d => d.dayIndex === draggedExDayIndex);
      if (!sourceDay) return prev;
      const draggedItem = sourceDay.exercises[draggedExIndex];
      if (!draggedItem) return prev;

      const updatedWeek = prev.week.map(day => {
        if (day.dayIndex === draggedExDayIndex && draggedExDayIndex === targetDayIndex) {
          const updatedExercises = [...day.exercises];
          const [removed] = updatedExercises.splice(draggedExIndex, 1);
          updatedExercises.splice(targetExIdx, 0, removed);
          return { ...day, exercises: updatedExercises };
        } else if (day.dayIndex === draggedExDayIndex) {
          const updatedExercises = day.exercises.filter((_, i) => i !== draggedExIndex);
          return { ...day, exercises: updatedExercises };
        } else if (day.dayIndex === targetDayIndex) {
          const updatedExercises = [...day.exercises];
          updatedExercises.splice(targetExIdx, 0, draggedItem);
          return { ...day, exercises: updatedExercises };
        }
        return day;
      });
      return { ...prev, week: updatedWeek };
    });

    setDraggedExDayIndex(null);
    setDraggedExIndex(null);
  };

  const handleExDragEnd = () => {
    setDraggedExDayIndex(null);
    setDraggedExIndex(null);
  };

  const allAvailableExercises = useMemo(() => {
    return getAllExercises();
  }, [addExerciseDayIndex]);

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
    if (addExerciseDayIndex === null) return;
    const selectedExercises = allAvailableExercises.filter(ex => addSelectedIds.includes(ex.id));
    if (selectedExercises.length === 0) return;

    setRoutineResult(prev => {
      const updatedWeek = prev.week.map(day => {
        if (day.dayIndex === addExerciseDayIndex) {
          const updatedExercises = [...day.exercises];
          selectedExercises.forEach(ex => {
            const isComp = ex.type === 'compound';
            updatedExercises.push({
              ...ex,
              sets: isComp ? 4 : 3,
              reps: isComp ? 8 : 12,
              rest: isComp ? 90 : 60
            });
          });
          return { ...day, exercises: updatedExercises };
        }
        return day;
      });
      return { ...prev, week: updatedWeek };
    });

    const dayName = routineResult.week.find(d => d.dayIndex === addExerciseDayIndex)?.dayName || 'day';
    showToast(`Added ${selectedExercises.length} exercise${selectedExercises.length > 1 ? 's' : ''} to ${dayName}! 💪`, 'success');
    
    setAddExerciseDayIndex(null);
    setAddSearch('');
    setAddSelectedIds([]);
  };

  useEffect(() => {
    if (prefilledRoutine) {
      setRoutineResult(prefilledRoutine);
      setGoal(prefilledRoutine.goal || 'hypertrophy');
      setSplitType(prefilledRoutine.splitType || 'push-pull-legs');
      setDaysPerWeek(prefilledRoutine.daysPerWeek || 4);
      if (clearPrefill) clearPrefill();
    }
  }, [prefilledRoutine]);

  useEffect(() => {
    const options = getSplitOptions();
    setSplitList(options);
    if (options.length > 0) {
      const defaultSplit = options.find(s => s.key === 'push-pull-legs') || options[0];
      setSplitType(defaultSplit.key);
    }
  }, []);

  useEffect(() => {
    if (user && user.profile) {
      const p = user.profile;
      if (p.goal) setGoal(p.goal);
      if (p.frequency) setDaysPerWeek(p.frequency);
      if (p.ai_program_summary && p.ai_program_summary.recommendedSplit) {
        setSplitType(mapSplitToKey(p.ai_program_summary.recommendedSplit));
      }
    }
  }, [user]);

  useEffect(() => {
    if (addExerciseDayIndex !== null || swapDayIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [addExerciseDayIndex, swapDayIndex]);

  const handleSplitChange = (key) => {
    setSplitType(key);
  };

  const handleBuild = async () => {
    setLoading(true);
    setRoutineResult(null);
    setExpandedDays({});

    if (useAI) {
      setAgentProgress({
        planner: 'running',
        selector: 'pending',
        optimizer: 'pending',
        reviewer: 'pending',
        currentMessage: 'Agent 1: Planner is structuring weekly calendar splits...'
      });

      try {
        const res = await fetch('/api/routines/multi-agent-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ goal, splitType, daysPerWeek, profile: user?.profile || null })
        });
        if (!res.ok) throw new Error(`Status: ${res.status}`);

        // Handle non-streaming JSON fallback response (rule-based generation from server)
        const contentType = res.headers.get('Content-Type') || '';
        if (contentType.includes('application/json')) {
          const jsonRes = await res.json();
          if (jsonRes.fallback && jsonRes.data) {
            setRoutineResult(jsonRes.data);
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
              
              if (event.status === 'planner_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  planner: 'done',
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
              } else if (event.status === 'optimizer_done') {
                setAgentProgress(prev => ({
                  ...prev,
                  optimizer: 'done',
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
                setRoutineResult(event.data);
                showToast('AI weekly routine generated successfully! 🚀', 'success');
              } else if (event.status === 'error') {
                throw new Error(event.message);
              }
            } catch (jsonErr) {
              console.warn("Error parsing chunk:", jsonErr);
            }
          }
        }
      } catch (err) {
        console.warn('AI routine generation failed, falling back to rule-based engine:', err);
        showToast('AI generation failed. Falling back to rule-based engine.', 'warning');
        const fallback = generateRoutine({ goal, daysPerWeek, splitType, profile: user?.profile || null });
        setRoutineResult(fallback);
      } finally {
        setLoading(false);
        setAgentProgress(null);
      }
    } else {
      setTimeout(() => {
        const res = generateRoutine({ goal, daysPerWeek, splitType, profile: user?.profile || null });
        setRoutineResult(res);
        setLoading(false);
      }, 800);
    }
  };

  const handleSave = async () => {
    if (!user) {
      showToast('Please sign in to save your routines! 📋', 'info');
      if (onSignInClick) onSignInClick();
      return;
    }
    if (!routineResult) return;
    const name = `${routineResult.splitName} (${routineResult.goal.toUpperCase()})`;
    try {
      await saveRoutine({ name, ...routineResult });
      showToast(`Routine "${name}" saved to library!`, 'success');
    } catch (err) {
      showToast('Failed to save routine', 'error');
    }
  };

  const handleStartWorkoutDay = (day) => {
    if (!onStartWorkout) return;
    const workoutObj = {
      id: `routine-day-${day.dayIndex}-${Date.now()}`,
      name: `${routineResult.splitName} - ${day.label}`,
      description: `Training day focusing on ${day.muscles.join(', ')}`,
      muscles: day.muscles,
      difficulty: 2,
      duration: day.exercises.length * 10,
      goal: routineResult.goal,
      exercises: day.exercises.map((ex, idx) => ({
        id: ex.id || `ex-${idx}-${Date.now()}`,
        name: ex.name,
        muscles: ex.muscles,
        equipment: ex.equipment,
        difficulty: ex.difficulty || 2,
        type: ex.type || 'compound',
        description: ex.description || '',
        sets: ex.sets || 3,
        reps: ex.reps || 10,
        rest: ex.rest || 60
      })),
      totalExercises: day.exercises.length,
      estimatedMinutes: day.exercises.length * 10
    };
    onStartWorkout(workoutObj);
  };

  const handleSendToGeneratorDay = (day) => {
    if (!onSendToGenerator) return;
    const workoutObj = {
      name: `${routineResult.splitName} - ${day.label}`,
      description: `Tweak and customize your ${day.label} session.`,
      muscles: day.muscles,
      difficulty: 2,
      duration: day.exercises.length * 10,
      goal: routineResult.goal,
      exercises: day.exercises.map((ex, idx) => ({
        id: ex.id || `ex-${idx}-${Date.now()}`,
        name: ex.name,
        muscles: ex.muscles,
        equipment: ex.equipment,
        difficulty: ex.difficulty || 2,
        type: ex.type || 'compound',
        description: ex.description || '',
        sets: ex.sets || 3,
        reps: ex.reps || 10,
        rest: ex.rest || 60
      })),
      totalExercises: day.exercises.length,
      estimatedMinutes: day.exercises.length * 10
    };
    onSendToGenerator(workoutObj);
  };

  const toggleDayExpanded = (dayIdx) => {
    setExpandedDays(prev => ({
      ...prev,
      [dayIdx]: !prev[dayIdx]
    }));
  };

  const currentSplit = splitList.find(s => s.key === splitType);

  return (
    <>

      {/* AI Recommendation Notice */}
      {user?.profile?.ai_program_summary && (
        <div className="mb-6 p-4 rounded-xl border border-accent-purple/20 bg-accent-purple/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-fade-in text-white ">
          <div className="flex items-center gap-3">
            <span className="text-xl shrink-0">👑</span>
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-white">AI Coach Recommendation Active:</span> Your profile recommends a <span className="text-accent-cyan font-bold">{user.profile.ai_program_summary.recommendedSplit}</span> routine split at <span className="text-accent-purple font-bold">{user.profile.frequency || 4} days/week</span>.
            </div>
          </div>
          <button
            onClick={() => {
              if (user.profile.goal) setGoal(user.profile.goal);
              if (user.profile.frequency) setDaysPerWeek(user.profile.frequency);
              if (user.profile.ai_program_summary.recommendedSplit) {
                setSplitType(mapSplitToKey(user.profile.ai_program_summary.recommendedSplit));
              }
              showToast('Parameters synced with your AI Coach Blueprint! ⚡', 'success');
            }}
            className="px-3 py-1.5 rounded-lg bg-accent-purple/10 border border-accent-purple/20 hover:bg-accent-purple/20 text-accent-purple text-xs font-bold shrink-0 transition-all cursor-pointer"
          >
            Apply Blueprint
          </button>
        </div>
      )}

      {/* Control Panel */}
      <div className="border border-border rounded-lg bg-surface p-5 mb-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Select
            id="routine-goal"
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

          <Select
            id="routine-split"
            label="Split"
            value={splitType}
            onChange={(e) => handleSplitChange(e.target.value)}
          >
            {splitList.map((s) => (
              <option key={s.key} value={s.key}>{s.name}</option>
            ))}
          </Select>

          <Select
            id="routine-days"
            label="Days per week"
            value={daysPerWeek}
            onChange={(e) => setDaysPerWeek(parseInt(e.target.value, 10))}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>{d} {d === 1 ? 'day' : 'days'}</option>
            ))}
          </Select>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-border">
          <div className="flex items-center justify-between sm:justify-start gap-4">
            <div>
              <span className="text-sm font-medium text-text-primary block">Use AI planner</span>
              <span className="text-xs text-text-muted">Generates a custom weekly routine via Gemini</span>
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

          <Button variant="primary" size="lg" onClick={handleBuild} disabled={loading}>
            <Calendar className="w-4 h-4" strokeWidth={1.75} />
            {loading ? 'Building routine...' : 'Build routine'}
          </Button>
        </div>
      </div>

      {/* Routine Presentation */}
      <div className="w-full">
        {loading && agentProgress ? (
          <div className="border border-border rounded-lg bg-surface p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">Generating routine</h3>
              <p className="text-xs text-text-muted mt-0.5">{agentProgress.currentMessage}</p>
            </div>
            <div className="space-y-2 text-xs">
              {[
                { key: 'planner', label: '1. Weekly split' },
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
            <Skeleton className="h-5 w-48" />
            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {[1, 2, 3, 4, 5, 6, 7].map((idx) => (
                <Skeleton key={idx} className="h-24 w-full" />
              ))}
            </div>
          </div>
        ) : routineResult ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 pb-3 border-b border-border">
              <div>
                <h3 className="text-base font-semibold text-text-primary">
                  {routineResult.splitName}
                </h3>
                <p className="text-xs text-text-muted tabular-nums capitalize">
                  {routineResult.goal} · {routineResult.daysPerWeek} training days
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" onClick={handleBuild}>
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Regenerate
                </Button>
                <Button variant="primary" size="sm" onClick={handleSave}>
                  <Save className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Save routine
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
              {routineResult.week.map((day) => {
                const isExpanded = !!expandedDays[day.dayIndex];
                if (day.isRest) {
                  return (
                    <div
                      key={day.dayIndex}
                      draggable
                      onDragStart={(e) => handleDayDragStart(e, day.dayIndex)}
                      onDragOver={(e) => handleDayDragOver(e, day.dayIndex)}
                      onDrop={(e) => handleDayDrop(e, day.dayIndex)}
                      className={`border border-border rounded-lg p-3 flex flex-col items-center justify-center text-center bg-surface-subtle min-h-[110px] cursor-move relative ${
                        draggedDayIndex === day.dayIndex ? 'opacity-40 border-dashed border-accent' : ''
                      }`}
                    >
                      <span className="text-[11px] text-text-muted font-medium uppercase">{day.dayName}</span>
                      <span className="text-xs font-medium text-text-secondary mt-1">Rest</span>
                    </div>
                  );
                }

                return (
                  <div
                    key={day.dayIndex}
                    draggable
                    onDragStart={(e) => {
                      if (e.target.closest('input') || e.target.closest('button') || e.target.closest('select') || e.target.closest('.no-drag')) {
                        e.preventDefault();
                        return;
                      }
                      handleDayDragStart(e, day.dayIndex);
                    }}
                    onDragOver={(e) => handleDayDragOver(e, day.dayIndex)}
                    onDrop={(e) => handleDayDrop(e, day.dayIndex)}
                    className={`border border-border rounded-lg bg-surface overflow-hidden md:col-span-1 ${
                      isExpanded ? 'md:col-span-7' : ''
                    } cursor-move ${
                      draggedDayIndex === day.dayIndex ? 'opacity-40 border-dashed border-accent' : ''
                    }`}
                  >
                    <div
                      onClick={() => toggleDayExpanded(day.dayIndex)}
                      className="p-3 flex items-center justify-between cursor-pointer select-none hover:bg-surface-subtle transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-3.5 h-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                        <div className="min-w-0">
                          <span className="text-[11px] text-text-muted font-medium uppercase block">{day.dayName}</span>
                          <span className="text-xs font-semibold text-text-primary truncate block">{day.label}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 text-text-muted shrink-0">
                        <span className="text-[11px] tabular-nums">{day.exercises?.length || 0}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} /> : <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 border-t border-border bg-background space-y-3 no-drag">
                        <div className="flex flex-wrap gap-1.5">
                          {day.muscles.map((m) => (
                            <Badge key={m} tone="neutral">{m}</Badge>
                          ))}
                        </div>

                        <div
                          onDragOver={handleExDragOver}
                          onDrop={(e) => {
                            if (e.target === e.currentTarget) {
                              handleExDrop(e, day.dayIndex, day.exercises?.length || 0);
                            }
                          }}
                          className="divide-y divide-border border border-border rounded-md bg-surface"
                        >
                          {day.exercises?.map((ex, exIdx) => (
                            <div
                              key={ex.id || exIdx}
                              draggable
                              onDragStart={(e) => {
                                if (e.target.closest('input') || e.target.closest('button') || e.target.closest('select')) {
                                  e.preventDefault();
                                  return;
                                }
                                handleExDragStart(e, day.dayIndex, exIdx);
                              }}
                              onDragOver={handleExDragOver}
                              onDrop={(e) => handleExDrop(e, day.dayIndex, exIdx)}
                              onDragEnd={handleExDragEnd}
                              className={`flex flex-col sm:flex-row justify-between sm:items-center py-2 px-3 text-xs gap-2 cursor-move ${
                                draggedExDayIndex === day.dayIndex && draggedExIndex === exIdx ? 'opacity-40' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <GripVertical className="w-3.5 h-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
                                <ExerciseName exercise={ex} className="font-medium text-text-primary truncate" />
                              </div>

                              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="1"
                                  value={ex.sets}
                                  onChange={(e) => handleUpdateRoutineExerciseField(day.dayIndex, exIdx, 'sets', parseInt(e.target.value, 10) || 1)}
                                  className="w-11 h-8 text-center bg-background border border-border rounded-md text-xs text-text-primary focus:outline-none focus:border-accent"
                                  title="Sets"
                                />
                                <span className="text-text-muted">×</span>
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="1"
                                  value={ex.reps}
                                  onChange={(e) => handleUpdateRoutineExerciseField(day.dayIndex, exIdx, 'reps', parseInt(e.target.value, 10) || 1)}
                                  className="w-11 h-8 text-center bg-background border border-border rounded-md text-xs text-text-primary focus:outline-none focus:border-accent"
                                  title="Reps"
                                />
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="10"
                                  step="5"
                                  value={ex.rest}
                                  onChange={(e) => handleUpdateRoutineExerciseField(day.dayIndex, exIdx, 'rest', parseInt(e.target.value, 10) || 30)}
                                  className="w-14 h-8 text-center bg-background border border-border rounded-md text-xs text-text-primary focus:outline-none focus:border-accent"
                                  title="Rest (seconds)"
                                />
                                <span className="text-[11px] text-text-muted">s</span>

                                <button
                                  type="button"
                                  onClick={() => { setSwapDayIndex(day.dayIndex); setSwapExIdx(exIdx); }}
                                  className="p-1.5 rounded-md text-text-muted hover:text-text-primary hover:bg-surface-subtle cursor-pointer"
                                  title="Swap exercise"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteRoutineExercise(day.dayIndex, exIdx)}
                                  className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle cursor-pointer"
                                  title="Delete exercise"
                                >
                                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setAddExerciseDayIndex(day.dayIndex);
                              setAddSelectedIds([]);
                            }}
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Add exercise
                          </Button>

                          <div className="flex items-center gap-2">
                            <Button variant="secondary" size="sm" onClick={() => handleSendToGeneratorDay(day)}>
                              Edit in generator
                            </Button>
                            <Button variant="primary" size="sm" onClick={() => handleStartWorkoutDay(day)}>
                              <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Start day
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Calendar}
            title="No routine built"
            description="Choose goal, split, and days per week above, then build your routine."
          />
        )}
      </div>

      {/* ROUTINE SWAP ALTERNATIVES MODAL */}
      {mounted && swapDayIndex !== null && swapExIdx !== null && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80  p-4 animate-fade-in">
          <div className="w-full max-w-lg glass-card border border-border bg-surface rounded-lg p-6 space-y-4 animate-slide-up flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="flex justify-between items-center pb-2 border-b border-border">
              <div>
                <h4 className="font-heading font-extrabold text-lg text-white">Swap Routine Exercise</h4>
                <p className="text-xs text-text-secondary mt-0.5">
                  Select an alternative exercise targeting {routineResult.week.find(d => d.dayIndex === swapDayIndex)?.exercises[swapExIdx]?.muscles.join(', ')}
                </p>
              </div>
              <button
                onClick={() => { setSwapDayIndex(null); setSwapExIdx(null); setSwapSearch(''); }}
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
              className="w-full px-4 py-2.5 rounded-xl bg-white/5 border border-border text-white focus:outline-none focus:border-accent-purple transition-colors text-sm"
            />

            {/* Alternatives List */}
            <div className="flex-grow overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {swapAlternatives.length > 0 ? (
                swapAlternatives.map((alt) => (
                  <div
                    key={alt.id}
                    onClick={() => handleSwapRoutineExercise(swapDayIndex, swapExIdx, alt)}
                    className="p-3 rounded-xl bg-white/2 border border-border hover:border-border hover:bg-white/5 transition-all cursor-pointer flex justify-between items-center gap-4 group text-left"
                  >
                    <div>
                      <span className="font-bold text-white text-sm block group-hover:text-accent-cyan transition-colors">
                        {alt.name}
                      </span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {alt.muscles.map(m => (
                          <span key={m} className="px-1 py-0.2 rounded bg-white/5 text-[9px] text-text-secondary border border-border">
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
      {/* ADD EXERCISE TO ROUTINE DAY MODAL */}
      {mounted && addExerciseDayIndex !== null && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80  p-4 animate-fade-in">
          <div className="w-full max-w-2xl bg-bg-card border border-border bg-accent from-[#12121a] to-[#0a0a0f] rounded-lg flex flex-col max-h-[85vh] overflow-hidden animate-slide-up">
            
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex justify-between items-center shrink-0">
              <div>
                <h4 className="font-heading font-extrabold text-lg text-white">
                  Add Exercises to {routineResult?.week.find(d => d.dayIndex === addExerciseDayIndex)?.dayName} ({routineResult?.week.find(d => d.dayIndex === addExerciseDayIndex)?.label})
                </h4>
                <p className="text-xs text-text-secondary mt-0.5">Select the exercises you'd like to append to this training day.</p>
              </div>
              <button
                onClick={() => { setAddExerciseDayIndex(null); setAddSearch(''); setAddSelectedIds([]); }}
                className="p-1.5 rounded-lg hover:bg-white/5 text-text-secondary hover:text-white transition-colors cursor-pointer border border-border"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Search and Filters */}
            <div className="p-4 bg-black/20 border-b border-border space-y-3 shrink-0">
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={addSearch}
                  onChange={(e) => setAddSearch(e.target.value)}
                  placeholder="Search exercises..."
                  className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-white/5 border border-border text-xs text-white focus:outline-none focus:border-accent-purple"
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
                          : 'bg-white/5 border-border border text-text-secondary hover:text-white'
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
                          : 'bg-white/2 border-border hover:border-border'
                      }`}
                    >
                      <div className="space-y-1 text-left">
                        <span className="font-bold text-white text-sm block">{ex.name}</span>
                        <div className="flex flex-wrap gap-1">
                          {ex.muscles.map(m => (
                            <span key={m} className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] text-text-secondary border border-border">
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
                          : 'border-border'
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
            <div className="p-4 border-t border-border bg-black/20 flex justify-between items-center shrink-0">
              <span className="text-xs text-text-secondary">
                {addSelectedIds.length} exercises selected
              </span>
              <button
                onClick={handleConfirmAddSelection}
                disabled={addSelectedIds.length === 0}
                className={`px-5 py-2.5 rounded-lg text-xs font-bold shadow flex items-center gap-1 cursor-pointer transition-all ${
                  addSelectedIds.length > 0
                    ? 'bg-accent text-white hover:opacity-90'
                    : 'bg-white/5 text-text-muted border border-border cursor-not-allowed'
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
