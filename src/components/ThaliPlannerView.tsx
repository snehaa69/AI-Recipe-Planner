import { useState, useEffect, useMemo } from 'react';
import {
  UtensilsCrossed,
  Loader2,
  Play,
  Pause,
  RotateCcw,
  Heart,
  Trash2,
  Clock,
  Flame,
  ChevronDown,
  ChevronUp,
  Plus,
  X,
  ShieldCheck,
  Users,
  Save,
  ShoppingBasket,
  Check,
  Timer,
  Eye,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import { RecipeVisual } from './RecipeVisual';
import {
  STAGE_IMAGES,
  resolveStageVisual,
  scaleIngredientQuantity,
  buildCombinedShoppingList,
} from '../lib/stageVisuals';
import type { Thali, ThaliDish, User } from '../types';

const THALI_TYPES = [
  'Karnataka Thali',
  'Andhra Thali',
  'Tamil Nadu Thali',
  'Kerala Thali',
  'North Indian Thali',
  'Punjabi Thali',
  'Gujarati Thali',
  'Maharashtrian Thali',
  'Rajasthani Thali',
  'Bengali Thali',
  'Healthy Diet',
  'Budget-Friendly',
  'Vegetarian',
  'Non-Vegetarian',
] as const;

interface ThaliPlannerViewProps {
  user: User;
  selectedLanguage: string;
  onStartDishCooking: (thali: Thali, dish: ThaliDish) => void;
  onStartEntireThaliCooking: (thali: Thali) => void;
}

export function ThaliPlannerView({
  user,
  selectedLanguage,
  onStartDishCooking,
  onStartEntireThaliCooking,
}: ThaliPlannerViewProps) {
  const [thalis, setThalis] = useState<Thali[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Generator controls
  const [thaliType, setThaliType] = useState<string>('Karnataka Thali');
  const [dietPreference, setDietPreference] = useState<'Vegetarian' | 'Non-Vegetarian' | 'Vegan' | 'Jain'>(
    (['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Jain'].includes(user.dietary_preference)
      ? user.dietary_preference
      : 'Vegetarian') as 'Vegetarian' | 'Non-Vegetarian' | 'Vegan' | 'Jain'
  );
  const [budget, setBudget] = useState<'Budget' | 'Moderate' | 'Premium'>(user.budget_tier || 'Moderate');
  const [servings, setServings] = useState(user.family_size || 2);
  const [language, setLanguage] = useState(selectedLanguage || user.preferred_language || 'English');

  // Dynamic serving scaler for active Thali
  const [scalePeople, setScalePeople] = useState<number>(2);
  const [checkedShopItems, setCheckedShopItems] = useState<Set<string>>(new Set());
  const [showShoppingList, setShowShoppingList] = useState(true);
  const [showSchedule, setShowSchedule] = useState(true);

  // Expanded dishes, customization inputs & individual dish timers
  const [expandedDishes, setExpandedDishes] = useState<Set<string>>(new Set());
  const [newIngredientMap, setNewIngredientMap] = useState<Record<string, string>>({});
  const [dishTimers, setDishTimers] = useState<Record<string, { seconds: number; running: boolean }>>({});

  useEffect(() => {
    setLanguage(selectedLanguage);
  }, [selectedLanguage]);

  const loadThalis = async (selectId?: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ thalis: Thali[] }>('/api/thalis');
      setThalis(res.thalis);
      if (selectId) {
        setActiveId(selectId);
      } else if (res.thalis.length > 0) {
        setActiveId((prev) => (prev && res.thalis.some((t) => t.id === prev) ? prev : res.thalis[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Thalis.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThalis();
  }, []);

  const activeThali = useMemo(
    () => thalis.find((t) => t.id === activeId) || thalis[0] || null,
    [thalis, activeId]
  );

  // Sync live scaler when switching active Thali
  useEffect(() => {
    if (activeThali) {
      setScalePeople(activeThali.servings || 2);
      setCheckedShopItems(new Set());
    }
  }, [activeThali?.id, activeThali?.servings]);

  // Tick individual dish timers
  useEffect(() => {
    const anyRunning = Object.values(dishTimers).some((t) => t.running);
    if (!anyRunning) return;
    const id = setInterval(() => {
      setDishTimers((prev) => {
        const next: typeof prev = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v.running && v.seconds > 1) {
            next[k] = { seconds: v.seconds - 1, running: true };
          } else if (v.running && v.seconds <= 1) {
            next[k] = { seconds: 0, running: false };
          } else {
            next[k] = v;
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [dishTimers]);

  const scaleRatio = activeThali ? scalePeople / Math.max(1, activeThali.servings || 2) : 1;

  const combinedShopping = useMemo(() => {
    if (!activeThali) return [];
    return buildCombinedShoppingList(activeThali.dishes, scaleRatio);
  }, [activeThali, scaleRatio]);

  const shoppingByCategory = useMemo(() => {
    const map = new Map<string, typeof combinedShopping>();
    for (const item of combinedShopping) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push(item);
    }
    return Array.from(map.entries());
  }, [combinedShopping]);

  const totals = useMemo(() => {
    if (!activeThali) return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    return activeThali.dishes.reduce(
      (acc, d) => ({
        calories: acc.calories + Math.round(Number(d.calories || 0)),
        protein: +(acc.protein + Number(d.protein_g || 0)).toFixed(1),
        carbs: +(acc.carbs + Number(d.carbs_g || 0)).toFixed(1),
        fat: +(acc.fat + Number(d.fat_g || 0)).toFixed(1),
        fiber: +(acc.fiber + Number(d.fiber_g || 0)).toFixed(1),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
  }, [activeThali]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const toggleDishTimer = (dish: ThaliDish) => {
    setDishTimers((prev) => {
      const current = prev[dish.id] || { seconds: Math.max(1, dish.cook_time_min || 10) * 60, running: false };
      return {
        ...prev,
        [dish.id]: { seconds: current.seconds, running: !current.running },
      };
    });
  };

  const resetDishTimer = (dish: ThaliDish) => {
    setDishTimers((prev) => ({
      ...prev,
      [dish.id]: { seconds: Math.max(1, dish.cook_time_min || 10) * 60, running: false },
    }));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ thali: Thali }>('/api/thalis/generate', {
        method: 'POST',
        body: JSON.stringify({
          thaliType,
          dietPreference: thaliType === 'Non-Vegetarian' ? 'Non-Vegetarian' : dietPreference,
          language,
          budget: thaliType === 'Budget-Friendly' ? 'Budget' : budget,
          servings,
        }),
      });
      setThalis((prev) => [res.thali, ...prev]);
      setActiveId(res.thali.id);
      if (res.thali.dishes[0]) {
        setExpandedDishes(new Set([res.thali.dishes[0].id]));
      }
      setNotice(`Created "${res.thali.title}" with ${res.thali.dishes.length} from-scratch dish tutorials.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate complete Thali.');
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleFavorite = async (thaliId: string) => {
    try {
      const res = await apiRequest<{ is_favorite: boolean }>(`/api/thalis/${thaliId}/favorite`, {
        method: 'POST',
      });
      setThalis((prev) => prev.map((t) => (t.id === thaliId ? { ...t, is_favorite: res.is_favorite } : t)));
    } catch {
      // Ignore
    }
  };

  const handleDelete = async (thaliId: string) => {
    try {
      await apiRequest(`/api/thalis/${thaliId}`, { method: 'DELETE' });
      const remaining = thalis.filter((t) => t.id !== thaliId);
      setThalis(remaining);
      setActiveId(remaining[0]?.id || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete Thali.');
    }
  };

  const persistDishes = async (updatedDishes: ThaliDish[]) => {
    if (!activeThali) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ thali: Thali; cloned: boolean }>(`/api/thalis/${activeThali.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: activeThali.title,
          dishes: updatedDishes,
          schedule: activeThali.schedule,
        }),
      });
      if (res.cloned) {
        setThalis((prev) => [res.thali, ...prev]);
        setActiveId(res.thali.id);
        setNotice('Saved your customized copy to My Complete Thalis.');
      } else {
        setThalis((prev) => prev.map((t) => (t.id === res.thali.id ? res.thali : t)));
        setNotice('Customization saved.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save customization.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveDish = (dishId: string) => {
    if (!activeThali || activeThali.dishes.length <= 1) return;
    persistDishes(activeThali.dishes.filter((d) => d.id !== dishId));
  };

  const handleRemoveIngredient = (dishId: string, ingIdx: number) => {
    if (!activeThali) return;
    persistDishes(
      activeThali.dishes.map((d) =>
        d.id === dishId ? { ...d, ingredients: d.ingredients.filter((_, i) => i !== ingIdx) } : d
      )
    );
  };

  const handleAddIngredient = (dishId: string) => {
    if (!activeThali) return;
    const val = (newIngredientMap[dishId] || '').trim();
    if (!val) return;
    setNewIngredientMap((prev) => ({ ...prev, [dishId]: '' }));
    persistDishes(
      activeThali.dishes.map((d) =>
        d.id === dishId ? { ...d, ingredients: [...d.ingredients, val] } : d
      )
    );
  };

  const toggleDishExpand = (dishId: string) => {
    setExpandedDishes((prev) => {
      const next = new Set(prev);
      if (next.has(dishId)) next.delete(dishId);
      else next.add(dishId);
      return next;
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E3DFD3] pb-5">
        <div>
          <p className="text-xs font-medium text-[#2D6A4F] mb-1">
            Complete Meal Cooking System · Raw Ingredients to Plated Thali
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
            My Complete Thali
          </h1>
          <p className="text-sm text-[#4F5A51] mt-1 max-w-2xl">
            Scale portions for your family, shop from one combined list, follow from-scratch stage tutorials with individual timers, and plate every dish neatly.
          </p>
        </div>
      </div>

      {/* Generator Card */}
      <form
        onSubmit={handleGenerate}
        className="bg-white border border-[#E3DFD3] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold text-[#1C241E] flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-[#C85116]" />
            <span>Create a new regional Thali</span>
          </h2>
          {saving && (
            <span className="text-xs text-[#2D6A4F] flex items-center gap-1">
              <Save className="w-3.5 h-3.5" />
              Saving changes…
            </span>
          )}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-[#4F5A51] mb-1">Thali type</label>
            <select
              value={thaliType}
              onChange={(e) => setThaliType(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
            >
              {THALI_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4F5A51] mb-1">Diet preference</label>
            <select
              value={thaliType === 'Non-Vegetarian' ? 'Non-Vegetarian' : dietPreference}
              disabled={thaliType === 'Non-Vegetarian'}
              onChange={(e) => setDietPreference(e.target.value as 'Vegetarian' | 'Non-Vegetarian' | 'Vegan' | 'Jain')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] disabled:opacity-60 focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="Vegetarian">Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Jain">Jain (No onion/garlic)</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4F5A51] mb-1">Budget</label>
            <select
              value={thaliType === 'Budget-Friendly' ? 'Budget' : budget}
              disabled={thaliType === 'Budget-Friendly'}
              onChange={(e) => setBudget(e.target.value as 'Budget' | 'Moderate' | 'Premium')}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] disabled:opacity-60 focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="Budget">Budget-friendly</option>
              <option value="Moderate">Moderate</option>
              <option value="Premium">Festive / Premium</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4F5A51] mb-1">Servings</label>
            <input
              type="number"
              min={1}
              max={16}
              value={servings}
              onChange={(e) => setServings(Math.max(1, Math.min(16, Number(e.target.value) || 2)))}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] font-mono focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4F5A51] mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.label} ({l.native})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#6B756D]">
            Every dish is generated from raw ingredients with flame levels, stage cues, and a safe cooking schedule.
          </p>
          <button
            type="submit"
            disabled={generating}
            className="px-5 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <UtensilsCrossed className="w-4 h-4" />}
            <span>{generating ? 'Building your Thali…' : 'Generate Complete Thali'}</span>
          </button>
        </div>

        {error && (
          <p className="text-xs text-[#9B3409] bg-[#FDF2EE] border border-[#F0C8B8] rounded-lg px-3.5 py-2.5">
            {error}
          </p>
        )}
        {notice && (
          <p className="text-xs text-[#1E4D38] bg-[#E8F1E8] border border-[#CBE0CC] rounded-lg px-3.5 py-2.5">
            {notice}
          </p>
        )}
      </form>

      {/* Main Content */}
      {loading ? (
        <div className="py-12 flex items-center justify-center text-sm text-[#4F5A51] gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
          <span>Loading your Thalis…</span>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Saved Thalis Sidebar */}
          <aside className="lg:col-span-3 space-y-2.5">
            <h3 className="font-display text-base font-semibold text-[#1C241E] px-1">
              Saved & starter Thalis ({thalis.length})
            </h3>
            {thalis.map((t) => {
              const isActive = activeThali?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveId(t.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-[#E8F1E8] border-[#2D6A4F]/50 text-[#1C241E]'
                      : 'bg-white border-[#E3DFD3] text-[#4F5A51] hover:bg-[#F4F2EA]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#1C241E] line-clamp-1">{t.title}</p>
                  <p className="text-xs text-[#6B756D] mt-0.5 tabular-nums">
                    {t.thali_type} · {t.dishes.length} dishes
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Active Thali Detail */}
          {activeThali && (
            <div className="lg:col-span-9 space-y-6">
              {/* Hero Summary + Live Scaler */}
              <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
                <div className="grid md:grid-cols-12">
                  <div className="md:col-span-5 h-56 md:h-auto bg-[#E8F1E8] relative">
                    <img
                      src={STAGE_IMAGES.thaliPlate}
                      alt={activeThali.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-[#2D6A4F]">
                        {activeThali.thali_type} · {activeThali.diet_preference} · {activeThali.budget_level}
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C241E] mt-1">
                        {activeThali.title}
                      </h2>
                      <p className="text-sm text-[#4F5A51] mt-2 leading-relaxed">
                        {activeThali.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4F5A51] tabular-nums border-y border-[#EAE6DA] py-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          Prep {activeThali.total_prep_min}m · Cook {activeThali.total_cook_min}m
                        </span>
                        <span>
                          Est. {totals.calories} kcal · {totals.protein}g P
                        </span>
                      </div>
                      <label className="flex items-center gap-2 font-medium text-[#1C241E]">
                        <Users className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        <span>Scale for:</span>
                        <select
                          value={scalePeople}
                          onChange={(e) => setScalePeople(Number(e.target.value))}
                          className="px-2 py-1 rounded-md bg-[#FAF8F2] border border-[#E3DFD3] font-mono text-xs"
                        >
                          {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                            <option key={n} value={n}>{n} {n === 1 ? 'person' : 'people'}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onStartEntireThaliCooking(activeThali)}
                        className="px-4 py-2.5 rounded-xl bg-[#1E4D38] hover:bg-[#163A2A] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                        <span>START COMPLETE THALI</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleFavorite(activeThali.id)}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
                          activeThali.is_favorite
                            ? 'bg-[#FBECE3] border-[#E7B69B] text-[#AE430E]'
                            : 'bg-white border-[#E3DFD3] text-[#1C241E] hover:bg-[#FAF8F2]'
                        }`}
                      >
                        <Heart className="w-3.5 h-3.5" fill={activeThali.is_favorite ? 'currentColor' : 'none'} />
                        <span>{activeThali.is_favorite ? 'Saved' : 'Save Thali'}</span>
                      </button>

                      {activeThali.is_owner && (
                        <button
                          type="button"
                          onClick={() => handleDelete(activeThali.id)}
                          aria-label="Delete Thali"
                          className="p-2.5 rounded-xl bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-[#9B3409]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Combined Scaled Shopping List */}
              <div className="bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#1C241E] flex items-center gap-2">
                      <ShoppingBasket className="w-5 h-5 text-[#2D6A4F]" />
                      <span>Combined shopping list ({scalePeople} {scalePeople === 1 ? 'person' : 'people'})</span>
                    </h3>
                    <p className="text-xs text-[#6B756D] mt-0.5">
                      Automatically calculated from every dish in this Thali · {checkedShopItems.size}/{combinedShopping.length} checked
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowShoppingList((s) => !s)}
                    className="text-xs font-medium text-[#1E4D38] flex items-center gap-1"
                  >
                    {showShoppingList ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    <span>{showShoppingList ? 'Hide list' : 'Show list'}</span>
                  </button>
                </div>

                {showShoppingList && (
                  <div className="grid sm:grid-cols-2 gap-5 pt-2">
                    {shoppingByCategory.map(([cat, items]) => (
                      <div key={cat} className="space-y-2">
                        <h4 className="text-xs font-semibold text-[#1E4D38] border-b border-[#EAE6DA] pb-1">
                          {cat}
                        </h4>
                        <ul className="space-y-1.5">
                          {items.map((entry, idx) => {
                            const key = `${cat}-${idx}-${entry.item}`;
                            const done = checkedShopItems.has(key);
                            return (
                              <li key={key}>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCheckedShopItems((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(key)) next.delete(key);
                                      else next.add(key);
                                      return next;
                                    })
                                  }
                                  className="w-full flex items-start gap-2 text-left text-xs py-0.5"
                                >
                                  <span
                                    className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                                      done ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white' : 'border-[#C8C3B3] bg-white'
                                    }`}
                                  >
                                    {done && <Check className="w-2.5 h-2.5" />}
                                  </span>
                                  <span className={done ? 'line-through text-[#6B756D]' : 'text-[#1C241E]'}>
                                    {entry.item}
                                    <span className="text-[#6B756D] ml-1">({entry.sources.join(', ')})</span>
                                  </span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Intelligent Ordered Cooking Schedule */}
              <div className="bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-semibold text-[#1C241E]">
                      Complete Thali cooking schedule
                    </h3>
                    <p className="text-xs text-[#4F5A51] flex items-center gap-1.5 mt-0.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      <span>Safe sequential & off-heat parallel steps — never leave an active gas stove unattended.</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSchedule((s) => !s)}
                    className="text-xs font-medium text-[#1E4D38] flex items-center gap-1"
                  >
                    {showSchedule ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    <span>{showSchedule ? 'Hide schedule' : 'Show schedule'}</span>
                  </button>
                </div>

                {showSchedule && (
                  <ol className="divide-y divide-[#EAE6DA]">
                    {activeThali.schedule.map((step) => (
                      <li key={step.step_number} className="py-3.5 grid sm:grid-cols-12 gap-2 text-sm">
                        <div className="sm:col-span-3">
                          <p className="font-mono text-xs font-medium text-[#C85116] tabular-nums">
                            {String(step.step_number).padStart(2, '0')} · {step.duration_min} min
                          </p>
                          <p className="font-semibold text-[#1C241E] text-sm">{step.dish_name}</p>
                          <p className="text-[11px] text-[#6B756D]">
                            {step.phase} · {step.mode} · {step.flame}
                          </p>
                        </div>
                        <div className="sm:col-span-9 space-y-1">
                          <p className="text-sm text-[#1C241E] leading-relaxed">{step.instruction}</p>
                          <p className="text-xs text-[#1E4D38]">Safety: {step.safety_note}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>

              {/* Individual Dish Cards with Timers & Stage Visuals */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-[#1C241E]">
                    Individual dish tutorials ({activeThali.dishes.length})
                  </h3>
                  <span className="text-xs text-[#6B756D]">
                    Quantities scaled for {scalePeople} {scalePeople === 1 ? 'person' : 'people'}
                  </span>
                </div>

                {activeThali.dishes.map((dish) => {
                  const isOpen = expandedDishes.has(dish.id);
                  const timer = dishTimers[dish.id] || {
                    seconds: Math.max(1, dish.cook_time_min || 10) * 60,
                    running: false,
                  };
                  return (
                    <div key={dish.id} className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
                      <div className="p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#E8F1E8] shrink-0">
                            <RecipeVisual
                              src={dish.image_url || ''}
                              alt={dish.title}
                              dietType={activeThali.diet_preference}
                              cuisine={dish.role}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-[#2D6A4F]">
                              {dish.role} · {dish.difficulty} · {dish.flame_level}
                            </p>
                            <h4 className="font-display text-lg font-semibold text-[#1C241E] truncate">
                              {dish.title}
                            </h4>
                            <p className="text-xs text-[#6B756D] tabular-nums mt-0.5">
                              Prep {dish.prep_time_min}m · Cook {dish.cook_time_min}m · {dish.calories} kcal · {dish.protein_g}g protein
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {/* Built-in individual dish timer */}
                          <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]">
                            <Timer className="w-3.5 h-3.5 text-[#C85116]" />
                            <span className="font-mono text-xs text-[#1C241E] tabular-nums w-11">
                              {formatTimer(timer.seconds)}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleDishTimer(dish)}
                              aria-label={timer.running ? `Pause ${dish.title} timer` : `Start ${dish.title} timer`}
                              className="p-0.5 text-[#1E4D38] hover:opacity-75"
                            >
                              {timer.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => resetDishTimer(dish)}
                              aria-label={`Reset ${dish.title} timer`}
                              className="p-0.5 text-[#6B756D] hover:text-[#1C241E]"
                            >
                              <RotateCcw className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onStartDishCooking(activeThali, dish)}
                            className="px-3.5 py-2 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Play className="w-3.5 h-3.5" fill="currentColor" />
                            <span>START COOKING</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleDishExpand(dish.id)}
                            className="px-3 py-2 rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] hover:bg-[#E8F1E8] text-xs font-medium text-[#1C241E] flex items-center gap-1"
                          >
                            <span>{isOpen ? 'Less' : 'Full tutorial'}</span>
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                          {activeThali.dishes.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveDish(dish.id)}
                              title="Remove dish from Thali"
                              aria-label={`Remove ${dish.title}`}
                              className="p-2 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-[#9B3409]"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="px-5 pb-6 pt-4 border-t border-[#EAE6DA] space-y-5 bg-[#FAF8F2]/50">
                          <div className="grid md:grid-cols-12 gap-6">
                            {/* Editable Scaled Ingredients & Equipment */}
                            <div className="md:col-span-5 space-y-4">
                              <div>
                                <h5 className="text-xs font-semibold text-[#1C241E] mb-2">
                                  Ingredients for {scalePeople} (click × to remove)
                                </h5>
                                <ul className="space-y-1.5 text-xs text-[#1C241E]">
                                  {dish.ingredients.map((ing, idx) => (
                                    <li
                                      key={idx}
                                      className="flex items-start justify-between gap-2 pb-1.5 border-b border-[#EAE6DA]"
                                    >
                                      <span>{scaleIngredientQuantity(ing, scaleRatio)}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveIngredient(dish.id, idx)}
                                        aria-label={`Remove ${ing}`}
                                        className="text-[#9B3409] hover:opacity-70 shrink-0"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                                <div className="flex items-center gap-1.5 mt-2.5">
                                  <input
                                    type="text"
                                    value={newIngredientMap[dish.id] || ''}
                                    onChange={(e) =>
                                      setNewIngredientMap((prev) => ({ ...prev, [dish.id]: e.target.value }))
                                    }
                                    placeholder="Add ingredient or swap…"
                                    className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleAddIngredient(dish.id)}
                                    className="px-2.5 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-xs font-medium text-[#1E4D38] flex items-center gap-1"
                                  >
                                    <Plus className="w-3 h-3" />
                                    Add
                                  </button>
                                </div>
                              </div>

                              <div>
                                <h5 className="text-xs font-semibold text-[#1C241E] mb-1">
                                  Equipment needed
                                </h5>
                                <p className="text-xs text-[#4F5A51] leading-relaxed">
                                  {dish.equipment.join(' · ')}
                                </p>
                              </div>
                            </div>

                            {/* Stage-Matched Visual Steps */}
                            <div className="md:col-span-7 space-y-3">
                              <h5 className="text-xs font-semibold text-[#1C241E]">
                                From-scratch step-by-step instructions
                              </h5>
                              <ol className="space-y-3">
                                {dish.steps.map((st, sIdx) => {
                                  const visual = resolveStageVisual(st.title, st.instruction, st.stage_type, dish.image_url);
                                  return (
                                    <li key={sIdx} className="bg-white border border-[#E3DFD3] rounded-xl overflow-hidden">
                                      <div className="grid sm:grid-cols-12">
                                        <div className="sm:col-span-4 h-28 sm:h-auto bg-[#E8F1E8]">
                                          <img
                                            src={visual.image}
                                            alt={visual.label}
                                            className="w-full h-full object-cover"
                                          />
                                        </div>
                                        <div className="sm:col-span-8 p-3.5 space-y-1">
                                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                                            <p className="text-xs font-semibold text-[#1C241E]">
                                              <span className="font-mono text-[#C85116] mr-1.5 tabular-nums">
                                                {sIdx + 1}.
                                              </span>
                                              {st.title}
                                            </p>
                                            <span className="text-[11px] font-mono text-[#6B756D] tabular-nums flex items-center gap-1">
                                              <Flame className="w-3 h-3 text-[#C85116]" />
                                              {st.flame} · {st.duration_min}m
                                            </span>
                                          </div>
                                          <p className="text-xs text-[#1C241E] leading-relaxed">{st.instruction}</p>
                                          <p className="text-[11px] text-[#1E4D38] flex items-start gap-1">
                                            <Eye className="w-3 h-3 shrink-0 mt-0.5" />
                                            <span>{st.what_you_see || visual.caption}</span>
                                          </p>
                                          <p className="text-[11px] text-[#2D6A4F]">Done when: {st.done_cue}</p>
                                        </div>
                                      </div>
                                    </li>
                                  );
                                })}
                              </ol>
                            </div>
                          </div>

                          <div className="grid sm:grid-cols-3 gap-4 pt-3 border-t border-[#E3DFD3] text-xs">
                            <div>
                              <p className="font-semibold text-[#1E4D38] mb-0.5">Cooking tips</p>
                              <p className="text-[#4F5A51] leading-relaxed">{dish.cooking_tips}</p>
                            </div>
                            <div>
                              <p className="font-semibold text-[#9B3409] mb-0.5">Common mistakes</p>
                              <p className="text-[#4F5A51] leading-relaxed">{dish.common_mistakes}</p>
                            </div>
                            <div>
                              <p className="font-semibold text-[#1C241E] mb-0.5">Ready indicator</p>
                              <p className="text-[#4F5A51] leading-relaxed">{dish.ready_cue}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Final Serving & Presentation Guide */}
              <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden grid md:grid-cols-12">
                <div className="md:col-span-5 h-52 md:h-auto bg-[#E8F1E8]">
                  <img
                    src={STAGE_IMAGES.thaliPlate}
                    alt="Traditional Thali serving and presentation layout"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="md:col-span-7 p-6 space-y-2.5 flex flex-col justify-center">
                  <p className="text-xs font-medium text-[#2D6A4F]">Final step · Serving & presentation</p>
                  <h3 className="font-display text-xl font-semibold text-[#1C241E]">
                    How to arrange and serve your Thali
                  </h3>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">
                    {activeThali.presentation_guide ||
                      'Arrange warm rice or flatbread at the center of a clean wide steel plate. Place warm curries, dal, and rasam in small bowls along the upper rim, cool curd and chutney on the right, pickle on the lower left, crisp papad on the side right before serving, and the sweet dessert at the bottom center.'}
                  </p>
                </div>
              </div>

              <p className="text-[11px] text-[#6B756D]">
                All nutrition numbers are estimated per serving for meal planning and are not medical advice.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
