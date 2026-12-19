import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Play, Calendar, Utensils, Plus } from 'lucide-react';
import { getWorkoutLogs, getRoutines } from '@/lib/storage';
import { useGamification } from '@/context/GamificationContext';
import ExerciseName from './ExerciseName';
import { Button, ProgressBar, EmptyState, Skeleton, Table, TableHead, TableBody, TableRow, TableHeader, TableCell } from '@/components/ui';

function SimpleLineChart({ data, unit = '', emptyText = 'No data in range' }) {
  if (!data || data.length < 2) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-text-muted border border-border rounded-md bg-background">
        {emptyText}
      </div>
    );
  }

  const w = 400;
  const h = 110;
  const padX = 10;
  const padY = 12;
  const values = data.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const points = data.map((d, idx) => {
    const x = padX + (idx / (data.length - 1)) * (w - padX * 2);
    const y = h - padY - ((d.value - min) / span) * (h - padY * 2);
    return { x, y, ...d };
  });

  const pathD = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-32 overflow-visible" role="img" aria-label="Trend line chart">
        {/* Light horizontal gridlines */}
        {[0.25, 0.5, 0.75].map((frac) => {
          const gy = padY + frac * (h - padY * 2);
          return (
            <line
              key={frac}
              x1={padX}
              y1={gy}
              x2={w - padX}
              y2={gy}
              stroke="var(--border)"
              strokeWidth="1"
            />
          );
        })}

        {/* Thin single-color stroke */}
        <path
          d={pathD}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.75"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Last point marker */}
        {points.length > 0 && (
          <circle
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="3"
            fill="var(--accent)"
          />
        )}
      </svg>
      <div className="flex justify-between text-[11px] text-text-muted tabular-nums mt-1">
        <span>{data[0].label} ({data[0].value}{unit})</span>
        <span>{data[data.length - 1].label} ({data[data.length - 1].value}{unit})</span>
      </div>
    </div>
  );
}

export default function DashboardTab({
  user,
  showToast,
  onPrefillGenerator,
  currentFilter = 'Today',
  selectedDate = new Date(),
  onNavigate,
  onStartWorkout,
  onSetPlannerTab,
}) {
  const { syncFromWorkoutLogs } = useGamification();
  const [logs, setLogs] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);

  // Nutrition & Bodyweight local state (mirrors NutritionTab localStorage)
  const [nutritionSummary, setNutritionSummary] = useState({
    calories: 0,
    target: 2500,
    protein: 0,
    carbs: 0,
    fats: 0,
  });
  const [bwEntries, setBwEntries] = useState([]);
  const [bwInput, setBwInput] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [loggedWorkouts, savedRoutines] = await Promise.all([
        getWorkoutLogs(),
        getRoutines(),
      ]);
      setLogs(loggedWorkouts || []);
      setRoutines(savedRoutines || []);
      if (loggedWorkouts && loggedWorkouts.length > 0 && syncFromWorkoutLogs) {
        syncFromWorkoutLogs(loggedWorkouts);
      }
    } catch (err) {
      console.warn('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [syncFromWorkoutLogs]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    try {
      const target = parseInt(localStorage.getItem('wg_nutrition_target') || '2500', 10);
      const meals = JSON.parse(localStorage.getItem('wg_meals_log') || '[]');
      const totals = meals.reduce(
        (acc, m) => ({
          calories: acc.calories + (m.calories || 0),
          protein: acc.protein + (m.protein || 0),
          carbs: acc.carbs + (m.carbs || 0),
          fats: acc.fats + (m.fats || 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fats: 0 }
      );
      setNutritionSummary({ ...totals, target });

      const savedBw = JSON.parse(localStorage.getItem('wg_bodyweight_log') || '[]');
      if (savedBw.length > 0) {
        setBwEntries(savedBw);
      } else if (user?.profile?.weight) {
        setBwEntries([
          {
            date: new Date().toISOString().slice(0, 10),
            weight: parseFloat(user.profile.weight),
          },
        ]);
      }
    } catch {
      // ignore storage parse error
    }
  }, [user]);

  const handleAddBodyweight = (e) => {
    e.preventDefault();
    const val = parseFloat(bwInput);
    if (!val || val <= 0) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    const updated = [...bwEntries.filter((b) => b.date !== todayStr), { date: todayStr, weight: val }].sort(
      (a, b) => a.date.localeCompare(b.date)
    );
    setBwEntries(updated);
    localStorage.setItem('wg_bodyweight_log', JSON.stringify(updated));
    setBwInput('');
    if (showToast) showToast(`Logged ${val} kg.`, 'success');
  };

  // Compute today's planned workout from active routine
  const todaysWorkout = useMemo(() => {
    if (!routines.length) return null;
    const activeRoutine = routines[0];
    if (!activeRoutine.week || !Array.isArray(activeRoutine.week)) return null;

    const refDate = selectedDate ? new Date(selectedDate) : new Date();
    let dayIndex = refDate.getDay() - 1;
    if (dayIndex === -1) dayIndex = 6;

    const todaySchedule = activeRoutine.week.find((day) => day.dayIndex === dayIndex);
    const formattedDateStr = refDate.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    if (!todaySchedule || todaySchedule.isRest) {
      return {
        routineName: activeRoutine.name || activeRoutine.splitName || 'Active routine',
        label: todaySchedule?.label || 'Rest day',
        muscles: [],
        exercises: [],
        isRest: true,
        formattedDateStr,
      };
    }

    return {
      routineName: activeRoutine.name || activeRoutine.splitName || 'Active routine',
      label: todaySchedule.label || 'Workout',
      muscles: todaySchedule.muscles || [],
      exercises: todaySchedule.exercises || [],
      isRest: false,
      formattedDateStr,
    };
  }, [routines, selectedDate]);

  // Volume trend series (chronological)
  const volumeSeries = useMemo(() => {
    const recent = [...logs]
      .filter((l) => l.date || l.loggedAt)
      .sort((a, b) => new Date(a.date || a.loggedAt) - new Date(b.date || b.loggedAt))
      .slice(-10);

    return recent.map((log) => {
      let vol = 0;
      for (const ex of log.exercises || []) {
        for (const s of ex.sets || []) {
          if (s.completed !== false) {
            vol += (parseFloat(s.weight) || 0) * (parseInt(s.reps, 10) || 0);
          }
        }
      }
      const d = new Date(log.date || log.loggedAt);
      return {
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        value: Math.round(vol),
      };
    });
  }, [logs]);

  // Personal Records table (top exercises by weight)
  const personalRecords = useMemo(() => {
    const prMap = new Map();
    for (const log of logs) {
      const dateStr = new Date(log.date || log.loggedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      for (const ex of log.exercises || []) {
        for (const s of ex.sets || []) {
          const w = parseFloat(s.weight) || 0;
          const r = parseInt(s.reps, 10) || 0;
          if (w <= 0) continue;
          const prev = prMap.get(ex.name);
          if (!prev || w > prev.weight || (w === prev.weight && r > prev.reps)) {
            prMap.set(ex.name, { name: ex.name, weight: w, reps: r, date: dateStr });
          }
        }
      }
    }
    return [...prMap.values()].sort((a, b) => b.weight - a.weight).slice(0, 6);
  }, [logs]);

  const bwChartData = bwEntries.map((b) => ({
    label: b.date.slice(5),
    value: b.weight,
  }));
  const latestBw = bwEntries.length > 0 ? bwEntries[bwEntries.length - 1].weight : null;
  const bwDelta =
    bwEntries.length >= 2
      ? (bwEntries[bwEntries.length - 1].weight - bwEntries[0].weight).toFixed(1)
      : null;

  const latestVol = volumeSeries.length > 0 ? volumeSeries[volumeSeries.length - 1].value : 0;
  const volDelta =
    volumeSeries.length >= 2
      ? volumeSeries[volumeSeries.length - 1].value - volumeSeries[0].value
      : null;

  const targetProtein = Math.round((nutritionSummary.target * 0.3) / 4);
  const targetCarbs = Math.round((nutritionSummary.target * 0.45) / 4);
  const targetFats = Math.round((nutritionSummary.target * 0.25) / 9);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-4">
        <Skeleton className="h-8 w-40" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Today</h1>
          <p className="text-xs text-text-muted">
            {new Date(selectedDate).toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'short',
              day: 'numeric',
            })}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onNavigate && onNavigate('planner')}
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
          New workout
        </Button>
      </div>

      {/* Top Row: Planned Workout + Today's Nutrition */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Planned Workout */}
        <section className="border border-border rounded-lg bg-surface p-4 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Planned workout</span>
              <span>{todaysWorkout?.routineName || 'No active routine'}</span>
            </div>

            {todaysWorkout && !todaysWorkout.isRest ? (
              <div className="mt-2 space-y-2">
                <h2 className="text-base font-semibold text-text-primary">{todaysWorkout.label}</h2>
                <p className="text-xs text-text-muted">
                  {todaysWorkout.exercises.length} exercises · {todaysWorkout.muscles.join(', ')}
                </p>
                <ul className="divide-y divide-border border-t border-border mt-2">
                  {todaysWorkout.exercises.slice(0, 4).map((ex, i) => (
                    <li key={i} className="py-1.5 flex items-center justify-between text-xs">
                      <ExerciseName exercise={ex} className="text-text-primary font-medium" />
                      <span className="text-text-muted tabular-nums">
                        {ex.sets || 3} × {ex.reps || 10}
                      </span>
                    </li>
                  ))}
                  {todaysWorkout.exercises.length > 4 && (
                    <li className="py-1.5 text-xs text-text-muted">
                      +{todaysWorkout.exercises.length - 4} more
                    </li>
                  )}
                </ul>
              </div>
            ) : todaysWorkout?.isRest ? (
              <div className="mt-3">
                <h2 className="text-base font-semibold text-text-primary">Rest day</h2>
                <p className="text-xs text-text-muted mt-1">
                  No session scheduled today in {todaysWorkout.routineName}.
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <h2 className="text-base font-semibold text-text-primary">No routine selected</h2>
                <p className="text-xs text-text-muted mt-1">
                  Generate a workout or create a weekly routine in Planner.
                </p>
              </div>
            )}
          </div>

          <div className="flex gap-2">
            {todaysWorkout && !todaysWorkout.isRest ? (
              <Button
                variant="primary"
                size="md"
                onClick={() =>
                  onStartWorkout &&
                  onStartWorkout({
                    name: todaysWorkout.label,
                    exercises: todaysWorkout.exercises,
                  })
                }
                className="flex-1"
              >
                <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                Start workout
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="md"
                onClick={() => onNavigate && onNavigate('planner')}
                className="flex-1"
              >
                <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                Open planner
              </Button>
            )}
          </div>
        </section>

        {/* Calories & Macros Today */}
        <section className="border border-border rounded-lg bg-surface p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Nutrition today</span>
              <span className="tabular-nums">
                {nutritionSummary.target - nutritionSummary.calories} kcal remaining
              </span>
            </div>

            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="text-xl font-semibold text-text-primary">
                {nutritionSummary.calories}
              </span>
              <span className="text-xs text-text-muted">/ {nutritionSummary.target} kcal</span>
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <div className="flex justify-between text-xs mb-1 tabular-nums">
                  <span className="text-text-muted">Protein</span>
                  <span className="text-text-primary font-medium">
                    {nutritionSummary.protein} / {targetProtein} g
                  </span>
                </div>
                <ProgressBar value={nutritionSummary.protein} max={targetProtein} tone="accent" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 tabular-nums">
                  <span className="text-text-muted">Carbs</span>
                  <span className="text-text-primary font-medium">
                    {nutritionSummary.carbs} / {targetCarbs} g
                  </span>
                </div>
                <ProgressBar value={nutritionSummary.carbs} max={targetCarbs} tone="success" />
              </div>
              <div>
                <div className="flex justify-between text-xs mb-1 tabular-nums">
                  <span className="text-text-muted">Fat</span>
                  <span className="text-text-primary font-medium">
                    {nutritionSummary.fats} / {targetFats} g
                  </span>
                </div>
                <ProgressBar value={nutritionSummary.fats} max={targetFats} tone="warning" />
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            size="md"
            onClick={() => onNavigate && onNavigate('nutrition')}
            className="w-full"
          >
            <Utensils className="w-3.5 h-3.5" strokeWidth={1.75} />
            Log meal
          </Button>
        </section>
      </div>

      {/* Progress Charts: Training Volume + Bodyweight Trend */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="border border-border rounded-lg bg-surface p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs text-text-muted block">Session volume</span>
              <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                <span className="text-lg font-semibold text-text-primary">
                  {latestVol.toLocaleString()} kg
                </span>
                {volDelta !== null && (
                  <span className={`text-xs ${volDelta >= 0 ? 'text-success' : 'text-danger'}`}>
                    {volDelta >= 0 ? `+${volDelta.toLocaleString()}` : volDelta.toLocaleString()} kg
                  </span>
                )}
              </div>
            </div>
            <span className="text-xs text-text-muted tabular-nums">
              Last {volumeSeries.length} sessions
            </span>
          </div>
          <SimpleLineChart
            data={volumeSeries}
            unit=" kg"
            emptyText="Log at least 2 workouts to view volume trend."
          />
        </section>

        <section className="border border-border rounded-lg bg-surface p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs text-text-muted block">Bodyweight</span>
              <div className="flex items-baseline gap-2 mt-0.5 tabular-nums">
                <span className="text-lg font-semibold text-text-primary">
                  {latestBw !== null ? `${latestBw} kg` : '—'}
                </span>
                {bwDelta !== null && (
                  <span className="text-xs text-text-muted">
                    {parseFloat(bwDelta) >= 0 ? `+${bwDelta}` : bwDelta} kg
                  </span>
                )}
              </div>
            </div>
            <form onSubmit={handleAddBodyweight} className="flex items-center gap-1.5">
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                placeholder="kg"
                value={bwInput}
                onChange={(e) => setBwInput(e.target.value)}
                className="w-16 h-8 px-2 text-xs bg-background border border-border rounded-md text-text-primary tabular-nums focus:outline-none focus:border-accent"
              />
              <Button type="submit" variant="secondary" size="sm">
                Log
              </Button>
            </form>
          </div>
          <SimpleLineChart
            data={bwChartData}
            unit=" kg"
            emptyText="Log at least 2 bodyweight entries to view trend."
          />
        </section>
      </div>

      {/* Personal Records Table */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text-primary">Personal records</h2>
          <span className="text-xs text-text-muted tabular-nums">{logs.length} sessions logged</span>
        </div>

        {personalRecords.length === 0 ? (
          <EmptyState
            title="No records yet"
            description="Complete a workout session to track personal records and volume."
          />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Exercise</TableHeader>
                <TableHeader align="right">Best set</TableHeader>
                <TableHeader align="right">Date</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {personalRecords.map((pr) => (
                <TableRow key={pr.name}>
                  <TableCell className="font-medium">{pr.name}</TableCell>
                  <TableCell align="right" numeric>
                    {pr.weight} kg × {pr.reps}
                  </TableCell>
                  <TableCell align="right" className="text-text-muted">
                    {pr.date}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </div>
  );
}
