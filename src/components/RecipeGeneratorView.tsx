import React, { useState } from 'react';
import { ChefHat, Loader2, BookOpen } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import type { Recipe, User } from '../types';

interface RecipeGeneratorViewProps {
  user: User;
  selectedLanguage: string;
  onRecipeCreated: (recipe: Recipe) => void;
}

const PANTRY_EXAMPLES = [
  'Dosa from scratch (raw rice, urad dal, methi seeds, poha)',
  'Soft Idli from scratch (rice, urad dal, soaking, grinding, steaming)',
  'Chapati from scratch (whole wheat flour, water, kneading, rolling)',
  'Poori from scratch (wheat flour dough, rolling, safe deep-frying)',
  'Vegetable Biryani from scratch (basmati rice, veggies, spices, layering)',
  'Sambar from scratch (toor dal, vegetables, tamarind, sambar masala)',
  'Paneer Butter Masala (homemade paneer from milk + makhani gravy)',
  'Vanilla Sponge Cake (flour, butter/oil, baking powder, oven/cooker test)',
  'Coconut Chutney (fresh coconut, roasted chana dal, green chilli, tadka)',
];

export function RecipeGeneratorView({
  user,
  selectedLanguage,
  onRecipeCreated,
}: RecipeGeneratorViewProps) {
  const [ingredients, setIngredients] = useState('');
  const [dietPreference, setDietPreference] = useState(user.dietary_preference || 'Vegetarian');
  const [language, setLanguage] = useState(selectedLanguage || user.preferred_language || 'English');
  const [cuisine, setCuisine] = useState('Indian Home Style');
  const [budget, setBudget] = useState<'Budget' | 'Moderate' | 'Premium'>(user.budget_tier || 'Moderate');
  const [servings, setServings] = useState(user.family_size || 2);
  const [maxTimeMin, setMaxTimeMin] = useState(40);
  const [useRag, setUseRag] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingredients.trim()) {
      setError('Please list the ingredients you have available at home.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ recipe: Recipe }>('/api/recipes/generate', {
        method: 'POST',
        body: JSON.stringify({
          ingredients,
          dietPreference,
          language,
          cuisine,
          budget,
          servings,
          maxTimeMin,
          useRag,
        }),
      });
      onRecipeCreated(res.recipe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate recipe right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1C241E]">AI Recipe Generator</h1>
        <p className="mt-1.5 text-sm text-[#4F5A51]">
          Enter raw pantry ingredients or pick a classic dish to generate a complete beginner-friendly tutorial—from measuring, washing, soaking, and grinding to final plating.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="bg-white border border-[#E3DFD3] rounded-2xl p-6 sm:p-8 space-y-6">
        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="home-ingredients" className="block text-sm font-medium text-[#1C241E] mb-2">
            Ingredients available at home
          </label>
          <textarea
            id="home-ingredients"
            rows={4}
            value={ingredients}
            onChange={(e) => setIngredients(e.target.value)}
            placeholder="Example: I have rice, tomato, potato, onion and green chilli."
            className="w-full px-4 py-3 text-sm rounded-xl bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F] focus:bg-white resize-none leading-relaxed"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {PANTRY_EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => setIngredients(example)}
                className="text-xs px-3 py-1.5 rounded-lg bg-[#F4F2EA] hover:bg-[#E8F1E8] text-[#4F5A51] hover:text-[#1E4D38] transition-colors"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Dietary preference</label>
            <select
              value={dietPreference}
              onChange={(e) => setDietPreference(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Jain">Jain (No onion/garlic/root)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Output language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Cuisine style</label>
            <input
              type="text"
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              placeholder="e.g. Karnataka, Punjabi, Bengali"
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Budget tier</label>
            <select
              value={budget}
              onChange={(e) => setBudget(e.target.value as 'Budget' | 'Moderate' | 'Premium')}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            >
              <option value="Budget">Budget</option>
              <option value="Moderate">Moderate</option>
              <option value="Premium">Premium</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Servings</label>
            <input
              type="number"
              min={1}
              max={16}
              value={servings}
              onChange={(e) => setServings(Number(e.target.value) || 2)}
              className="w-full px-3 py-2.5 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Max time (minutes)</label>
            <input
              type="number"
              min={10}
              max={180}
              step={5}
              value={maxTimeMin}
              onChange={(e) => setMaxTimeMin(Number(e.target.value) || 40)}
              className="w-full px-3 py-2.5 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#EAE6DA]">
          <label className="flex items-center gap-2.5 text-sm text-[#4F5A51] cursor-pointer">
            <input
              type="checkbox"
              checked={useRag}
              onChange={(e) => setUseRag(e.target.checked)}
              className="w-4 h-4 accent-[#2D6A4F] rounded"
            />
            <BookOpen className="w-4 h-4 text-[#2D6A4F]" />
            <span>Reference nutrition & seasonal kitchen documents</span>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="px-6 py-2.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating recipe…</span>
              </>
            ) : (
              <>
                <ChefHat className="w-4 h-4" />
                <span>Generate recipe</span>
              </>
            )}
          </button>
        </div>

        <p className="text-xs text-[#6B756D]">
          Every generated recipe is saved automatically to your account so you can revisit, favorite, share, or export it as a PDF. Nutrition figures are estimates, not medical advice.
        </p>
      </form>
    </div>
  );
}
