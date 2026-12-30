import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Heart,
  Clock,
  Play,
  Loader2,
  ArrowRight,
  FolderPlus,
  Trash2,
  Droplets,
  ChefHat,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { RecipeVisual } from './RecipeVisual';
import type { Recipe, RecipeCollection, Sauce, Thali } from '../types';

const LIBRARY_CATEGORIES = [
  'All',
  'Indian Special Foods',
  'South Indian Foods',
  'North Indian Foods',
  'Karnataka Special Foods',
  'Continental Foods',
  'Italian Foods',
  'Chinese Foods',
  'Mexican Foods',
  'Thai Foods',
  'Japanese Foods',
  'Snacks and Street Foods',
  'Sauces and Dips',
  'Indian Thalis',
  'International Complete Meals',
  'Desserts and Sweets',
  'Bakery and Baking',
  'Breakfast Recipes',
  'Lunch Recipes',
  'Dinner Recipes',
  'Healthy and Diet Foods',
  'Beverages and Mocktails',
  'Vegetarian Recipes',
  'Non-Vegetarian Recipes',
  'Vegan Recipes',
] as const;

interface RecipeLibraryViewProps {
  onOpenRecipe: (recipe: Recipe) => void;
  onStartCooking: (recipe: Recipe) => void;
  onOpenThaliPlanner: () => void;
  onOpenSauceAcademy?: (sauceQuery?: string) => void;
  onOpenGenerator?: () => void;
  initialSauceFilter?: string;
  refreshKey: number;
}

export function RecipeLibraryView({
  onOpenRecipe,
  onStartCooking,
  onOpenThaliPlanner,
  onOpenSauceAcademy,
  onOpenGenerator,
  initialSauceFilter = '',
  refreshKey,
}: RecipeLibraryViewProps) {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [diet, setDiet] = useState('All');
  const [sauceFilter, setSauceFilter] = useState(initialSauceFilter);
  const [difficulty, setDifficulty] = useState('All');
  const [maxTime, setMaxTime] = useState('');
  const [activeCollectionId, setActiveCollectionId] = useState('');

  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [thalis, setThalis] = useState<Thali[]>([]);
  const [sauces, setSauces] = useState<Sauce[]>([]);
  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [newColName, setNewColName] = useState('');
  const [creatingCol, setCreatingCol] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialSauceFilter) {
      setSauceFilter(initialSauceFilter);
      setCategory('All');
      setActiveCollectionId('');
    }
  }, [initialSauceFilter]);

  const loadMeta = useCallback(async () => {
    try {
      const [sRes, cRes] = await Promise.all([
        apiRequest<{ sauces: Sauce[] }>('/api/sauces'),
        apiRequest<{ collections: RecipeCollection[] }>('/api/collections'),
      ]);
      setSauces(sRes.sauces);
      setCollections(cRes.collections);
    } catch {
      // Non-fatal metadata load
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshKey]);

  const fetchContent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (category === 'Indian Thalis') {
        const res = await apiRequest<{ thalis: Thali[] }>('/api/thalis');
        setThalis(res.thalis);
      } else if (category === 'Sauces and Dips') {
        const res = await apiRequest<{ sauces: Sauce[] }>('/api/sauces');
        setSauces(res.sauces);
      } else {
        const params = new URLSearchParams();
        if (category !== 'All') params.set('category', category);
        if (diet !== 'All') params.set('diet', diet);
        if (search.trim()) params.set('search', search.trim());
        if (sauceFilter.trim()) params.set('sauce', sauceFilter.trim());
        if (difficulty !== 'All') params.set('difficulty', difficulty);
        if (maxTime) params.set('maxTime', maxTime);
        if (activeCollectionId) params.set('collectionId', activeCollectionId);
        const res = await apiRequest<{ recipes: Recipe[] }>(`/api/recipes?${params.toString()}`);
        setRecipes(res.recipes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load learning library.');
    } finally {
      setLoading(false);
    }
  }, [category, diet, search, sauceFilter, difficulty, maxTime, activeCollectionId]);

  useEffect(() => {
    fetchContent();
  }, [fetchContent, refreshKey]);

  const handleToggleFavorite = async (e: React.MouseEvent, recipeId: string) => {
    e.stopPropagation();
    try {
      const res = await apiRequest<{ is_favorite: boolean }>(`/api/recipes/${recipeId}/favorite`, {
        method: 'POST',
      });
      setRecipes((prev) =>
        prev.map((r) => (r.id === recipeId ? { ...r, is_favorite: res.is_favorite } : r))
      );
    } catch {
      // Ignore
    }
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newColName.trim();
    if (!trimmed) return;
    setCreatingCol(true);
    try {
      const res = await apiRequest<{ collection: RecipeCollection }>('/api/collections', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      setCollections((prev) => [res.collection, ...prev]);
      setNewColName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create collection.');
    } finally {
      setCreatingCol(false);
    }
  };

  const handleDeleteCollection = async (colId: string) => {
    try {
      await apiRequest(`/api/collections/${colId}`, { method: 'DELETE' });
      setCollections((prev) => prev.filter((c) => c.id !== colId));
      if (activeCollectionId === colId) setActiveCollectionId('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete collection.');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setDiet('All');
    setSauceFilter('');
    setDifficulty('All');
    setMaxTime('');
    setActiveCollectionId('');
    setCategory('All');
  };

  const hasFilters = Boolean(search || diet !== 'All' || sauceFilter || difficulty !== 'All' || maxTime || activeCollectionId);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E3DFD3] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2D6A4F] mb-1">
            Global Food & Indian Regional Cooking Education
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
            Global Recipe Library
          </h1>
          <p className="text-sm text-[#4F5A51] mt-1 max-w-2xl">
            Explore 24 categories from Karnataka specials and Indian Thalis to Continental pastas, pizzas, Asian curries, snacks, desserts, sauces, and healthy bowls—each with Quick Mode and Learn From Zero Mode.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          {onOpenSauceAcademy && (
            <button
              type="button"
              onClick={() => onOpenSauceAcademy()}
              className="px-3.5 py-2 rounded-xl bg-white border border-[#E3DFD3] hover:bg-[#E8F1E8] text-xs font-medium text-[#1E4D38] flex items-center gap-1.5"
            >
              <Droplets className="w-3.5 h-3.5" />
              <span>Sauce Academy</span>
            </button>
          )}
          {onOpenGenerator && (
            <button
              type="button"
              onClick={onOpenGenerator}
              className="px-3.5 py-2 rounded-xl bg-[#C85116] hover:bg-[#AE430E] text-white text-xs font-medium flex items-center gap-1.5"
            >
              <ChefHat className="w-3.5 h-3.5" />
              <span>Generate Any Dish</span>
            </button>
          )}
        </div>
      </div>

      {/* Personal Collections Strip */}
      <div className="bg-white border border-[#E3DFD3] rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#1C241E] mr-1">Personal collections:</span>
            <button
              type="button"
              onClick={() => setActiveCollectionId('')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                !activeCollectionId
                  ? 'bg-[#1E4D38] border-[#1E4D38] text-white'
                  : 'bg-[#FAF8F2] border-[#E3DFD3] text-[#4F5A51] hover:bg-[#E8F1E8]'
              }`}
            >
              All recipes
            </button>
            {collections.map((col) => {
              const active = activeCollectionId === col.id;
              return (
                <div key={col.id} className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCollectionId(col.id);
                      setCategory('All');
                    }}
                    className={`px-2.5 py-1 rounded-l-md text-xs font-medium border transition-colors ${
                      active
                        ? 'bg-[#1E4D38] border-[#1E4D38] text-white'
                        : 'bg-[#FAF8F2] border-[#E3DFD3] text-[#1C241E] hover:bg-[#E8F1E8]'
                    }`}
                  >
                    {col.name} ({col.recipe_count})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCollection(col.id)}
                    aria-label={`Delete collection ${col.name}`}
                    className="px-1.5 py-1 rounded-r-md border border-l-0 border-[#E3DFD3] bg-[#FAF8F2] hover:bg-[#FDF2EE] text-[#9B3409]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleCreateCollection} className="flex items-center gap-1.5">
            <input
              type="text"
              value={newColName}
              onChange={(e) => setNewColName(e.target.value)}
              placeholder="New collection name…"
              className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] w-44 focus:outline-none focus:border-[#2D6A4F]"
            />
            <button
              type="submit"
              disabled={creatingCol || newColName.trim().length < 2}
              className="px-2.5 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] disabled:opacity-50 text-xs font-medium text-[#1E4D38] flex items-center gap-1 whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </form>
        </div>
      </div>

      {/* All 24 Category Tabs */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Recipe categories">
        {LIBRARY_CATEGORIES.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[#1E4D38] border-[#1E4D38] text-white'
                  : 'bg-white border-[#E3DFD3] text-[#4F5A51] hover:bg-[#E8F1E8] hover:text-[#1C241E]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Filters (Recipes only) */}
      {category !== 'Indian Thalis' && category !== 'Sauces and Dips' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
          <div className="relative lg:col-span-4">
            <Search className="w-4 h-4 text-[#6B756D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ingredient, or cuisine…"
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          <select
            aria-label="Filter by sauce"
            value={sauceFilter}
            onChange={(e) => setSauceFilter(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          >
            <option value="">All sauces / bases</option>
            {sauces.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by diet preference"
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          >
            <option value="All">All diets</option>
            <option value="Vegetarian">Vegetarian</option>
            <option value="Vegan">Vegan</option>
            <option value="Jain">Jain</option>
            <option value="Non-Vegetarian">Non-Vegetarian</option>
          </select>

          <select
            aria-label="Filter by difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          >
            <option value="All">Any difficulty</option>
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>

          <select
            aria-label="Filter by max cooking time"
            value={maxTime}
            onChange={(e) => setMaxTime(e.target.value)}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          >
            <option value="">Any time</option>
            <option value="20">≤ 20 min</option>
            <option value="35">≤ 35 min</option>
            <option value="60">≤ 60 min</option>
          </select>
        </div>
      )}

      {hasFilters && category !== 'Indian Thalis' && category !== 'Sauces and Dips' && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4F5A51]">
          {sauceFilter && (
            <span className="px-2.5 py-1 rounded-md bg-[#E8F1E8] text-[#1E4D38] font-medium">
              Sauce: {sauceFilter}
            </span>
          )}
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 text-[#9B3409] hover:underline font-medium"
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear all filters</span>
          </button>
        </div>
      )}

      {error && (
        <p className="text-xs text-[#9B3409] bg-[#FDF2EE] border border-[#F0C8B8] rounded-lg px-4 py-3">
          {error}
        </p>
      )}

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#4F5A51]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
          <span>Loading library…</span>
        </div>
      ) : category === 'Indian Thalis' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {thalis.map((t) => (
            <div
              key={t.id}
              className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="h-44 bg-[#E8F1E8]">
                <RecipeVisual
                  src={t.image_url}
                  alt={t.title}
                  dietType={t.diet_preference}
                  cuisine={t.thali_type}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-[#2D6A4F]">
                    {t.thali_type} · {t.diet_preference} · {t.dishes.length} dishes
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E] mt-1">
                    {t.title}
                  </h3>
                  <p className="text-xs text-[#4F5A51] line-clamp-2 mt-1 leading-relaxed">
                    {t.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenThaliPlanner}
                  className="w-full py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <span>Open in Thali Planner</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : category === 'Sauces and Dips' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {sauces.map((s) => (
            <div
              key={s.id}
              className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="h-40 bg-[#E8F1E8]">
                <RecipeVisual
                  src={s.image_url}
                  alt={s.name}
                  dietType={s.diet_type}
                  cuisine={s.cuisine}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-[#2D6A4F]">
                    {s.family} · {s.cuisine} · {s.shelf_life}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E] mt-1">
                    {s.name}
                  </h3>
                  <p className="text-xs text-[#4F5A51] line-clamp-2 mt-1 leading-relaxed">
                    {s.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenSauceAcademy?.(s.name)}
                  className="w-full py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] text-white text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <span>Open in Sauce Academy</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : recipes.length === 0 ? (
        <div className="py-12 px-6 text-center bg-white border border-[#E3DFD3] rounded-2xl space-y-3">
          <p className="font-display text-lg text-[#1C241E]">No saved recipes match these filters</p>
          <p className="text-xs text-[#6B756D]">
            Clear filters or teach yourself any missing global dish from raw ingredients using the Recipe Generator.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 rounded-lg border border-[#E3DFD3] text-xs font-medium text-[#1C241E] hover:bg-[#FAF8F2]"
              >
                Clear filters
              </button>
            )}
            {onOpenGenerator && (
              <button
                type="button"
                onClick={onOpenGenerator}
                className="px-4 py-2 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-xs font-medium flex items-center gap-1.5"
              >
                <ChefHat className="w-3.5 h-3.5" />
                <span>Generate this dish</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {recipes.map((recipe) => (
            <article
              key={recipe.id}
              onClick={() => onOpenRecipe(recipe)}
              className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden flex flex-col cursor-pointer hover:border-[#2D6A4F]/50 transition-colors"
            >
              <div className="relative h-44 bg-[#E8F1E8]">
                <RecipeVisual
                  src={recipe.image_url}
                  alt={recipe.title}
                  dietType={recipe.diet_type}
                  cuisine={recipe.cuisine}
                />
                <button
                  type="button"
                  onClick={(e) => handleToggleFavorite(e, recipe.id)}
                  aria-label={recipe.is_favorite ? 'Remove from favorites' : 'Save recipe'}
                  className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center text-[#C85116]"
                >
                  <Heart className="w-4 h-4" fill={recipe.is_favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div>
                  <p className="text-[11px] font-medium text-[#2D6A4F]">
                    {recipe.category || 'Lunch'} · {recipe.cuisine} · {recipe.difficulty}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E] mt-1 leading-snug">
                    {recipe.title}
                  </h3>
                  <p className="text-xs text-[#4F5A51] line-clamp-2 mt-1.5 leading-relaxed">
                    {recipe.description}
                  </p>
                  {recipe.sauce_tags && recipe.sauce_tags.length > 0 && (
                    <p className="text-[11px] text-[#6B756D] mt-2 truncate">
                      Sauces: {recipe.sauce_tags.join(', ')}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EAE6DA] flex items-center justify-between gap-2">
                  <span className="text-xs text-[#6B756D] tabular-nums flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    {recipe.prep_time_min + recipe.cook_time_min}m · {recipe.calories} kcal
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartCooking(recipe);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                  >
                    <Play className="w-3 h-3" fill="currentColor" />
                    <span>Start Cooking</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
