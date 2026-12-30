import { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Loader2,
  Play,
  Clock,
  Flame,
  Eye,
  AlertCircle,
  Thermometer,
  Archive,
  ChefHat,
  ArrowRight,
  Droplets,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { RecipeVisual } from './RecipeVisual';
import { STAGE_IMAGES, resolveStageVisual } from '../lib/stageVisuals';
import type { Sauce } from '../types';

interface SauceAcademyViewProps {
  selectedLanguage: string;
  initialSauceQuery?: string;
  onStartSauceCooking: (sauce: Sauce) => void;
  onFilterRecipesBySauce: (sauceName: string) => void;
}

export function SauceAcademyView({
  selectedLanguage,
  initialSauceQuery = '',
  onStartSauceCooking,
  onFilterRecipesBySauce,
}: SauceAcademyViewProps) {
  const [sauces, setSauces] = useState<Sauce[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [search, setSearch] = useState(initialSauceQuery);
  const [familyFilter, setFamilyFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [genQuery, setGenQuery] = useState('');
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (initialSauceQuery) {
      setSearch(initialSauceQuery);
    }
  }, [initialSauceQuery]);

  const loadSauces = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ sauces: Sauce[] }>('/api/sauces');
      setSauces(res.sauces);
      if (res.sauces.length > 0) {
        if (initialSauceQuery) {
          const lower = initialSauceQuery.toLowerCase();
          const match = res.sauces.find(
            (s) =>
              s.name.toLowerCase().includes(lower) ||
              lower.includes(s.name.toLowerCase().split('/')[0].trim())
          );
          if (match) {
            setActiveId(match.id);
            return;
          }
        }
        setActiveId((prev) => (prev && res.sauces.some((s) => s.id === prev) ? prev : res.sauces[0].id));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Sauce Academy.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSauces();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const families = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const s of sauces) {
      if (s.family) set.add(s.family);
    }
    return Array.from(set);
  }, [sauces]);

  const filteredSauces = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sauces.filter((s) => {
      if (familyFilter !== 'All' && s.family !== familyFilter) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.family.toLowerCase().includes(q) ||
        s.cuisine.toLowerCase().includes(q) ||
        s.ingredients.some((i) => i.toLowerCase().includes(q)) ||
        s.used_in_dishes.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [sauces, search, familyFilter]);

  const activeSauce = useMemo(
    () =>
      filteredSauces.find((s) => s.id === activeId) ||
      sauces.find((s) => s.id === activeId) ||
      filteredSauces[0] ||
      sauces[0] ||
      null,
    [filteredSauces, sauces, activeId]
  );

  const handleGenerateSauce = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = genQuery.trim();
    if (!trimmed) return;
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ sauce: Sauce }>('/api/sauces/generate', {
        method: 'POST',
        body: JSON.stringify({
          sauceQuery: trimmed,
          language: selectedLanguage || 'English',
        }),
      });
      setSauces((prev) => [res.sauce, ...prev]);
      setActiveId(res.sauce.id);
      setFamilyFilter('All');
      setSearch('');
      setGenQuery('');
      setNotice(`Added "${res.sauce.name}" tutorial from scratch.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate custom sauce tutorial.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
          <p className="text-xs font-medium text-[#2D6A4F] flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5" />
            <span>Global Sauces, Chutneys & Curry Bases</span>
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">
            Sauce & Dip Academy
          </h1>
          <p className="text-sm text-[#4F5A51] leading-relaxed max-w-2xl">
            Master foundational sauces from scratch—roux, emulsions, pasta sauces, Asian aromatics, South Indian chutneys, and Indian curry bases—with exact heat cues, consistency tests, storage shelf life, and connected recipes.
          </p>

          <form onSubmit={handleGenerateSauce} className="pt-2 flex flex-col sm:flex-row gap-2.5 max-w-xl">
            <input
              type="text"
              value={genQuery}
              onChange={(e) => setGenQuery(e.target.value)}
              placeholder="Learn any custom sauce or dip (e.g. Honey Mustard, Tzatziki)…"
              className="flex-1 px-3.5 py-2.5 text-sm rounded-xl bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
            />
            <button
              type="submit"
              disabled={generating || !genQuery.trim()}
              className="px-4 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ChefHat className="w-3.5 h-3.5" />}
              <span>{generating ? 'Creating…' : 'Create Sauce Guide'}</span>
            </button>
          </form>
        </div>
        <div className="md:col-span-5 h-52 md:h-auto bg-[#E8F1E8]">
          <img
            src={STAGE_IMAGES.sauceTrio}
            alt="Bechamel, Marinara, and Basil Pesto sauces"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {error && (
        <p className="text-xs text-[#9B3409] bg-[#FDF2EE] border border-[#F0C8B8] rounded-lg px-4 py-3">
          {error}
        </p>
      )}
      {notice && (
        <p className="text-xs text-[#1E4D38] bg-[#E8F1E8] border border-[#CBE0CC] rounded-lg px-4 py-3">
          {notice}
        </p>
      )}

      {/* Search & Family Filter */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B756D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sauce, chutney, ingredient, or dish…"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {families.map((fam) => (
            <button
              key={fam}
              type="button"
              onClick={() => setFamilyFilter(fam)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                familyFilter === fam
                  ? 'bg-[#1E4D38] border-[#1E4D38] text-white'
                  : 'bg-white border-[#E3DFD3] text-[#4F5A51] hover:bg-[#E8F1E8]'
              }`}
            >
              {fam}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-14 flex items-center justify-center gap-2 text-sm text-[#4F5A51]">
          <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
          <span>Loading Sauce Academy…</span>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Catalog List */}
          <div className="lg:col-span-4 space-y-2.5 max-h-[820px] overflow-y-auto pr-1">
            <p className="text-xs text-[#6B756D] px-1 tabular-nums">
              Showing {filteredSauces.length} of {sauces.length} foundational guides
            </p>
            {filteredSauces.length === 0 ? (
              <div className="bg-white border border-[#E3DFD3] rounded-xl p-6 text-center text-xs text-[#6B756D]">
                No sauces match that filter. Try creating a custom guide above.
              </div>
            ) : (
              filteredSauces.map((sauce) => {
                const isActive = activeSauce?.id === sauce.id;
                return (
                  <button
                    key={sauce.id}
                    type="button"
                    onClick={() => setActiveId(sauce.id)}
                    className={`w-full text-left p-3 rounded-xl border flex items-center gap-3.5 transition-colors ${
                      isActive
                        ? 'bg-[#E8F1E8] border-[#2D6A4F]/50'
                        : 'bg-white border-[#E3DFD3] hover:bg-[#F4F2EA]'
                    }`}
                  >
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-[#E8F1E8] shrink-0">
                      <RecipeVisual
                        src={sauce.image_url}
                        alt={sauce.name}
                        dietType={sauce.diet_type}
                        cuisine={sauce.cuisine}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-medium text-[#2D6A4F] truncate">
                        {sauce.family}
                      </p>
                      <h3 className="font-display text-base font-semibold text-[#1C241E] truncate">
                        {sauce.name}
                      </h3>
                      <p className="text-[11px] text-[#6B756D] tabular-nums mt-0.5">
                        {sauce.cuisine} · {sauce.prep_time_min + sauce.cook_time_min}m · {sauce.shelf_life}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Active Sauce Tutorial */}
          {activeSauce && (
            <div className="lg:col-span-8 space-y-5">
              <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
                <div className="grid sm:grid-cols-12">
                  <div className="sm:col-span-5 h-52 sm:h-auto bg-[#E8F1E8]">
                    <RecipeVisual
                      src={activeSauce.image_url}
                      alt={activeSauce.name}
                      dietType={activeSauce.diet_type}
                      cuisine={activeSauce.cuisine}
                    />
                  </div>
                  <div className="sm:col-span-7 p-6 space-y-4 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#2D6A4F]">
                        {activeSauce.family} · {activeSauce.cuisine} · {activeSauce.diet_type}
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C241E] mt-1">
                        {activeSauce.name}
                      </h2>
                      <p className="text-sm text-[#4F5A51] mt-2 leading-relaxed">
                        {activeSauce.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#EAE6DA]">
                      <span className="text-xs text-[#4F5A51] tabular-nums flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        Prep {activeSauce.prep_time_min}m · Cook {activeSauce.cook_time_min}m
                      </span>
                      <button
                        type="button"
                        onClick={() => onStartSauceCooking(activeSauce)}
                        className="px-4 py-2 rounded-xl bg-[#1E4D38] hover:bg-[#163A2A] text-white text-xs font-medium flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5" fill="currentColor" />
                        <span>Start Cooking Sauce</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Technical Mastery Strip */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="bg-white border border-[#E3DFD3] rounded-xl p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#1E4D38] flex items-center gap-1.5">
                    <Thermometer className="w-3.5 h-3.5" />
                    <span>Temperature & Heat Control</span>
                  </p>
                  <p className="text-xs text-[#4F5A51] leading-relaxed">{activeSauce.temperature_note}</p>
                </div>

                <div className="bg-white border border-[#E3DFD3] rounded-xl p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#1E4D38] flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Consistency Cue (What to Look For)</span>
                  </p>
                  <p className="text-xs text-[#4F5A51] leading-relaxed">{activeSauce.consistency_cue}</p>
                </div>

                <div className="bg-white border border-[#E3DFD3] rounded-xl p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#1C241E] flex items-center gap-1.5">
                    <Archive className="w-3.5 h-3.5 text-[#2D6A4F]" />
                    <span>Shelf Life & Storage ({activeSauce.shelf_life})</span>
                  </p>
                  <p className="text-xs text-[#4F5A51] leading-relaxed">{activeSauce.storage_instructions}</p>
                </div>

                <div className="bg-white border border-[#E3DFD3] rounded-xl p-4 space-y-1">
                  <p className="text-xs font-semibold text-[#9B3409] flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Common Mistakes & Fixes</span>
                  </p>
                  <p className="text-xs text-[#4F5A51] leading-relaxed">{activeSauce.common_mistakes}</p>
                </div>
              </div>

              {/* Ingredients & Connected Dishes */}
              <div className="grid md:grid-cols-12 gap-5">
                <div className="md:col-span-6 bg-white border border-[#E3DFD3] rounded-2xl p-5">
                  <h3 className="font-display text-lg font-semibold text-[#1C241E] mb-3">
                    Exact Ingredients
                  </h3>
                  <ul className="space-y-2 text-xs text-[#1C241E]">
                    {activeSauce.ingredients.map((item, idx) => (
                      <li key={idx} className="pb-2 border-b border-[#EAE6DA] last:border-b-0 leading-snug">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="md:col-span-6 bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-3">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                      Dishes using this sauce
                    </h3>
                    <p className="text-xs text-[#6B756D] mt-0.5">
                      Open matching recipes in the library filtered by this sauce.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeSauce.used_in_dishes.map((dish) => (
                      <button
                        key={dish}
                        type="button"
                        onClick={() => onFilterRecipesBySauce(activeSauce.name)}
                        className="px-3 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-[#1E4D38] text-xs font-medium flex items-center gap-1.5"
                      >
                        <span>{dish}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onFilterRecipesBySauce(activeSauce.name)}
                    className="w-full mt-2 py-2 rounded-xl border border-[#E3DFD3] hover:bg-[#FAF8F2] text-xs font-medium text-[#1C241E] flex items-center justify-center gap-1.5"
                  >
                    <span>Browse all recipes using {activeSauce.name.split('/')[0].trim()}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  </button>
                </div>
              </div>

              {/* Step-by-Step From Scratch */}
              <div className="bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-4">
                <h3 className="font-display text-xl font-semibold text-[#1C241E]">
                  Step-by-step from scratch ({activeSauce.steps.length} steps)
                </h3>
                <ol className="space-y-3.5">
                  {activeSauce.steps.map((st, idx) => {
                    const visual = resolveStageVisual(st.title, st.instruction, st.stage_type, activeSauce.image_url);
                    return (
                      <li key={idx} className="bg-[#FAF8F2] border border-[#EAE6DA] rounded-xl overflow-hidden">
                        <div className="grid sm:grid-cols-12">
                          <div className="sm:col-span-4 h-32 sm:h-auto bg-[#E8F1E8]">
                            <img
                              src={visual.image}
                              alt={`${visual.label} — ${st.title}`}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="sm:col-span-8 p-4 space-y-1.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h4 className="text-sm font-semibold text-[#1C241E]">
                                <span className="font-mono text-xs text-[#C85116] mr-2 tabular-nums">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                {st.title}
                              </h4>
                              <span className="text-[11px] font-mono text-[#4F5A51] tabular-nums flex items-center gap-1">
                                <Flame className="w-3 h-3 text-[#C85116]" />
                                {st.flame} · {st.duration_min}m
                              </span>
                            </div>
                            <p className="text-xs text-[#1C241E] leading-relaxed">{st.instruction}</p>
                            <div className="pt-1 border-t border-[#E3DFD3] text-[11px] text-[#4F5A51] space-y-0.5">
                              <p>Need: {st.needed} · Utensil: {st.utensil}</p>
                              <p className="text-[#1E4D38] flex items-start gap-1">
                                <Eye className="w-3 h-3 shrink-0 mt-0.5" />
                                <span>{st.what_you_see || visual.caption}</span>
                              </p>
                              <p className="text-[#2D6A4F]">Ready when: {st.done_cue}</p>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
