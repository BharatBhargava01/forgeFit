import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Plus, Trash2, Save, Search, Check, X } from 'lucide-react';
import { MUSCLE_GROUPS, EQUIPMENT, getAllExercises } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';
import { saveCustomExercise, getCustomExercises, deleteCustomExercise, saveRoutine, saveWorkout } from '@/lib/storage';
import { Button, Input, Select, Tabs, Badge, EmptyState, Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '@/components/ui';

export default function CreateTab({ showToast, refreshCache }) {
  const [activeSubTab, setActiveSubTab] = useState('exercise'); // 'exercise', 'workout', or 'routine'
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => setMounted(false);
  }, []);
  
  // Custom Exercise State
  const [exerciseName, setExerciseName] = useState('');
  const [exerciseMuscles, setExerciseMuscles] = useState([]);
  const [exerciseEquipment, setExerciseEquipment] = useState('Bodyweight');
  const [exerciseDifficulty, setExerciseDifficulty] = useState(2);
  const [exerciseType, setExerciseType] = useState('compound');
  const [exerciseDescription, setExerciseDescription] = useState('');
  const [customExercisesList, setCustomExercisesList] = useState([]);

  // Custom Workout State
  const [workoutName, setWorkoutName] = useState('');
  const [workoutDescription, setWorkoutDescription] = useState('');
  const [workoutExercises, setWorkoutExercises] = useState([]); // Array of formatted exercises

  // Custom Routine State
  const [routineName, setRoutineName] = useState('');
  const [routineDays, setRoutineDays] = useState([]); // Array of { id, name, exercises: [] }
  
  // Exercise Picker Modal State
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDayId, setPickerDayId] = useState(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerFilter, setPickerFilter] = useState('All');
  const [pickerSelectedIds, setPickerSelectedIds] = useState([]); // Temporary selection in modal

  // Fetch custom exercises on mount
  const fetchCustomExercises = async () => {
    try {
      const data = await getCustomExercises();
      setCustomExercisesList(data);
    } catch { /* silent */ }
  };

  useEffect(() => {
    fetchCustomExercises();
  }, []);

  useEffect(() => {
    if (pickerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [pickerOpen]);

  // Filter exercises for the picker modal
  const allAvailableExercises = useMemo(() => {
    // Refresh built-in + cache
    return getAllExercises();
  }, [customExercisesList]); // re-evaluate when custom list changes

  const filteredPickerExercises = useMemo(() => {
    return allAvailableExercises.filter(ex => {
      const matchSearch = pickerSearch.trim() === '' || 
        ex.name.toLowerCase().includes(pickerSearch.toLowerCase()) ||
        ex.description.toLowerCase().includes(pickerSearch.toLowerCase());
      
      const matchFilter = pickerFilter === 'All' || ex.muscles.includes(pickerFilter);
      return matchSearch && matchFilter;
    });
  }, [allAvailableExercises, pickerSearch, pickerFilter]);

  // Exercise Save Handler
  const handleSaveExercise = async (e) => {
    e.preventDefault();
    if (!exerciseName.trim()) {
      showToast('Exercise name is required', 'error');
      return;
    }
    if (exerciseMuscles.length === 0) {
      showToast('Please select at least one target muscle', 'error');
      return;
    }

    const newExercise = {
      name: exerciseName,
      muscles: exerciseMuscles,
      equipment: exerciseEquipment,
      difficulty: parseInt(exerciseDifficulty) || 2,
      type: exerciseType,
      description: exerciseDescription,
    };

    try {
      const saved = await saveCustomExercise(newExercise);
      showToast(`Custom exercise "${exerciseName}" saved!`, 'success');
      
      // Clear fields
      setExerciseName('');
      setExerciseMuscles([]);
      setExerciseEquipment('Bodyweight');
      setExerciseDifficulty(2);
      setExerciseType('compound');
      setExerciseDescription('');
      
      // Refresh local list & invoke cache update
      await fetchCustomExercises();
      if (refreshCache) refreshCache();
    } catch (err) {
      showToast('Failed to save custom exercise', 'error');
    }
  };

  const handleDeleteExercise = async (id, name) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      await deleteCustomExercise(id);
      showToast('Custom exercise deleted', 'info');
      await fetchCustomExercises();
      if (refreshCache) refreshCache();
    } catch (err) {
      showToast('Failed to delete exercise', 'error');
    }
  };

  const toggleFormMuscle = (muscle) => {
    setExerciseMuscles(prev =>
      prev.includes(muscle) ? prev.filter(m => m !== muscle) : [...prev, muscle]
    );
  };

  // Routine Builder Handlers
  const handleAddDay = () => {
    const dayId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    setRoutineDays(prev => [
      ...prev,
      { id: dayId, name: `Day ${prev.length + 1}`, exercises: [] }
    ]);
  };

  const handleRemoveDay = (dayId) => {
    setRoutineDays(prev => prev.filter(d => d.id !== dayId));
  };

  const handleDayNameChange = (dayId, newName) => {
    setRoutineDays(prev => prev.map(d => d.id === dayId ? { ...d, name: newName } : d));
  };

  const handleRemoveExerciseFromDay = (dayId, exIdx) => {
    setRoutineDays(prev => prev.map(d => {
      if (d.id === dayId) {
        const updatedExs = [...d.exercises];
        updatedExs.splice(exIdx, 1);
        return { ...d, exercises: updatedExs };
      }
      return d;
    }));
  };

  // Picker Modal Open
  const handleOpenPicker = (dayId, existingExercises) => {
    setPickerDayId(dayId);
    setPickerSelectedIds(existingExercises.map(e => e.id));
    setPickerSearch('');
    setPickerFilter('All');
    setPickerOpen(true);
  };

  const handleConfirmPickerSelection = () => {
    const selectedExercises = allAvailableExercises.filter(ex => pickerSelectedIds.includes(ex.id));
    
    if (pickerDayId === 'workout') {
      const formatted = selectedExercises.map(ex => {
        const isComp = ex.type === 'compound';
        return {
          ...ex,
          sets: isComp ? 4 : 3,
          reps: isComp ? 8 : 12,
          rest: isComp ? 90 : 60
        };
      });
      setWorkoutExercises(formatted);
      setPickerOpen(false);
      setPickerDayId(null);
      return;
    }
    
    setRoutineDays(prev => prev.map(d => {
      if (d.id === pickerDayId) {
        // Map selected static data to default sets/reps prescriptions
        const formatted = selectedExercises.map(ex => {
          const isComp = ex.type === 'compound';
          return {
            ...ex,
            sets: isComp ? 4 : 3,
            reps: isComp ? 8 : 12,
            rest: isComp ? 90 : 60
          };
        });
        return { ...d, exercises: formatted };
      }
      return d;
    }));

    setPickerOpen(false);
    setPickerDayId(null);
  };

  const togglePickerSelection = (exId) => {
    setPickerSelectedIds(prev =>
      prev.includes(exId) ? prev.filter(id => id !== exId) : [...prev, exId]
    );
  };

  const handleSaveRoutine = async () => {
    if (!routineName.trim()) {
      showToast('Routine name is required', 'error');
      return;
    }
    if (routineDays.length === 0) {
      showToast('Please add at least one day to the routine', 'error');
      return;
    }
    const emptyDay = routineDays.find(d => d.exercises.length === 0);
    if (emptyDay) {
      showToast(`Please add exercises to "${emptyDay.name}"`, 'error');
      return;
    }

    // Format week array exactly as generator expects
    const formattedWeek = routineDays.map((d, index) => {
      // Find all target muscles for this day
      const musclesSet = new Set();
      d.exercises.forEach(ex => ex.muscles.forEach(m => musclesSet.add(m)));
      
      return {
        dayIndex: index,
        dayName: `Day ${index + 1}`,
        isRest: false,
        label: d.name,
        muscles: Array.from(musclesSet),
        exercises: d.exercises
      };
    });

    // Fill in rest days to complete 7 days if less, to maintain calendar integrity
    while (formattedWeek.length < 7) {
      const index = formattedWeek.length;
      formattedWeek.push({
        dayIndex: index,
        dayName: `Day ${index + 1}`,
        isRest: true,
        label: 'Rest',
        muscles: [],
        exercises: []
      });
    }

    const payload = {
      name: routineName,
      goal: 'custom',
      daysPerWeek: routineDays.length,
      splitType: 'custom',
      splitName: 'Custom',
      week: formattedWeek
    };

    try {
      await saveRoutine(payload);
      showToast(`Custom routine "${routineName}" saved successfully!`, 'success');
      setRoutineName('');
      setRoutineDays([]);
    } catch (err) {
      showToast('Failed to save custom routine', 'error');
    }
  };

  const handleSaveWorkout = async () => {
    if (!workoutName.trim()) {
      showToast('Workout name is required', 'error');
      return;
    }
    if (workoutExercises.length === 0) {
      showToast('Please add at least one exercise to the workout', 'error');
      return;
    }

    const uniqueMuscles = Array.from(new Set(workoutExercises.flatMap(ex => ex.muscles)));

    const payload = {
      name: workoutName,
      description: workoutDescription.trim() || `Custom workout focusing on ${uniqueMuscles.join(', ')}`,
      muscles: uniqueMuscles,
      difficulty: 2, // Default to Intermediate
      duration: workoutExercises.length * 10,
      exercises: workoutExercises,
      totalExercises: workoutExercises.length,
      estimatedMinutes: workoutExercises.length * 10
    };

    try {
      await saveWorkout(payload);
      showToast(`Custom workout "${workoutName}" saved successfully!`, 'success');
      setWorkoutName('');
      setWorkoutDescription('');
      setWorkoutExercises([]);
    } catch (err) {
      showToast('Failed to save custom workout', 'error');
    }
  };

  return (
    <>
      <div className="max-w-5xl mx-auto px-4 py-6 pb-24 space-y-6 relative">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div>
            <h1 className="text-lg font-semibold text-text-primary">Exercises</h1>
            <p className="text-xs text-text-muted">
              Create custom exercises, workouts, or multi-day routines.
            </p>
          </div>

          <Tabs
            value={activeSubTab}
            onChange={setActiveSubTab}
            items={[
              { value: 'exercise', label: 'Custom exercise' },
              { value: 'workout', label: 'Custom workout' },
              { value: 'routine', label: 'Custom routine' },
            ]}
          />
        </div>

        {/* SUB-TAB: Custom Exercise */}
        {activeSubTab === 'exercise' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 border border-border rounded-lg bg-surface p-5 space-y-4">
              <h2 className="text-sm font-semibold text-text-primary pb-2 border-b border-border">
                New exercise
              </h2>

              <form onSubmit={handleSaveExercise} className="space-y-4">
                <Input
                  id="ex-name"
                  label="Exercise name *"
                  type="text"
                  required
                  value={exerciseName}
                  onChange={(e) => setExerciseName(e.target.value)}
                  placeholder="Incline Cable Flyes"
                />

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-text-secondary">
                    Target muscles *
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {MUSCLE_GROUPS.filter((m) => m !== 'Full Body').map((muscle) => {
                      const active = exerciseMuscles.includes(muscle);
                      return (
                        <button
                          type="button"
                          key={muscle}
                          onClick={() => toggleFormMuscle(muscle)}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-medium border cursor-pointer transition-colors duration-150 ${
                            active
                              ? 'bg-accent-subtle border-accent text-accent'
                              : 'bg-background border-border text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          {muscle}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    id="ex-eq"
                    label="Equipment"
                    value={exerciseEquipment}
                    onChange={(e) => setExerciseEquipment(e.target.value)}
                  >
                    {EQUIPMENT.map((eq) => (
                      <option key={eq} value={eq}>{eq}</option>
                    ))}
                  </Select>

                  <Select
                    id="ex-diff"
                    label="Difficulty"
                    value={exerciseDifficulty}
                    onChange={(e) => setExerciseDifficulty(parseInt(e.target.value, 10))}
                  >
                    <option value="1">Beginner</option>
                    <option value="2">Intermediate</option>
                    <option value="3">Advanced</option>
                  </Select>

                  <Select
                    id="ex-type"
                    label="Type"
                    value={exerciseType}
                    onChange={(e) => setExerciseType(e.target.value)}
                  >
                    <option value="compound">Compound</option>
                    <option value="isolation">Isolation</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-text-secondary" htmlFor="ex-desc">
                    Form notes
                  </label>
                  <textarea
                    id="ex-desc"
                    rows="3"
                    value={exerciseDescription}
                    onChange={(e) => setExerciseDescription(e.target.value)}
                    placeholder="Optional setup or execution cues..."
                    className="w-full px-3 py-2 rounded-md bg-background border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                  />
                </div>

                <Button type="submit" variant="primary" size="lg" className="w-full">
                  <Plus className="w-4 h-4" strokeWidth={1.75} />
                  Add exercise
                </Button>
              </form>
            </div>

            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-text-primary">Custom exercises</h2>
                <span className="text-xs text-text-muted tabular-nums">
                  {customExercisesList.length} saved
                </span>
              </div>

              {customExercisesList.length > 0 ? (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Exercise</TableHeader>
                      <TableHeader>Equipment</TableHeader>
                      <TableHeader align="right">Remove</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {customExercisesList.map((ex) => (
                      <TableRow key={ex.id}>
                        <TableCell>
                          <ExerciseName exercise={ex} className="text-sm font-medium text-text-primary" />
                          <p className="text-xs text-text-muted">{(ex.muscles || []).join(', ')}</p>
                        </TableCell>
                        <TableCell className="text-xs text-text-secondary">
                          {ex.equipment} · {ex.type}
                        </TableCell>
                        <TableCell align="right">
                          <button
                            type="button"
                            onClick={() => handleDeleteExercise(ex.id, ex.name)}
                            className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle cursor-pointer"
                            title="Delete exercise"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <EmptyState
                  title="No custom exercises"
                  description="Use the form to add your own exercises."
                />
              )}
            </div>
          </div>
        )}

        {/* SUB-TAB: Custom Workout Builder */}
        {activeSubTab === 'workout' && (
          <div className="space-y-4">
            <div className="border border-border rounded-lg bg-surface p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  id="wk-name"
                  label="Workout name *"
                  type="text"
                  required
                  value={workoutName}
                  onChange={(e) => setWorkoutName(e.target.value)}
                  placeholder="Heavy Push Day"
                />
                <Input
                  id="wk-desc"
                  label="Description"
                  type="text"
                  value={workoutDescription}
                  onChange={(e) => setWorkoutDescription(e.target.value)}
                  placeholder="Chest, shoulders, and triceps"
                />
              </div>
              <Button variant="secondary" size="md" onClick={() => handleOpenPicker('workout', workoutExercises)}>
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                Pick exercises
              </Button>
            </div>

            {workoutExercises.length > 0 ? (
              <div className="space-y-4">
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Exercise</TableHeader>
                      <TableHeader align="center">Sets</TableHeader>
                      <TableHeader align="center">Reps</TableHeader>
                      <TableHeader align="center">Rest (s)</TableHeader>
                      <TableHeader align="right">Remove</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {workoutExercises.map((ex, exIdx) => (
                      <TableRow key={ex.id + '-' + exIdx}>
                        <TableCell>
                          <ExerciseName exercise={ex} className="text-sm font-medium text-text-primary" />
                          <p className="text-xs text-text-muted">{(ex.muscles || []).join(', ')} · {ex.equipment}</p>
                        </TableCell>
                        <TableCell align="center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="15"
                            value={ex.sets}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 3;
                              setWorkoutExercises((prev) => prev.map((x, i) => (i === exIdx ? { ...x, sets: val } : x)));
                            }}
                            className="w-14 h-9 text-center bg-background border border-border rounded-md text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="100"
                            value={ex.reps}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 10;
                              setWorkoutExercises((prev) => prev.map((x, i) => (i === exIdx ? { ...x, reps: val } : x)));
                            }}
                            className="w-14 h-9 text-center bg-background border border-border rounded-md text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </TableCell>
                        <TableCell align="center">
                          <input
                            type="number"
                            inputMode="numeric"
                            min="5"
                            step="5"
                            value={ex.rest}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 60;
                              setWorkoutExercises((prev) => prev.map((x, i) => (i === exIdx ? { ...x, rest: val } : x)));
                            }}
                            className="w-16 h-9 text-center bg-background border border-border rounded-md text-sm text-text-primary tabular-nums focus:outline-none focus:border-accent"
                          />
                        </TableCell>
                        <TableCell align="right">
                          <button
                            type="button"
                            onClick={() => setWorkoutExercises((prev) => prev.filter((_, i) => i !== exIdx))}
                            className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle cursor-pointer"
                            title="Remove exercise"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                          </button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>

                <div className="flex justify-end">
                  <Button variant="primary" size="lg" onClick={handleSaveWorkout}>
                    <Save className="w-4 h-4" strokeWidth={1.75} />
                    Save workout
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No exercises selected"
                description="Name your workout and pick exercises to build a custom session."
                action={
                  <Button variant="secondary" size="sm" onClick={() => handleOpenPicker('workout', workoutExercises)}>
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Pick exercises
                  </Button>
                }
              />
            )}
          </div>
        )}

        {/* SUB-TAB: Custom Routine Builder */}
        {activeSubTab === 'routine' && (
          <div className="space-y-4">
            <div className="border border-border rounded-lg bg-surface p-5 flex flex-col sm:flex-row sm:items-end gap-3">
              <Input
                id="rt-name"
                label="Routine name *"
                type="text"
                required
                value={routineName}
                onChange={(e) => setRoutineName(e.target.value)}
                placeholder="4-Day Upper / Lower"
                wrapperClassName="flex-1"
              />
              <Button variant="secondary" size="md" onClick={handleAddDay}>
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                Add day
              </Button>
            </div>

            {routineDays.length > 0 ? (
              <div className="space-y-4">
                {routineDays.map((day, idx) => (
                  <section key={day.id} className="border border-border rounded-lg bg-surface overflow-hidden">
                    <div className="px-4 py-2.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-1">
                        <span className="text-xs font-medium text-text-muted tabular-nums">
                          Day {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={day.name}
                          onChange={(e) => handleDayNameChange(day.id, e.target.value)}
                          className="bg-transparent border-b border-transparent focus:border-accent text-sm font-semibold text-text-primary focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="secondary" size="sm" onClick={() => handleOpenPicker(day.id, day.exercises)}>
                          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Pick exercises
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleRemoveDay(day.id)}
                          className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle cursor-pointer"
                          title="Remove day"
                        >
                          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    {day.exercises.length > 0 ? (
                      <div className="divide-y divide-border">
                        {day.exercises.map((ex, exIdx) => (
                          <div key={ex.id + '-' + exIdx} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                            <ExerciseName exercise={ex} className="font-medium text-text-primary" />
                            <div className="flex items-center gap-2 shrink-0 tabular-nums">
                              <input
                                type="number"
                                inputMode="numeric"
                                min="1"
                                max="10"
                                value={ex.sets}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 3;
                                  setRoutineDays((prev) =>
                                    prev.map((d) =>
                                      d.id === day.id
                                        ? { ...d, exercises: d.exercises.map((x, xi) => (xi === exIdx ? { ...x, sets: val } : x)) }
                                        : d
                                    )
                                  );
                                }}
                                className="w-12 h-8 text-center bg-background border border-border rounded-md text-xs text-text-primary focus:outline-none focus:border-accent"
                              />
                              <span className="text-xs text-text-muted">×</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                min="1"
                                max="100"
                                value={ex.reps}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value, 10) || 10;
                                  setRoutineDays((prev) =>
                                    prev.map((d) =>
                                      d.id === day.id
                                        ? { ...d, exercises: d.exercises.map((x, xi) => (xi === exIdx ? { ...x, reps: val } : x)) }
                                        : d
                                    )
                                  );
                                }}
                                className="w-12 h-8 text-center bg-background border border-border rounded-md text-xs text-text-primary focus:outline-none focus:border-accent"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveExerciseFromDay(day.id, exIdx)}
                                className="p-1 rounded-md text-text-muted hover:text-danger cursor-pointer"
                                title="Remove exercise"
                              >
                                <X className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-4 text-center text-xs text-text-muted">
                        No exercises assigned. Click &ldquo;Pick exercises&rdquo; above.
                      </div>
                    )}
                  </section>
                ))}

                <div className="flex justify-end">
                  <Button variant="primary" size="lg" onClick={handleSaveRoutine}>
                    <Save className="w-4 h-4" strokeWidth={1.75} />
                    Save routine
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No training days"
                description="Name your routine and add days to start."
                action={
                  <Button variant="secondary" size="sm" onClick={handleAddDay}>
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Add day
                  </Button>
                }
              />
            )}
          </div>
        )}
      </div>

      {/* EXERCISE PICKER MODAL */}
      {mounted && pickerOpen && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-2xl bg-surface border border-border rounded-lg flex flex-col max-h-[85vh] overflow-hidden text-text-primary">
            <div className="p-4 border-b border-border flex justify-between items-center shrink-0">
              <div>
                <h4 className="font-semibold text-sm text-text-primary">Pick exercises</h4>
                <p className="text-xs text-text-muted">Select exercises to add.</p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1.5 rounded-md hover:bg-surface-subtle text-text-muted hover:text-text-primary cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-3 bg-surface-subtle border-b border-border space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                <input
                  type="text"
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search exercises..."
                  className="w-full h-9 pl-9 pr-3 rounded-md bg-background border border-border text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {['All', ...MUSCLE_GROUPS].map((muscle) => {
                  const active = pickerFilter === muscle;
                  return (
                    <button
                      key={muscle}
                      type="button"
                      onClick={() => setPickerFilter(muscle)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
                        active
                          ? 'bg-accent-subtle border-accent text-accent'
                          : 'bg-background border-border text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {muscle}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 min-h-[200px]">
              {filteredPickerExercises.length > 0 ? (
                filteredPickerExercises.map((ex) => {
                  const selected = pickerSelectedIds.includes(ex.id);
                  return (
                    <div
                      key={ex.id}
                      onClick={() => togglePickerSelection(ex.id)}
                      className={`p-2.5 rounded-md border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'bg-accent-subtle border-accent'
                          : 'bg-background border-border hover:border-border-strong'
                      }`}
                    >
                      <div>
                        <span className="font-medium text-text-primary text-sm block">{ex.name}</span>
                        <span className="text-xs text-text-muted">
                          {ex.muscles.join(', ')} · {ex.equipment}
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-sm border flex items-center justify-center shrink-0 ${
                          selected ? 'bg-accent border-accent text-accent-foreground' : 'border-border'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" strokeWidth={2} />}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 text-xs text-text-muted">
                  No exercises match your search.
                </div>
              )}
            </div>

            <div className="p-3 border-t border-border bg-surface-subtle flex justify-between items-center shrink-0">
              <span className="text-xs text-text-muted tabular-nums">
                {pickerSelectedIds.length} selected
              </span>
              <Button variant="primary" size="sm" onClick={handleConfirmPickerSelection}>
                <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                Confirm
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
