import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search,
  Heart,
  ChefHat,
  Clock,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { getLanguageGreeting } from '../lib/languages';
import { RecipeVisual } from './RecipeVisual';
import { DashboardChatbot } from './DashboardChatbot';
import { LearnFromZeroSection } from './LearnFromZeroSection';
import type { AppTab, Recipe, User } from '../types';

interface DashboardViewProps {
  user: User;
  selectedLanguage: string;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onNavigate: (tab: AppTab) => void;
  onOpenRecipe: (recipe: Recipe) => void;
  onStartCooking: (recipe: Recipe) => void;
  refreshKey: number;
  chatFocusTick: number;
  searchFocusTick: number;
}

interface DashboardSummary {
  stats: {
    favorites: number;
    generatedRecipes: number;
    mealPlans: number;
    knowledgeDocs: number;
  };
  todayMacros: {
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  };
  recentConversations: Array<{
    id: string;
    title: string;
    language: string;
    updated_at: string;
  }>;
}

export function DashboardView({
  user,
  selectedLanguage,
  searchQuery,
  onSearchQueryChange,
  onNavigate,
  onOpenRecipe,
  onStartCooking,
  refreshKey,
  chatFocusTick,
  searchFocusTick,
}: DashboardViewProps) {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [todaySuggestions, setTodaySuggestions] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [diet, setDiet] = useState('All');
  const [budget, setBudget] = useState('All');
  const [cuisine, setCuisine] = useState('All');
  const [maxTime, setMaxTime] = useState(0);
  const [autoSendPrompt, setAutoSendPrompt] = useState<{ id: number; text: string } | null>(null);

  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const searchSectionRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const loadSummaryAndSuggestions = useCallback(async () => {
    try {
      const [dashRes, allRecRes] = await Promise.all([
        apiRequest<DashboardSummary>('/api/dashboard'),
        apiRequest<{ recipes: Recipe[] }>('/api/recipes'),
      ]);
      setSummary(dashRes);
      setTodaySuggestions(allRecRes.recipes.slice(0, 3));
    } catch {
      // Quietly handle
    }
  }, []);

  const loadFilteredRecipes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      if (diet !== 'All') params.set('diet', diet);
      if (budget !== 'All') params.set('budget', budget);
      if (cuisine !== 'All') params.set('cuisine', cuisine);
      if (maxTime > 0) params.set('maxTime', String(maxTime));
      const recRes = await apiRequest<{ recipes: Recipe[] }>(`/api/recipes?${params.toString()}`);
      setRecipes(recRes.recipes);
    } catch {
      // Quietly handle
    } finally {
      setLoading(false);
    }
  }, [searchQuery, diet, budget, cuisine, maxTime]);

  useEffect(() => {
    loadSummaryAndSuggestions();
  }, [loadSummaryAndSuggestions, refreshKey]);

  useEffect(() => {
    const t = setTimeout(loadFilteredRecipes, searchQuery ? 180 : 0);
    return () => clearTimeout(t);
  }, [loadFilteredRecipes, refreshKey, searchQuery]);

  useEffect(() => {
    if (chatFocusTick > 0) {
      const el = document.getElementById('dashboard-chatbot');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => chatInputRef.current?.focus(), 300);
    }
  }, [chatFocusTick]);

  useEffect(() => {
    if (searchFocusTick > 0) {
      searchSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => searchInputRef.current?.focus(), 300);
    }
  }, [searchFocusTick]);

  const toggleFav = async (e: React.MouseEvent, recipeId: string) => {
    e.stopPropagation();
    try {
      const res = await apiRequest<{ is_favorite: boolean }>(`/api/recipes/${recipeId}/favorite`, {
        method: 'POST',
      });
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, is_favorite: res.is_favorite } : r))
      );
      setTodaySuggestions((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, is_favorite: res.is_favorite } : r))
      );
      setSummary((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                favorites: Math.max(0, prev.stats.favorites + (res.is_favorite ? 1 : -1)),
              },
            }
          : prev
      );
    } catch {
      // Ignore transient error
    }
  };

  const greeting = getLanguageGreeting(selectedLanguage);
  const caloriePct = summary
    ? Math.min(100, Math.round((summary.todayMacros.calories / Math.max(1, user.daily_calorie_target)) * 100))
    : 0;

  return (
    <div className="space-y-8">
      {/* Compact Welcome Hero Banner */}
      <section className="relative rounded-2xl overflow-hidden border border-[#E3DFD3] bg-[#1E4D38] min-h-[190px] flex items-end">
        <img
          src="/src/assets/images/hero_kitchen_table_1798613301215.jpg"
          alt="Warm sunlit wooden table with home-cooked Indian rice, lentil dal, vegetable curry, and flatbread"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#16231B]/90 via-[#16231B]/65 to-[#16231B]/25" />
        <div className="relative z-10 p-6 sm:p-8 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-xl text-white">
            <p className="text-xs font-medium text-[#D8E9DB] mb-1.5">
              {greeting}, {user.name.split(' ')[0]} · {user.dietary_preference} · {user.health_goal}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
              Discover. Cook. Eat Healthy.
            </h1>
            <p className="mt-1.5 text-sm text-[#E5EBE6] tabular-nums">
              Today&apos;s calories logged: {summary?.todayMacros.calories ?? 0} / {user.daily_calorie_target} kcal ({caloriePct}%) · {summary?.stats.favorites ?? 0} favorites · {summary?.stats.mealPlans ?? 0} meal plans
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('generator')}
              className="px-4 py-2 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <ChefHat className="w-4 h-4" />
              <span>Generate recipe</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="px-4 py-2 rounded-lg bg-white/95 hover:bg-white text-[#1C241E] text-sm font-medium transition-colors whitespace-nowrap"
            >
              Weekly meal plan
            </button>
          </div>
        </div>
      </section>

      {/* Prominent Central AI Recipe Assistant Chatbot */}
      <DashboardChatbot
        defaultLanguage={selectedLanguage}
        inputRef={chatInputRef}
        autoSendPrompt={autoSendPrompt}
        onHistoryChanged={loadSummaryAndSuggestions}
        onOpenFullHistory={() => onNavigate('chat')}
      />

      {/* Learn Cooking From Zero */}
      <LearnFromZeroSection
        onStartLessonRecipe={onStartCooking}
        onAskTeacher={(prompt) => {
          setAutoSendPrompt({ id: Date.now(), text: prompt });
          document.getElementById('dashboard-chatbot')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
      />

      {/* Today's Recipe Suggestions */}
      {todaySuggestions.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
                Today&apos;s recipe suggestions
              </h2>
              <p className="text-sm text-[#4F5A51]">
                Balanced ideas tailored to everyday Indian home cooking.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {todaySuggestions.map((recipe) => (
              <article
                key={recipe.id}
                onClick={() => onOpenRecipe(recipe)}
                className="group bg-white border border-[#E3DFD3] hover:border-[#2D6A4F] rounded-xl overflow-hidden cursor-pointer transition-colors flex flex-col"
              >
                <div className="relative h-40 bg-[#E8F1E8] overflow-hidden">
                  <RecipeVisual
                    src={recipe.image_url}
                    alt={recipe.title}
                    dietType={recipe.diet_type}
                    cuisine={recipe.cuisine}
                    className="group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <button
                    type="button"
                    onClick={(e) => toggleFav(e, recipe.id)}
                    aria-label={recipe.is_favorite ? 'Remove from favorites' : 'Save to favorites'}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white flex items-center justify-center"
                  >
                    <Heart
                      className={`w-4 h-4 ${recipe.is_favorite ? 'text-[#C85116]' : 'text-[#4F5A51]'}`}
                      fill={recipe.is_favorite ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-[#6B756D]">
                    {recipe.cuisine} · {recipe.diet_type} · {recipe.budget_level}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[#1C241E] line-clamp-1">
                    {recipe.title}
                  </h3>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs text-[#4F5A51] tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      {recipe.prep_time_min + recipe.cook_time_min} min
                    </span>
                    <span className="font-mono font-medium text-[#1C241E]">{recipe.calories} kcal</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Popular Recipes & Ingredient Search */}
      <section ref={searchSectionRef} className="space-y-5 scroll-mt-20">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C241E]">Popular recipes</h2>
          <p className="text-sm text-[#4F5A51]">
            Search by dish name or home ingredient, then filter by diet, cuisine, budget, or time.
          </p>
        </div>

        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#6B756D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search rice, spinach, dosa, paneer, millet, tomato…"
              className="w-full pl-10 pr-4 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Vegetarian', 'Vegan', 'Jain', 'Non-Vegetarian'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDiet(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  diet === d
                    ? 'bg-[#1E4D38] text-white'
                    : 'bg-[#F4F2EA] text-[#4F5A51] hover:bg-[#E8F1E8] hover:text-[#1E4D38]'
                }`}
              >
                {d}
              </button>
            ))}

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <select
                aria-label="Filter by cuisine"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E]"
              >
                <option value="All">All cuisines</option>
                <option value="South Indian">South Indian</option>
                <option value="North Indian">North Indian</option>
                <option value="Karnataka">Karnataka</option>
                <option value="Gujarati">Gujarati</option>
                <option value="Coastal">Coastal</option>
              </select>
              <select
                aria-label="Filter by budget"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E]"
              >
                <option value="All">Any budget</option>
                <option value="Budget">Budget</option>
                <option value="Moderate">Moderate</option>
                <option value="Premium">Premium</option>
              </select>
              <select
                aria-label="Filter by cooking time"
                value={maxTime}
                onChange={(e) => setMaxTime(Number(e.target.value))}
                className="px-3 py-1.5 rounded-lg text-xs bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E]"
              >
                <option value={0}>Any time</option>
                <option value={30}>Under 30 min</option>
                <option value={45}>Under 45 min</option>
                <option value={60}>Under 60 min</option>
              </select>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-[#E3DFD3] rounded-xl overflow-hidden animate-pulse">
                <div className="h-44 bg-[#EAE7DC]" />
                <div className="p-4 space-y-2.5">
                  <div className="h-3 w-24 bg-[#EAE7DC] rounded" />
                  <div className="h-5 w-3/4 bg-[#EAE7DC] rounded" />
                  <div className="h-3 w-full bg-[#EAE7DC] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : recipes.length === 0 ? (
          <div className="bg-white border border-[#E3DFD3] rounded-xl p-10 text-center">
            <p className="font-display text-xl text-[#1C241E]">No matching recipes yet</p>
            <p className="mt-1.5 text-sm text-[#4F5A51]">
              Try broadening your filters or create a brand new recipe from your home ingredients.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('generator')}
              className="mt-5 px-4 py-2 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-sm font-medium transition-colors"
            >
              Create with AI Recipe Generator
            </button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {recipes.map((recipe) => (
              <article
                key={recipe.id}
                onClick={() => onOpenRecipe(recipe)}
                className="group bg-white border border-[#E3DFD3] hover:border-[#2D6A4F] rounded-xl overflow-hidden cursor-pointer transition-colors flex flex-col"
              >
                <div className="relative h-44 bg-[#E8F1E8] overflow-hidden">
                  <RecipeVisual
                    src={recipe.image_url}
                    alt={recipe.title}
                    dietType={recipe.diet_type}
                    cuisine={recipe.cuisine}
                    className="group-hover:scale-[1.03] transition-transform duration-300"
                  />
                  <button
                    type="button"
                    onClick={(e) => toggleFav(e, recipe.id)}
                    aria-label={recipe.is_favorite ? 'Remove from favorites' : 'Save to favorites'}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 hover:bg-white text-[#1C241E] flex items-center justify-center transition-colors"
                  >
                    <Heart
                      className={`w-4 h-4 ${recipe.is_favorite ? 'text-[#C85116]' : 'text-[#4F5A51]'}`}
                      fill={recipe.is_favorite ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-xs text-[#6B756D]">
                    {recipe.cuisine} · {recipe.diet_type} · {recipe.budget_level}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-[#1C241E] leading-snug line-clamp-2">
                    {recipe.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#4F5A51] line-clamp-2 leading-relaxed">
                    {recipe.description}
                  </p>
                  <div className="mt-auto pt-4 flex items-center justify-between text-xs text-[#4F5A51] border-t border-[#F0ECE0] tabular-nums">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                      {recipe.prep_time_min + recipe.cook_time_min} min
                    </span>
                    <span className="font-mono font-medium text-[#1C241E]">{recipe.calories} kcal</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
