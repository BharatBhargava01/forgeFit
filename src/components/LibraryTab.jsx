import React, { useState, useEffect, useMemo } from 'react';
import { Search, Play, Sliders } from 'lucide-react';
import { MUSCLE_GROUPS, filterExercises, getExerciseCount, PREMADE_WORKOUTS, PREMADE_ROUTINES } from '@/lib/data';
import ExerciseName from '@/components/ExerciseName';
import { Button, Tabs, Badge, EmptyState, Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '@/components/ui';

export default function LibraryTab({ onStartWorkout, onInspectWorkout, onInspectRoutine }) {
  const [libraryView, setLibraryView] = useState('exercises');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('All');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 200);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const filteredExercises = useMemo(() => {
    return filterExercises({
      search: debouncedSearch,
      muscles: selectedFilter !== 'All' ? [selectedFilter] : [],
    });
  }, [debouncedSearch, selectedFilter]);

  const totalExercisesCount = getExerciseCount();

  const difficultyTone = (level) => {
    if (level === 1) return { label: 'Beginner', tone: 'success' };
    if (level === 3) return { label: 'Advanced', tone: 'danger' };
    return { label: 'Intermediate', tone: 'warning' };
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Library</h1>
          <p className="text-xs text-text-muted">
            Browse exercises, workout templates, and weekly routines.
          </p>
        </div>

        <Tabs
          value={libraryView}
          onChange={setLibraryView}
          items={[
            { value: 'exercises', label: 'Exercises' },
            { value: 'workouts', label: 'Workouts' },
            { value: 'routines', label: 'Routines' },
          ]}
        />
      </div>

      {libraryView === 'exercises' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search exercises..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-surface border border-border rounded-md text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
              />
            </div>
            <span className="text-xs text-text-muted tabular-nums">
              {filteredExercises.length} of {totalExercisesCount} exercises
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['All', ...MUSCLE_GROUPS].map((muscle) => {
              const active = selectedFilter === muscle;
              return (
                <button
                  key={muscle}
                  type="button"
                  onClick={() => setSelectedFilter(muscle)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent-subtle border-accent text-accent'
                      : 'bg-surface border-border text-text-secondary hover:text-text-primary hover:border-border-strong'
                  }`}
                >
                  {muscle}
                </button>
              );
            })}
          </div>

          {filteredExercises.length > 0 ? (
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Exercise</TableHeader>
                  <TableHeader>Muscles</TableHeader>
                  <TableHeader>Equipment</TableHeader>
                  <TableHeader>Type</TableHeader>
                  <TableHeader align="right">Level</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredExercises.map((ex) => {
                  const diff = difficultyTone(ex.difficulty);
                  return (
                    <TableRow key={ex.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <ExerciseName exercise={ex} className="text-sm font-medium text-text-primary" />
                          {ex.isCustom && <Badge tone="accent">Custom</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-text-secondary">
                        {(ex.muscles || []).join(', ')}
                      </TableCell>
                      <TableCell className="text-xs text-text-secondary">{ex.equipment}</TableCell>
                      <TableCell className="text-xs text-text-muted capitalize">{ex.type}</TableCell>
                      <TableCell align="right">
                        <Badge tone={diff.tone}>{diff.label}</Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <EmptyState
              icon={Search}
              title="No exercises found"
              description="Try a different search term or clear the muscle filter."
            />
          )}
        </div>
      )}

      {libraryView === 'workouts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PREMADE_WORKOUTS.map((w) => (
            <section
              key={w.id}
              className="border border-border rounded-lg bg-surface p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-semibold text-text-primary">{w.name}</h2>
                  <Badge tone="neutral" className="capitalize">{w.goal}</Badge>
                </div>
                <p className="text-xs text-text-muted tabular-nums">
                  {w.duration} min · {w.totalExercises} exercises · {w.muscles.join(', ')}
                </p>
                <ul className="divide-y divide-border border-t border-border pt-1">
                  {w.exercises.map((ex) => (
                    <li key={ex.id} className="py-1.5 text-xs text-text-secondary">
                      <ExerciseName exercise={ex} className="text-text-primary font-medium" />
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex gap-2 pt-2 border-t border-border">
                {onStartWorkout && (
                  <Button variant="primary" size="sm" onClick={() => onStartWorkout(w)} className="flex-1">
                    <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Start
                  </Button>
                )}
                {onInspectWorkout && (
                  <Button variant="secondary" size="sm" onClick={() => onInspectWorkout(w)} className="flex-1">
                    <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Customize
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}

      {libraryView === 'routines' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {PREMADE_ROUTINES.map((r) => (
            <section
              key={r.id}
              className="border border-border rounded-lg bg-surface p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-sm font-semibold text-text-primary">{r.name}</h2>
                  <Badge tone="neutral" className="capitalize">{r.goal}</Badge>
                </div>
                <p className="text-xs text-text-muted tabular-nums">
                  {r.splitName} · {r.daysPerWeek} days/week
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.week.map((day, idx) => (
                    <span
                      key={idx}
                      className={`px-2 py-1 rounded-sm text-xs border ${
                        day.isRest
                          ? 'bg-surface-subtle border-border text-text-muted'
                          : 'bg-background border-border text-text-primary'
                      }`}
                    >
                      {day.dayName.substring(0, 3)}: {day.isRest ? 'Rest' : day.label}
                    </span>
                  ))}
                </div>
              </div>

              {onInspectRoutine && (
                <div className="pt-2 border-t border-border">
                  <Button variant="secondary" size="sm" onClick={() => onInspectRoutine(r)} className="w-full">
                    <Sliders className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Customize routine
                  </Button>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
