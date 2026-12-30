import { useState, useEffect } from 'react';
import {
  X,
  Heart,
  Download,
  Share2,
  Trash2,
  Clock,
  Users,
  Check,
  BookOpen,
  Play,
  Flame,
  Utensils,
  Eye,
  FolderPlus,
  ArrowRight,
  Droplets,
  Zap,
  GraduationCap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { RecipeVisual } from './RecipeVisual';
import { exportRecipePdf } from '../lib/pdfExport';
import { resolveStageVisual } from '../lib/stageVisuals';
import type { Recipe, RecipeCollection } from '../types';

interface RecipeDetailModalProps {
  recipe: Recipe;
  onClose: () => void;
  onToggleFavorite: (recipeId: string) => void;
  onDeleteRecipe?: (recipeId: string) => void;
  onStartCooking?: (recipe: Recipe) => void;
  onOpenSauceAcademy?: (sauceQuery?: string) => void;
}

export function RecipeDetailModal({
  recipe,
  onClose,
  onToggleFavorite,
  onDeleteRecipe,
  onStartCooking,
  onOpenSauceAcademy,
}: RecipeDetailModalProps) {
  const [copied, setCopied] = useState(false);
  const [learningMode, setLearningMode] = useState<'zero' | 'quick'>('zero');
  const [collections, setCollections] = useState<RecipeCollection[]>([]);
  const [selectedColId, setSelectedColId] = useState('');
  const [collectionNotice, setCollectionNotice] = useState('');
  const [checkedQuickIngredients, setCheckedQuickIngredients] = useState<Set<number>>(new Set());

  const tutorial = recipe.tutorial;
  const detailedSteps =
    tutorial?.detailed_steps && tutorial.detailed_steps.length > 0
      ? tutorial.detailed_steps
      : null;
  const quickSteps =
    recipe.quick_steps && recipe.quick_steps.length > 0
      ? recipe.quick_steps
      : recipe.steps;

  useEffect(() => {
    let active = true;
    apiRequest<{ collections: RecipeCollection[] }>('/api/collections')
      .then((res) => {
        if (active) {
          setCollections(res.collections);
          if (res.collections[0]) setSelectedColId(res.collections[0].id);
        }
      })
      .catch(() => {
        // Ignore collection load failure if unauthenticated
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveToCollection = async () => {
    if (!selectedColId) return;
    setCollectionNotice('');
    try {
      await apiRequest(`/api/collections/${selectedColId}/recipes`, {
        method: 'POST',
        body: JSON.stringify({ recipeId: recipe.id }),
      });
      const col = collections.find((c) => c.id === selectedColId);
      setCollectionNotice(`Saved to "${col?.name || 'Collection'}"`);
      setTimeout(() => setCollectionNotice(''), 2500);
    } catch (err) {
      setCollectionNotice(err instanceof Error ? err.message : 'Unable to save to collection.');
    }
  };

  const handleShare = async () => {
    const shareText = `${recipe.title} (${recipe.cuisine} · ${recipe.diet_type})\n\nIngredients:\n${recipe.ingredients
      .map((i) => `- ${i}`)
      .join('\n')}\n\nSteps:\n${recipe.steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C241E]/50">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={recipe.title}
        className="w-full max-w-4xl max-h-[92vh] bg-[#FAF8F2] border border-[#E3DFD3] rounded-2xl overflow-hidden flex flex-col"
      >
        {/* Image Header */}
        <div className="relative h-52 sm:h-64 shrink-0 bg-[#E8F1E8]">
          <RecipeVisual
            src={recipe.image_url}
            alt={recipe.title}
            dietType={recipe.diet_type}
            cuisine={recipe.cuisine}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#16231B]/80 via-[#16231B]/25 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recipe details"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C241E] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute bottom-5 left-6 right-6 text-white">
            <p className="text-xs text-[#E4EDE6] mb-1">
              {recipe.cuisine}
              {recipe.category ? ` · ${recipe.category}` : ''} · {recipe.diet_type} · {recipe.budget_level} · {recipe.difficulty}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
              {recipe.title}
            </h2>
          </div>
        </div>

        {/* Action Strip */}
        <div className="px-6 py-3 bg-[#F4F2EA] border-b border-[#E3DFD3] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#4F5A51] tabular-nums">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#2D6A4F]" />
              Prep {recipe.prep_time_min}m · Cook {recipe.cook_time_min}m
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#2D6A4F]" />
              {recipe.servings} servings
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onStartCooking && (
              <button
                type="button"
                onClick={() => onStartCooking(recipe)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#1E4D38] hover:bg-[#163A2A] text-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" fill="currentColor" />
                <span>Start Tutorial</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleFavorite(recipe.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                recipe.is_favorite
                  ? 'bg-[#FBECE3] border-[#E7B69B] text-[#AE430E]'
                  : 'bg-white border-[#E3DFD3] text-[#1C241E] hover:bg-[#FAF8F2]'
              }`}
            >
              <Heart className="w-3.5 h-3.5" fill={recipe.is_favorite ? 'currentColor' : 'none'} />
              <span>{recipe.is_favorite ? 'Saved' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-[#E3DFD3] hover:bg-[#FAF8F2] text-[#1C241E] transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#2D6A4F]" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => exportRecipePdf(recipe)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#C85116] hover:bg-[#AE430E] text-white transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download PDF</span>
            </button>
            {recipe.is_owner && onDeleteRecipe && (
              <button
                type="button"
                onClick={() => {
                  onDeleteRecipe(recipe.id);
                  onClose();
                }}
                aria-label="Delete recipe"
                className="p-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-[#9B3409] transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Learning Mode Switcher + Save to Collection */}
        <div className="px-6 py-2.5 bg-white border-b border-[#EAE6DA] flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-lg border border-[#E3DFD3] bg-[#FAF8F2] p-0.5" role="group" aria-label="Learning mode">
            <button
              type="button"
              onClick={() => setLearningMode('zero')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                learningMode === 'zero'
                  ? 'bg-[#1E4D38] text-white'
                  : 'text-[#4F5A51] hover:text-[#1C241E]'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Learn From Zero Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setLearningMode('quick')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                learningMode === 'quick'
                  ? 'bg-[#C85116] text-white'
                  : 'text-[#4F5A51] hover:text-[#1C241E]'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Quick Recipe Mode</span>
            </button>
          </div>

          {collections.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Choose personal collection"
                value={selectedColId}
                onChange={(e) => setSelectedColId(e.target.value)}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E]"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleSaveToCollection}
                className="px-2.5 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-xs font-medium text-[#1E4D38] flex items-center gap-1"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Add to collection</span>
              </button>
              {collectionNotice && (
                <span className="text-[11px] text-[#2D6A4F] font-medium">{collectionNotice}</span>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {recipe.description && (
            <p className="text-sm leading-relaxed text-[#4F5A51]">{recipe.description}</p>
          )}

          {/* Linked Sauces */}
          {recipe.sauce_tags && recipe.sauce_tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#4F5A51] flex items-center gap-1">
                <Droplets className="w-3.5 h-3.5 text-[#2D6A4F]" />
                <span>Uses sauces / bases:</span>
              </span>
              {recipe.sauce_tags.map((sauceName) => (
                <button
                  key={sauceName}
                  type="button"
                  onClick={() => {
                    if (onOpenSauceAcademy) {
                      onClose();
                      onOpenSauceAcademy(sauceName);
                    }
                  }}
                  className="px-2.5 py-1 rounded-md bg-[#E8F1E8] hover:bg-[#D5E6D6] text-xs font-medium text-[#1E4D38] flex items-center gap-1 transition-colors"
                >
                  <span>{sauceName}</span>
                  {onOpenSauceAcademy && <ArrowRight className="w-3 h-3" />}
                </button>
              ))}
            </div>
          )}

          {/* Recipe Dependency Blueprint */}
          {recipe.dependencies && recipe.dependencies.length > 0 && (
            <div className="bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#1C241E]">
                  How this recipe connects (dependency blueprint)
                </h3>
                <p className="text-xs text-[#6B756D]">
                  Follow these connected building blocks in order so nothing is missed.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {recipe.dependencies.map((dep, idx) => (
                  <div
                    key={`${dep.component}-${idx}`}
                    className="bg-[#FAF8F2] border border-[#EAE6DA] rounded-xl p-3.5 flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <p className="font-mono text-[11px] text-[#C85116] tabular-nums">
                        {String(idx + 1).padStart(2, '0')} · {dep.role} · {dep.estimated_min}m
                      </p>
                      <h4 className="text-xs font-semibold text-[#1C241E]">{dep.component}</h4>
                      <p className="text-[11px] text-[#4F5A51] leading-relaxed">{dep.summary}</p>
                    </div>
                    {dep.linked_sauce_name && onOpenSauceAcademy && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSauceAcademy(dep.linked_sauce_name);
                        }}
                        className="text-[11px] font-medium text-[#1E4D38] hover:underline flex items-center gap-1 pt-1"
                      >
                        <span>Learn {dep.linked_sauce_name}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tutorial?.homemade_notes && learningMode === 'zero' && (
            <div className="bg-[#E8F1E8] border border-[#CBE0CC] rounded-xl p-4 text-xs text-[#1C241E] leading-relaxed">
              <span className="font-semibold text-[#1E4D38]">From-scratch & practical shortcut: </span>
              {tutorial.homemade_notes}
            </div>
          )}

          {/* Nutrition Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 border-y border-[#E3DFD3] py-4 gap-4 tabular-nums">
            <div>
              <p className="text-xs text-[#6B756D]">Calories</p>
              <p className="text-lg font-semibold font-mono text-[#1C241E]">{recipe.calories} kcal</p>
            </div>
            <div>
              <p className="text-xs text-[#6B756D]">Protein</p>
              <p className="text-lg font-semibold font-mono text-[#2D6A4F]">{recipe.protein_g} g</p>
            </div>
            <div>
              <p className="text-xs text-[#6B756D]">Carbs</p>
              <p className="text-lg font-semibold font-mono text-[#1C241E]">{recipe.carbs_g} g</p>
            </div>
            <div>
              <p className="text-xs text-[#6B756D]">Fat</p>
              <p className="text-lg font-semibold font-mono text-[#C85116]">{recipe.fat_g} g</p>
            </div>
            <div>
              <p className="text-xs text-[#6B756D]">Fiber</p>
              <p className="text-lg font-semibold font-mono text-[#2D6A4F]">{recipe.fiber_g} g</p>
            </div>
          </div>

          {learningMode === 'quick' ? (
            /* Quick Recipe Mode for Experienced Cooks */
            <div className="grid md:grid-cols-12 gap-8">
              <div className="md:col-span-5">
                <h3 className="font-display text-lg font-semibold text-[#1C241E] mb-3">
                  Ingredients checklist
                </h3>
                <ul className="space-y-2 text-sm text-[#1C241E]">
                  {recipe.ingredients.map((item, idx) => {
                    const checked = checkedQuickIngredients.has(idx);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() =>
                            setCheckedQuickIngredients((prev) => {
                              const next = new Set(prev);
                              if (next.has(idx)) next.delete(idx);
                              else next.add(idx);
                              return next;
                            })
                          }
                          className="w-full flex items-start gap-2.5 text-left pb-2 border-b border-[#EAE6DA]"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white'
                                : 'border-[#C8C3B3] bg-white'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span className={checked ? 'line-through text-[#6B756D]' : ''}>{item}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="md:col-span-7">
                <h3 className="font-display text-lg font-semibold text-[#1C241E] mb-3">
                  Concise method ({quickSteps.length} steps)
                </h3>
                <ol className="space-y-3.5 text-sm text-[#1C241E]">
                  {quickSteps.map((step, idx) => (
                    <li key={idx} className="flex gap-3 pb-3 border-b border-[#EAE6DA] last:border-b-0">
                      <span className="font-mono text-xs font-medium text-[#C85116] pt-0.5 tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : (
            /* Learn From Zero Mode for Complete Beginners */
            <div className="grid md:grid-cols-12 gap-8">
              <div className="md:col-span-5 space-y-6">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E] mb-3">Ingredients</h3>
                  <ul className="space-y-2.5 text-sm text-[#1C241E]">
                    {recipe.ingredients.map((item, idx) => (
                      <li key={idx} className="pb-2 border-b border-[#EAE6DA] last:border-b-0 leading-snug">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>

                {tutorial?.ingredient_guides && tutorial.ingredient_guides.length > 0 && (
                  <div className="pt-4 border-t border-[#E3DFD3]">
                    <h3 className="font-display text-base font-semibold text-[#1C241E] mb-2.5">
                      Understanding ingredients & measuring
                    </h3>
                    <dl className="space-y-3 text-xs">
                      {tutorial.ingredient_guides.map((g, idx) => (
                        <div key={idx} className="pb-2.5 border-b border-[#EAE6DA] last:border-b-0 space-y-0.5">
                          <dt className="font-semibold text-[#1E4D38]">{g.name}</dt>
                          <dd className="text-[#1C241E] leading-relaxed">{g.what_it_is}</dd>
                          <dd className="text-[#4F5A51]">Measure: {g.how_to_measure}</dd>
                          {g.alternative && <dd className="text-[#6B756D]">Alternative: {g.alternative}</dd>}
                        </div>
                      ))}
                    </dl>
                  </div>
                )}

                {tutorial?.utensil_guides && tutorial.utensil_guides.length > 0 ? (
                  <div className="pt-4 border-t border-[#E3DFD3]">
                    <h3 className="font-display text-base font-semibold text-[#1C241E] mb-2.5 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-[#2D6A4F]" />
                      <span>Utensils & safe handling</span>
                    </h3>
                    <dl className="space-y-3 text-xs">
                      {tutorial.utensil_guides.map((u, idx) => (
                        <div key={idx} className="pb-2.5 border-b border-[#EAE6DA] last:border-b-0 space-y-0.5">
                          <dt className="font-semibold text-[#1C241E]">{u.name}</dt>
                          <dd className="text-[#4F5A51]">{u.purpose}</dd>
                          {u.safety_tip && <dd className="text-[#9B3409]">Safety: {u.safety_tip}</dd>}
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : tutorial?.equipment && tutorial.equipment.length > 0 ? (
                  <div className="pt-4 border-t border-[#E3DFD3]">
                    <h3 className="font-display text-base font-semibold text-[#1C241E] mb-2 flex items-center gap-1.5">
                      <Utensils className="w-4 h-4 text-[#2D6A4F]" />
                      <span>Kitchen equipment needed</span>
                    </h3>
                    <ul className="space-y-1.5 text-sm text-[#4F5A51]">
                      {tutorial.equipment.map((eq, idx) => (
                        <li key={idx}>· {eq}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {tutorial?.prep_instructions && (
                  <div className="pt-4 border-t border-[#E3DFD3]">
                    <h3 className="font-display text-base font-semibold text-[#1C241E] mb-1.5">
                      Preparation before cooking
                    </h3>
                    <p className="text-sm text-[#4F5A51] leading-relaxed">{tutorial.prep_instructions}</p>
                  </div>
                )}
              </div>

              {/* Stage-by-Stage Visual Cooking Tutorial */}
              <div className="md:col-span-7">
                <h3 className="font-display text-lg font-semibold text-[#1C241E] mb-3">
                  Raw ingredients to plate ({detailedSteps ? detailedSteps.length : recipe.steps.length} steps)
                </h3>
                {detailedSteps ? (
                  <ol className="space-y-4">
                    {detailedSteps.map((st, idx) => {
                      const visual = resolveStageVisual(st.title, st.instruction, st.stage_type, recipe.image_url);
                      return (
                        <li key={idx} className="bg-white border border-[#E3DFD3] rounded-xl overflow-hidden">
                          <div className="grid sm:grid-cols-12">
                            <div className="sm:col-span-4 h-36 sm:h-auto bg-[#E8F1E8]">
                              <img
                                src={visual.image}
                                alt={`${visual.label} — ${st.title}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="sm:col-span-8 p-4 space-y-2">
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
                              <div className="pt-1.5 border-t border-[#EAE6DA] space-y-1 text-[11px] text-[#4F5A51]">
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
                ) : (
                  <ol className="space-y-4 text-sm text-[#1C241E]">
                    {recipe.steps.map((step, idx) => (
                      <li key={idx} className="flex gap-3">
                        <span className="font-mono text-xs font-medium text-[#C85116] pt-0.5 tabular-nums shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}

          {/* Beginner Guidance: Common Mistakes, Serving, Storage */}
          {(tutorial?.common_mistakes || tutorial?.serving_instructions || tutorial?.storage_instructions) && (
            <div className="grid sm:grid-cols-3 gap-6 pt-5 border-t border-[#E3DFD3]">
              {tutorial.common_mistakes && (
                <div>
                  <h4 className="font-display text-base font-semibold text-[#9B3409] mb-1.5">
                    Common mistakes & fixes
                  </h4>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">{tutorial.common_mistakes}</p>
                </div>
              )}
              {tutorial.serving_instructions && (
                <div>
                  <h4 className="font-display text-base font-semibold text-[#1E4D38] mb-1.5">
                    Serving instructions
                  </h4>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">{tutorial.serving_instructions}</p>
                </div>
              )}
              {tutorial.storage_instructions && (
                <div>
                  <h4 className="font-display text-base font-semibold text-[#1C241E] mb-1.5">
                    Storage instructions
                  </h4>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">{tutorial.storage_instructions}</p>
                </div>
              )}
            </div>
          )}

          {/* Glossary of Cooking Words */}
          {learningMode === 'zero' && tutorial?.glossary && tutorial.glossary.length > 0 && (
            <div className="pt-5 border-t border-[#E3DFD3]">
              <h4 className="font-display text-base font-semibold text-[#1C241E] mb-3">
                Simple cooking words explained
              </h4>
              <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                {tutorial.glossary.map((g, idx) => (
                  <div key={idx} className="pb-2 border-b border-[#EAE6DA]">
                    <dt className="font-semibold text-[#1E4D38]">{g.term}</dt>
                    <dd className="text-[#4F5A51] text-xs leading-relaxed mt-0.5">{g.meaning}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {(recipe.health_benefits || recipe.cooking_tips) && (
            <div className="grid sm:grid-cols-2 gap-6 pt-5 border-t border-[#E3DFD3]">
              {recipe.health_benefits && (
                <div>
                  <h4 className="font-display text-base font-semibold text-[#1E4D38] mb-1.5">
                    Health benefits
                  </h4>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">{recipe.health_benefits}</p>
                </div>
              )}
              {recipe.cooking_tips && (
                <div>
                  <h4 className="font-display text-base font-semibold text-[#1C241E] mb-1.5">
                    Cooking tips
                  </h4>
                  <p className="text-sm text-[#4F5A51] leading-relaxed">{recipe.cooking_tips}</p>
                </div>
              )}
            </div>
          )}

          {recipe.source_citations && recipe.source_citations.length > 0 && (
            <div className="pt-4 border-t border-[#E3DFD3]">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#1E4D38] mb-2">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Grounded culinary references</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#4F5A51]">
                {recipe.source_citations.map((c, idx) => (
                  <li key={idx}>
                    {c.documentName} · excerpt {c.chunkIndex + 1}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-[#6B756D]">
            Nutrition figures are AI-generated estimates for home meal planning only and are not medical advice.
          </p>
        </div>
      </div>
    </div>
  );
}
