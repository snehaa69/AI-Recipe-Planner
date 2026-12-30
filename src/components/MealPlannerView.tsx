import React, { useState, useEffect } from 'react';
import { CalendarDays, Loader2, Trash2, Download, Save, ShoppingBasket, Check } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import { exportShoppingListPdf } from '../lib/pdfExport';
import type { MealPlan, MealPlanDay, ShoppingItem, User } from '../types';

interface MealPlannerViewProps {
  user: User;
  selectedLanguage: string;
}

export function MealPlannerView({ user, selectedLanguage }: MealPlannerViewProps) {
  const [plans, setPlans] = useState<MealPlan[]>([]);
  const [activePlan, setActivePlan] = useState<MealPlan | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showShopping, setShowShopping] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [planType, setPlanType] = useState<'daily' | 'weekly'>('weekly');
  const [budget, setBudget] = useState<'Budget' | 'Moderate' | 'Premium'>(user.budget_tier || 'Moderate');
  const [dietPreference, setDietPreference] = useState(user.dietary_preference || 'Vegetarian');
  const [healthGoal, setHealthGoal] = useState(user.health_goal || 'Balanced Eating');
  const [familySize, setFamilySize] = useState(user.family_size || 2);
  const [availableIngredients, setAvailableIngredients] = useState('');
  const [language, setLanguage] = useState(selectedLanguage || user.preferred_language || 'English');

  const fetchPlans = async () => {
    setLoadingList(true);
    try {
      const res = await apiRequest<{ mealPlans: MealPlan[] }>('/api/meal-plans');
      setPlans(res.mealPlans);
      if (res.mealPlans.length > 0 && !activePlan) {
        setActivePlan(res.mealPlans[0]);
      }
    } catch {
      // Quietly handle
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    setGenerating(true);
    try {
      const res = await apiRequest<{ mealPlan: MealPlan }>('/api/meal-plans/generate', {
        method: 'POST',
        body: JSON.stringify({
          planType,
          budget,
          dietPreference,
          healthGoal,
          familySize,
          availableIngredients,
          language,
        }),
      });
      setPlans((prev) => [res.mealPlan, ...prev]);
      setActivePlan(res.mealPlan);
      setShowShopping(false);
      setStatusMsg('Meal plan created and saved to your account.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate meal plan.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSlotChange = (
    dayIdx: number,
    slotKey: 'breakfast' | 'lunch' | 'snack' | 'dinner',
    newName: string
  ) => {
    if (!activePlan) return;
    const nextDays: MealPlanDay[] = activePlan.plan.days.map((d, idx) =>
      idx === dayIdx ? { ...d, [slotKey]: { ...d[slotKey], name: newName } } : d
    );
    setActivePlan({ ...activePlan, plan: { ...activePlan.plan, days: nextDays } });
  };

  const handleToggleShopping = (idx: number) => {
    if (!activePlan) return;
    const nextList: ShoppingItem[] = activePlan.shopping_list.map((it, i) =>
      i === idx ? { ...it, checked: !it.checked } : it
    );
    setActivePlan({ ...activePlan, shopping_list: nextList });
  };

  const handleSaveChanges = async () => {
    if (!activePlan) return;
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ mealPlan: MealPlan }>(`/api/meal-plans/${activePlan.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: activePlan.title,
          plan: activePlan.plan,
          shopping_list: activePlan.shopping_list,
        }),
      });
      setActivePlan(res.mealPlan);
      setPlans((prev) => prev.map((p) => (p.id === res.mealPlan.id ? res.mealPlan : p)));
      setStatusMsg('Changes saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/meal-plans/${id}`, { method: 'DELETE' });
      const next = plans.filter((p) => p.id !== id);
      setPlans(next);
      setActivePlan(next[0] || null);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1C241E]">Smart Meal Planner</h1>
        <p className="mt-1.5 text-sm text-[#4F5A51]">
          Build personalized daily or weekly plans for breakfast, lunch, evening snacks, and dinner with an automatic shopping list.
        </p>
      </div>

      {/* Generator Form */}
      <form onSubmit={handleGenerate} className="bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-5">
        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="px-4 py-3 rounded-lg bg-[#E8F1E8] border border-[#C6DEC8] text-sm text-[#1E4D38]">
            {statusMsg}
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Plan duration</label>
            <div className="flex items-center gap-1 p-1 bg-[#FAF8F2] border border-[#E3DFD3] rounded-lg">
              {(['daily', 'weekly'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setPlanType(t)}
                  className={`flex-1 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                    planType === t ? 'bg-[#1E4D38] text-white' : 'text-[#4F5A51]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Diet preference</label>
            <select
              value={dietPreference}
              onChange={(e) => setDietPreference(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Jain">Jain</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Budget</label>
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value as 'Budget' | 'Moderate' | 'Premium')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Budget">Budget</option>
              <option value="Moderate">Moderate</option>
              <option value="Premium">Premium</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Family members</label>
            <input
              type="number"
              min={1}
              max={16}
              value={familySize}
              onChange={(e) => setFamilySize(Number(e.target.value) || 2)}
              className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Health goal</label>
            <input
              type="text"
              value={healthGoal}
              onChange={(e) => setHealthGoal(e.target.value)}
              placeholder="e.g. High protein, weight balance"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Available ingredients (optional)</label>
            <input
              type="text"
              value={availableIngredients}
              onChange={(e) => setAvailableIngredients(e.target.value)}
              placeholder="e.g. Rice, toor dal, spinach, potatoes, curd"
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={generating}
            className="px-5 py-2.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Building plan…</span>
              </>
            ) : (
              <>
                <CalendarDays className="w-4 h-4" />
                <span>Generate meal plan</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Saved Plans Selector + Active View */}
      {!loadingList && plans.length > 0 && activePlan && (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-3 space-y-2">
            <p className="text-xs font-medium text-[#6B756D] px-1">Saved plans</p>
            {plans.map((p) => (
              <div
                key={p.id}
                onClick={() => setActivePlan(p)}
                className={`p-3.5 rounded-xl border cursor-pointer transition-colors flex items-center justify-between gap-2 ${
                  activePlan.id === p.id
                    ? 'bg-[#E8F1E8] border-[#BBD6BE] text-[#1E4D38]'
                    : 'bg-white border-[#E3DFD3] hover:border-[#2D6A4F]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{p.title}</p>
                  <p className="text-xs text-[#6B756D] mt-0.5 capitalize">
                    {p.plan_type} · {p.diet_preference}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  aria-label="Delete meal plan"
                  className="p-1 rounded hover:bg-[#FDF2EE] text-[#9B3409]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="xl:col-span-9 bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F4F2EA] border-b border-[#E3DFD3] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1C241E]">{activePlan.title}</h2>
                <p className="text-xs text-[#4F5A51] mt-0.5">
                  {activePlan.diet_preference} · {activePlan.budget} · {activePlan.family_size} members · {activePlan.health_goal}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowShopping(!showShopping)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border flex items-center gap-1.5 whitespace-nowrap ${
                    showShopping
                      ? 'bg-[#1E4D38] text-white border-[#1E4D38]'
                      : 'bg-white text-[#1C241E] border-[#E3DFD3]'
                  }`}
                >
                  <ShoppingBasket className="w-3.5 h-3.5" />
                  <span>Shopping list ({activePlan.shopping_list.length})</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveChanges}
                  disabled={saving}
                  className="px-3 py-1.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving…' : 'Save edits'}</span>
                </button>
              </div>
            </div>

            {showShopping ? (
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-[#4F5A51]">
                    Check items off as you shop, then save edits or export as a printable PDF.
                  </p>
                  <button
                    type="button"
                    onClick={() => exportShoppingListPdf(activePlan.title, activePlan.shopping_list)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FAF8F2] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                </div>
                <div className="divide-y divide-[#F0ECE0]">
                  {activePlan.shopping_list.map((entry, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleToggleShopping(idx)}
                      className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-[#FAF8F2] px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                            entry.checked
                              ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                              : 'border-[#C8C3B3] bg-white'
                          }`}
                        >
                          {entry.checked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span className={`text-sm ${entry.checked ? 'line-through text-[#6B756D]' : 'text-[#1C241E]'}`}>
                          {entry.item}
                        </span>
                      </div>
                      <span className="text-xs text-[#6B756D] tabular-nums whitespace-nowrap">
                        {entry.quantity} · {entry.category}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="bg-[#FAF8F2] border-b border-[#E3DFD3] text-xs text-[#4F5A51]">
                    <tr>
                      <th className="py-3 px-4 font-medium w-28">Day</th>
                      <th className="py-3 px-4 font-medium">Breakfast</th>
                      <th className="py-3 px-4 font-medium">Lunch</th>
                      <th className="py-3 px-4 font-medium">Evening Snack</th>
                      <th className="py-3 px-4 font-medium">Dinner</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0ECE0]">
                    {activePlan.plan.days.map((day, dIdx) => (
                      <tr key={dIdx} className="align-top">
                        <td className="py-3.5 px-4 font-medium text-[#1E4D38] whitespace-nowrap">
                          {day.day}
                        </td>
                        {(['breakfast', 'lunch', 'snack', 'dinner'] as const).map((slotKey) => (
                          <td key={slotKey} className="py-3 px-3 min-w-[180px]">
                            <input
                              type="text"
                              value={day[slotKey].name}
                              onChange={(e) => handleSlotChange(dIdx, slotKey, e.target.value)}
                              className="w-full text-xs font-medium text-[#1C241E] bg-transparent border border-transparent hover:border-[#E3DFD3] focus:border-[#2D6A4F] focus:bg-white rounded px-1.5 py-1 focus:outline-none"
                            />
                            <p className="px-1.5 mt-1 text-[11px] text-[#6B756D] tabular-nums">
                              {day[slotKey].calories} kcal · {day[slotKey].time_min} min
                            </p>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
