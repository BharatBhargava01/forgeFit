import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Loader2, Trash2, Search, RotateCcw } from 'lucide-react';
import { Button, Input, Select, ProgressBar, EmptyState } from '@/components/ui';

const MEAL_GROUPS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

export default function NutritionTab({ showToast }) {
  const [calorieTarget, setCalorieTarget] = useState(2500);
  const [dietType, setDietType] = useState('Standard');
  const [macroFocus, setMacroFocus] = useState('Balanced');

  const [meals, setMeals] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [newMealName, setNewMealName] = useState('');
  const [newMealCalories, setNewMealCalories] = useState('');
  const [newMealProtein, setNewMealProtein] = useState('');
  const [newMealCarbs, setNewMealCarbs] = useState('');
  const [newMealFats, setNewMealFats] = useState('');
  const [newMealType, setNewMealType] = useState('Breakfast');

  const [aiMealPlan, setAiMealPlan] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    const savedTarget = localStorage.getItem('wg_nutrition_target');
    const savedDiet = localStorage.getItem('wg_nutrition_diet');
    const savedMacro = localStorage.getItem('wg_nutrition_macro');
    const savedMeals = localStorage.getItem('wg_meals_log');

    if (savedTarget) setCalorieTarget(parseInt(savedTarget, 10));
    if (savedDiet) setDietType(savedDiet);
    if (savedMacro) setMacroFocus(savedMacro);
    if (savedMeals) {
      try {
        setMeals(JSON.parse(savedMeals));
      } catch {
        // fallback
      }
    }
  }, []);

  const saveMealsToCache = (updatedMeals) => {
    setMeals(updatedMeals);
    localStorage.setItem('wg_meals_log', JSON.stringify(updatedMeals));
  };

  const handleAddMeal = (e) => {
    e.preventDefault();
    if (!newMealCalories) {
      showToast('Enter calories to log.', 'error');
      return;
    }

    const cals = parseInt(newMealCalories, 10) || 0;
    const prot = parseInt(newMealProtein, 10) || 0;
    const carbsVal = newMealCarbs !== '' ? parseInt(newMealCarbs, 10) || 0 : Math.round((cals * 0.4) / 4);
    const fatsVal = newMealFats !== '' ? parseInt(newMealFats, 10) || 0 : Math.round((cals * 0.35) / 9);
    const label = newMealName.trim() || `Quick add (${cals} kcal)`;

    const newMeal = {
      id: Date.now().toString(),
      type: newMealType,
      name: label,
      calories: cals,
      protein: prot,
      carbs: carbsVal,
      fats: fatsVal,
    };

    saveMealsToCache([...meals, newMeal]);
    setNewMealName('');
    setNewMealCalories('');
    setNewMealProtein('');
    setNewMealCarbs('');
    setNewMealFats('');
    showToast(`Logged ${label} to ${newMealType}.`, 'success');
  };

  const handleQuickRepeat = (meal) => {
    const repeated = {
      ...meal,
      id: Date.now().toString(),
      type: newMealType,
    };
    saveMealsToCache([...meals, repeated]);
    showToast(`Added ${meal.name} to ${newMealType}.`, 'success');
  };

  const handleDeleteMeal = (id) => {
    saveMealsToCache(meals.filter((m) => m.id !== id));
    showToast('Meal removed.', 'info');
  };

  const handleSaveSettings = () => {
    localStorage.setItem('wg_nutrition_target', String(calorieTarget));
    localStorage.setItem('wg_nutrition_diet', dietType);
    localStorage.setItem('wg_nutrition_macro', macroFocus);
    showToast('Nutrition targets saved.', 'success');
  };

  const handleGenerateMealPlan = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiMealPlan(null);
    try {
      const prompt = `Generate a customized daily fitness meal plan.
Calorie Target: ${calorieTarget} kcal
Diet Style: ${dietType}
Macro Focus: ${macroFocus}

Please structure the meal plan with:
1. Short overview of daily macro distributions.
2. Breakfast, Lunch, Dinner, and 1 Snack.
3. For each meal, provide name, calories, protein (g), carbs (g), fats (g), and brief preparation instructions.`;

      const res = await fetch('/api/workouts/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!res.ok) throw new Error('Failed to generate plan');
      const data = await res.json();
      setAiMealPlan(data.content);
    } catch {
      setAiError('Could not generate meal plan. Check API configuration and retry.');
    } finally {
      setAiLoading(false);
    }
  };

  const totalCaloriesConsumed = meals.reduce((acc, curr) => acc + curr.calories, 0);
  const totalProteinConsumed = meals.reduce((acc, curr) => acc + curr.protein, 0);
  const totalCarbsConsumed = meals.reduce((acc, curr) => acc + curr.carbs, 0);
  const totalFatsConsumed = meals.reduce((acc, curr) => acc + curr.fats, 0);
  const caloriesRemaining = calorieTarget - totalCaloriesConsumed;

  const macroDist =
    {
      Balanced: { p: 30, c: 45, f: 25 },
      HighProtein: { p: 40, c: 35, f: 25 },
      Keto: { p: 25, c: 5, f: 70 },
      LowFat: { p: 25, c: 60, f: 15 },
    }[macroFocus] || { p: 30, c: 45, f: 25 };

  const targetProtein = Math.round((calorieTarget * (macroDist.p / 100)) / 4);
  const targetCarbs = Math.round((calorieTarget * (macroDist.c / 100)) / 4);
  const targetFats = Math.round((calorieTarget * (macroDist.f / 100)) / 9);

  // Recent unique meals for fast re-add
  const recentUnique = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (let i = meals.length - 1; i >= 0; i--) {
      const key = meals[i].name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(meals[i]);
      }
      if (out.length >= 4) break;
    }
    return out;
  }, [meals]);

  const filteredMeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return meals;
    return meals.filter((m) => m.name.toLowerCase().includes(q) || m.type.toLowerCase().includes(q));
  }, [meals, searchQuery]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-text-primary">Nutrition</h1>
          <p className="text-xs text-text-muted">Daily calories, macros, and meal log</p>
        </div>
      </div>

      {/* Compact Daily Summary Row */}
      <section className="border border-border rounded-lg bg-surface p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 items-center">
          <div>
            <span className="text-xs text-text-muted block">Calories remaining</span>
            <div className="flex items-baseline gap-1.5 mt-0.5 tabular-nums">
              <span className={`text-xl font-semibold ${caloriesRemaining < 0 ? 'text-danger' : 'text-text-primary'}`}>
                {caloriesRemaining}
              </span>
              <span className="text-xs text-text-muted">
                / {calorieTarget} kcal
              </span>
            </div>
            <ProgressBar
              value={totalCaloriesConsumed}
              max={calorieTarget}
              tone={caloriesRemaining < 0 ? 'danger' : 'accent'}
              className="mt-2"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5 tabular-nums">
              <span className="text-text-muted">Protein</span>
              <span className="font-medium text-text-primary">
                {totalProteinConsumed} / {targetProtein} g
              </span>
            </div>
            <ProgressBar value={totalProteinConsumed} max={targetProtein || 1} tone="accent" />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5 tabular-nums">
              <span className="text-text-muted">Carbs</span>
              <span className="font-medium text-text-primary">
                {totalCarbsConsumed} / {targetCarbs} g
              </span>
            </div>
            <ProgressBar value={totalCarbsConsumed} max={targetCarbs || 1} tone="success" />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1.5 tabular-nums">
              <span className="text-text-muted">Fat</span>
              <span className="font-medium text-text-primary">
                {totalFatsConsumed} / {targetFats} g
              </span>
            </div>
            <ProgressBar value={totalFatsConsumed} max={targetFats || 1} tone="warning" />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Fast Add + Targets */}
        <div className="lg:col-span-5 space-y-4">
          <section className="border border-border rounded-lg bg-surface p-4 space-y-4">
            <h2 className="text-sm font-semibold text-text-primary">Add meal</h2>

            <form onSubmit={handleAddMeal} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <Select
                  id="meal-type"
                  label="Group"
                  value={newMealType}
                  onChange={(e) => setNewMealType(e.target.value)}
                >
                  {MEAL_GROUPS.map((g) => (
                    <option key={g} value={g}>
                      {g === 'Snack' ? 'Snacks' : g}
                    </option>
                  ))}
                </Select>

                <Input
                  id="meal-cals"
                  label="Calories (quick add)"
                  type="number"
                  inputMode="numeric"
                  numeric
                  placeholder="350"
                  value={newMealCalories}
                  onChange={(e) => setNewMealCalories(e.target.value)}
                />
              </div>

              <Input
                id="meal-name"
                label="Item name (optional)"
                type="text"
                placeholder="Oatmeal with berries"
                value={newMealName}
                onChange={(e) => setNewMealName(e.target.value)}
              />

              <div className="grid grid-cols-3 gap-2">
                <Input
                  id="meal-protein"
                  label="Protein (g)"
                  type="number"
                  inputMode="numeric"
                  numeric
                  placeholder="0"
                  value={newMealProtein}
                  onChange={(e) => setNewMealProtein(e.target.value)}
                />
                <Input
                  id="meal-carbs"
                  label="Carbs (g)"
                  type="number"
                  inputMode="numeric"
                  numeric
                  placeholder="auto"
                  value={newMealCarbs}
                  onChange={(e) => setNewMealCarbs(e.target.value)}
                />
                <Input
                  id="meal-fats"
                  label="Fat (g)"
                  type="number"
                  inputMode="numeric"
                  numeric
                  placeholder="auto"
                  value={newMealFats}
                  onChange={(e) => setNewMealFats(e.target.value)}
                />
              </div>

              <Button type="submit" variant="primary" size="lg" className="w-full">
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                Add entry
              </Button>
            </form>

            {recentUnique.length > 0 && (
              <div className="pt-3 border-t border-border space-y-2">
                <span className="text-xs font-medium text-text-muted block">Recent</span>
                <div className="flex flex-wrap gap-1.5">
                  {recentUnique.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickRepeat(item)}
                      className="px-2.5 py-1 text-xs bg-surface-subtle border border-border rounded-md text-text-secondary hover:text-text-primary hover:border-border-strong transition-colors duration-150 tabular-nums cursor-pointer"
                    >
                      + {item.name} ({item.calories})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Daily Target Settings */}
          <section className="border border-border rounded-lg bg-surface p-4 space-y-3">
            <h2 className="text-sm font-semibold text-text-primary">Targets</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3">
              <Input
                id="target-cals"
                label="Daily calories (kcal)"
                type="number"
                inputMode="numeric"
                numeric
                min="1200"
                max="5000"
                step="50"
                value={calorieTarget}
                onChange={(e) => setCalorieTarget(parseInt(e.target.value, 10) || 2000)}
              />
              <Select
                id="diet-style"
                label="Diet style"
                value={dietType}
                onChange={(e) => setDietType(e.target.value)}
              >
                <option value="Standard">Standard</option>
                <option value="Vegetarian">Vegetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Keto">Ketogenic</option>
                <option value="Mediterranean">Mediterranean</option>
                <option value="Paleo">Paleo</option>
              </Select>
              <Select
                id="macro-focus"
                label="Macro split"
                value={macroFocus}
                onChange={(e) => setMacroFocus(e.target.value)}
              >
                <option value="Balanced">Balanced (30/45/25)</option>
                <option value="HighProtein">High protein (40/35/25)</option>
                <option value="Keto">Keto (25/5/70)</option>
                <option value="LowFat">Low fat (25/60/15)</option>
              </Select>
            </div>
            <div className="flex gap-2 pt-1">
              <Button variant="secondary" size="md" onClick={handleSaveSettings} className="flex-1">
                Save targets
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={handleGenerateMealPlan}
                disabled={aiLoading}
                className="flex-1"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                {aiLoading ? 'Generating...' : 'Suggest plan'}
              </Button>
            </div>
          </section>
        </div>

        {/* Right: Grouped Meal Log */}
        <div className="lg:col-span-7 space-y-4">
          <section className="border border-border rounded-lg bg-surface overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-text-primary">Today&apos;s log</h2>
              <div className="relative w-48">
                <Search className="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter items..."
                  className="w-full h-8 pl-8 pr-2.5 text-xs bg-background border border-border rounded-md text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            {meals.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  title="No meals logged today"
                  description="Use the form on the left to log calories and macros."
                />
              </div>
            ) : (
              <div className="divide-y divide-border">
                {MEAL_GROUPS.map((group) => {
                  const groupMeals = filteredMeals.filter((m) => m.type === group);
                  if (groupMeals.length === 0) return null;
                  const groupCals = groupMeals.reduce((s, m) => s + m.calories, 0);

                  return (
                    <div key={group}>
                      <div className="px-4 py-2 bg-surface-subtle flex items-center justify-between text-xs font-medium text-text-secondary">
                        <span>{group === 'Snack' ? 'Snacks' : group}</span>
                        <span className="tabular-nums">{groupCals} kcal</span>
                      </div>
                      <ul className="divide-y divide-border">
                        {groupMeals.map((meal) => (
                          <li
                            key={meal.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-surface-subtle/50 transition-colors duration-100"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-text-primary truncate">{meal.name}</p>
                              <p className="text-xs text-text-muted tabular-nums">
                                P {meal.protein}g · C {meal.carbs}g · F {meal.fats}g
                              </p>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-medium text-text-primary tabular-nums">
                                {meal.calories} kcal
                              </span>
                              <button
                                type="button"
                                onClick={() => handleDeleteMeal(meal.id)}
                                aria-label={`Delete ${meal.name}`}
                                className="p-1.5 rounded-md text-text-muted hover:text-danger hover:bg-danger-subtle transition-colors duration-150 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {aiError && (
            <div className="border border-danger/30 bg-danger-subtle rounded-lg p-3 flex items-center justify-between gap-3 text-xs text-danger">
              <span>{aiError}</span>
              <Button variant="secondary" size="sm" onClick={handleGenerateMealPlan}>
                <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Retry
              </Button>
            </div>
          )}

          {aiMealPlan && (
            <section className="border border-border rounded-lg bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <h3 className="text-sm font-semibold text-text-primary">Suggested meal plan</h3>
                <Button variant="ghost" size="sm" onClick={() => setAiMealPlan(null)}>
                  Clear
                </Button>
              </div>
              <div className="text-xs text-text-secondary leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                {aiMealPlan}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
