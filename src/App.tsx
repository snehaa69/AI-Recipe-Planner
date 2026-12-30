/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Menu, Globe, Search, UserCircle, LogOut } from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import { SUPPORTED_LANGUAGES } from './lib/languages';
import { AuthView } from './components/AuthView';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { ThaliPlannerView } from './components/ThaliPlannerView';
import { SauceAcademyView } from './components/SauceAcademyView';
import { RecipeLibraryView } from './components/RecipeLibraryView';
import { RecipeGeneratorView } from './components/RecipeGeneratorView';
import { ChatView } from './components/ChatView';
import { MealPlannerView } from './components/MealPlannerView';
import { NutritionView } from './components/NutritionView';
import { SavedRecipesView } from './components/SavedRecipesView';
import { KnowledgeBaseView } from './components/KnowledgeBaseView';
import { ProfileView } from './components/ProfileView';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { CookingOnboardingModal } from './components/CookingOnboardingModal';
import { InteractiveCookingMode } from './components/InteractiveCookingMode';
import type {
  AiProviderInfo,
  AppTab,
  Recipe,
  RecipeTutorialStep,
  Sauce,
  Thali,
  ThaliDish,
  ThaliScheduleStep,
  User,
} from './types';

interface CookingSession {
  recipe: Recipe;
  targetType: 'recipe' | 'thali_dish' | 'thali_schedule';
  targetId: string;
  detailedSteps?: RecipeTutorialStep[];
  scheduleSteps?: ThaliScheduleStep[];
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [aiInfo, setAiInfo] = useState<AiProviderInfo | null>(null);
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false);
  const [smsProviderConfigured, setSmsProviderConfigured] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [selectedLanguage, setSelectedLanguage] = useState('English');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [cookingSession, setCookingSession] = useState<CookingSession | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [chatFocusTick, setChatFocusTick] = useState(0);
  const [searchFocusTick, setSearchFocusTick] = useState(0);
  const [librarySauceFilter, setLibrarySauceFilter] = useState('');
  const [selectedSauceQuery, setSelectedSauceQuery] = useState('');

  useEffect(() => {
    let mounted = true;
    const boot = async () => {
      try {
        const health = await apiRequest<{
          ai: AiProviderInfo;
          auth: { googleOAuthConfigured: boolean; smsProviderConfigured: boolean };
        }>('/api/health');
        if (mounted) {
          setAiInfo(health.ai);
          setGoogleOAuthConfigured(health.auth.googleOAuthConfigured);
          setSmsProviderConfigured(health.auth.smsProviderConfigured);
        }
      } catch {
        // Continue to auth check
      }

      try {
        const me = await apiRequest<{ user: User; ai: AiProviderInfo }>('/api/auth/me');
        if (mounted) {
          setUser(me.user);
          setSelectedLanguage(me.user.preferred_language || 'English');
          setAiInfo(me.ai);
        }
      } catch {
        if (mounted) setUser(null);
      } finally {
        if (mounted) setBooting(false);
      }
    };
    boot();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
    setSelectedRecipe(null);
    setActiveTab('dashboard');
  };

  const handleToggleFavorite = async (recipeId: string) => {
    try {
      const res = await apiRequest<{ is_favorite: boolean }>(`/api/recipes/${recipeId}/favorite`, {
        method: 'POST',
      });
      setSelectedRecipe((prev) =>
        prev && prev.id === recipeId ? { ...prev, is_favorite: res.is_favorite } : prev
      );
      setRefreshKey((k) => k + 1);
    } catch {
      // Ignore
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    try {
      await apiRequest(`/api/recipes/${recipeId}`, { method: 'DELETE' });
      setRefreshKey((k) => k + 1);
    } catch {
      // Ignore
    }
  };

  const handleOpenDashboardChatbot = () => {
    setActiveTab('dashboard');
    setChatFocusTick((t) => t + 1);
  };

  const handleOpenIngredientSearch = () => {
    setActiveTab('dashboard');
    setSearchFocusTick((t) => t + 1);
  };

  const startRecipeCooking = (recipe: Recipe) => {
    setCookingSession({
      recipe,
      targetType: 'recipe',
      targetId: recipe.id,
      detailedSteps: recipe.tutorial?.detailed_steps,
    });
  };

  const startSauceCooking = (sauce: Sauce) => {
    const asRecipe: Recipe = {
      id: sauce.id,
      user_id: sauce.user_id,
      is_public: sauce.is_public,
      is_owner: sauce.is_owner,
      is_favorite: false,
      title: sauce.name,
      language: selectedLanguage,
      cuisine: sauce.cuisine,
      category: 'Sauces and Dips',
      diet_type: sauce.diet_type,
      budget_level: 'Moderate',
      prep_time_min: sauce.prep_time_min,
      cook_time_min: sauce.cook_time_min,
      difficulty: 'Easy',
      servings: 4,
      calories: 0,
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
      image_url: sauce.image_url,
      description: sauce.description,
      ingredients: sauce.ingredients,
      steps: sauce.steps.map((s) => `${s.title}: ${s.instruction}`),
      health_benefits: '',
      cooking_tips: sauce.consistency_cue,
      source_citations: [],
      created_at: sauce.created_at,
    };
    setCookingSession({
      recipe: asRecipe,
      targetType: 'recipe',
      targetId: sauce.id,
      detailedSteps: sauce.steps,
    });
  };

  const openSauceAcademy = (sauceQuery?: string) => {
    setSelectedSauceQuery(sauceQuery || '');
    setActiveTab('sauces');
  };

  const filterRecipesBySauce = (sauceName: string) => {
    setLibrarySauceFilter(sauceName);
    setActiveTab('library');
  };

  const startDishCooking = (thali: Thali, dish: ThaliDish) => {
    const asRecipe: Recipe = {
      id: `${thali.id}:${dish.id}`,
      user_id: thali.user_id,
      is_public: thali.is_public,
      is_owner: thali.is_owner,
      is_favorite: thali.is_favorite,
      title: `${dish.title} (${thali.thali_type})`,
      language: thali.language,
      cuisine: thali.thali_type,
      category: dish.role,
      diet_type: thali.diet_preference,
      budget_level: thali.budget_level,
      prep_time_min: dish.prep_time_min,
      cook_time_min: dish.cook_time_min,
      difficulty: dish.difficulty,
      servings: thali.servings,
      calories: dish.calories,
      protein_g: dish.protein_g,
      carbs_g: dish.carbs_g,
      fat_g: dish.fat_g,
      fiber_g: dish.fiber_g,
      image_url: dish.image_url || '',
      description: dish.ready_cue,
      ingredients: dish.ingredients,
      steps: dish.steps.map((s) => `${s.title}: ${s.instruction}`),
      health_benefits: '',
      cooking_tips: dish.cooking_tips,
      source_citations: [],
      created_at: thali.created_at,
    };
    setCookingSession({
      recipe: asRecipe,
      targetType: 'thali_dish',
      targetId: `${thali.id}:${dish.id}`,
      detailedSteps: dish.steps,
    });
  };

  const startEntireThaliCooking = (thali: Thali) => {
    const dishChecklist = thali.dishes.map(
      (d) => `${d.role}: ${d.title} (${d.prep_time_min + d.cook_time_min}m)`
    );
    const asRecipe: Recipe = {
      id: thali.id,
      user_id: thali.user_id,
      is_public: thali.is_public,
      is_owner: thali.is_owner,
      is_favorite: thali.is_favorite,
      title: thali.title,
      language: thali.language,
      cuisine: thali.thali_type,
      category: 'Complete Thalis',
      diet_type: thali.diet_preference,
      budget_level: thali.budget_level,
      prep_time_min: thali.total_prep_min,
      cook_time_min: thali.total_cook_min,
      difficulty: 'Beginner Guided',
      servings: thali.servings,
      calories: thali.dishes.reduce((sum, d) => sum + Math.round(Number(d.calories || 0)), 0),
      protein_g: 0,
      carbs_g: 0,
      fat_g: 0,
      fiber_g: 0,
      image_url: thali.image_url,
      description: thali.description,
      ingredients: dishChecklist,
      steps: thali.schedule.map((s) => `${s.dish_name}: ${s.instruction}`),
      health_benefits: '',
      cooking_tips: 'Never leave an active gas stove flame unattended.',
      source_citations: [],
      created_at: thali.created_at,
    };
    setCookingSession({
      recipe: asRecipe,
      targetType: 'thali_schedule',
      targetId: thali.id,
      scheduleSteps: thali.schedule,
    });
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#FAF8F2] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-semibold text-[#1C241E]">SmartChef AI</p>
          <p className="text-xs text-[#6B756D]">Preparing your kitchen…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        googleOAuthConfigured={googleOAuthConfigured}
        smsProviderConfigured={smsProviderConfigured}
        onAuthenticated={(u) => {
          setUser(u);
          setSelectedLanguage(u.preferred_language || 'English');
          setActiveTab('dashboard');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F2] flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenDashboardChatbot={handleOpenDashboardChatbot}
        onOpenIngredientSearch={handleOpenIngredientSearch}
        user={user}
        onLogout={handleLogout}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header: SmartChef AI logo, search bar, language selector, profile, logout */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 lg:px-8 bg-[#FAF8F2]/95 backdrop-blur-xs border-b border-[#E3DFD3] flex items-center justify-between gap-3 sm:gap-5">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-[#4F5A51] hover:bg-[#E8F1E8]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="font-display text-lg font-semibold text-[#1C241E] whitespace-nowrap shrink-0 lg:hidden"
            >
              SmartChef AI
            </button>
          </div>

          <div className="relative flex-1 max-w-md hidden sm:block">
            <Search className="w-4 h-4 text-[#6B756D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeTab !== 'dashboard') setActiveTab('dashboard');
              }}
              placeholder="Search recipes or ingredients..."
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative flex items-center">
              <Globe className="w-4 h-4 text-[#2D6A4F] absolute left-2.5 pointer-events-none" />
              <select
                aria-label="Select display and recipe language"
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                className="pl-8 pr-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F] max-w-[140px] sm:max-w-none"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.native})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Open user profile"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#E8F1E8] text-xs font-medium text-[#1C241E] whitespace-nowrap transition-colors"
            >
              <UserCircle className="w-4 h-4 text-[#2D6A4F]" />
              <span className="hidden md:inline max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Logout"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-xs font-medium text-[#4F5A51] hover:text-[#9B3409] whitespace-nowrap transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 max-w-[1400px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              user={user}
              selectedLanguage={selectedLanguage}
              searchQuery={searchQuery}
              onSearchQueryChange={setSearchQuery}
              onNavigate={setActiveTab}
              onOpenRecipe={setSelectedRecipe}
              onStartCooking={startRecipeCooking}
              refreshKey={refreshKey}
              chatFocusTick={chatFocusTick}
              searchFocusTick={searchFocusTick}
            />
          )}

          {activeTab === 'thali' && (
            <ThaliPlannerView
              user={user}
              selectedLanguage={selectedLanguage}
              onStartDishCooking={startDishCooking}
              onStartEntireThaliCooking={startEntireThaliCooking}
            />
          )}

          {activeTab === 'sauces' && (
            <SauceAcademyView
              selectedLanguage={selectedLanguage}
              initialSauceQuery={selectedSauceQuery}
              onStartSauceCooking={startSauceCooking}
              onFilterRecipesBySauce={filterRecipesBySauce}
            />
          )}

          {activeTab === 'library' && (
            <RecipeLibraryView
              onOpenRecipe={setSelectedRecipe}
              onStartCooking={startRecipeCooking}
              onOpenThaliPlanner={() => setActiveTab('thali')}
              onOpenSauceAcademy={openSauceAcademy}
              onOpenGenerator={() => setActiveTab('generator')}
              initialSauceFilter={librarySauceFilter}
              refreshKey={refreshKey}
            />
          )}

          {activeTab === 'generator' && (
            <RecipeGeneratorView
              user={user}
              selectedLanguage={selectedLanguage}
              onRecipeCreated={(recipe) => {
                setSelectedRecipe(recipe);
                setRefreshKey((k) => k + 1);
              }}
            />
          )}

          {activeTab === 'chat' && <ChatView defaultLanguage={selectedLanguage} />}

          {activeTab === 'planner' && (
            <MealPlannerView user={user} selectedLanguage={selectedLanguage} />
          )}

          {activeTab === 'nutrition' && (
            <NutritionView user={user} selectedLanguage={selectedLanguage} />
          )}

          {activeTab === 'saved' && (
            <SavedRecipesView onOpenRecipe={setSelectedRecipe} refreshKey={refreshKey} />
          )}

          {activeTab === 'knowledge' && <KnowledgeBaseView />}

          {activeTab === 'profile' && (
            <ProfileView
              user={user}
              aiInfo={aiInfo}
              onUserUpdated={(updated) => {
                setUser(updated);
                setSelectedLanguage(updated.preferred_language || selectedLanguage);
              }}
            />
          )}
        </main>
      </div>

      {selectedRecipe && (
        <RecipeDetailModal
          recipe={selectedRecipe}
          onClose={() => setSelectedRecipe(null)}
          onToggleFavorite={handleToggleFavorite}
          onDeleteRecipe={handleDeleteRecipe}
          onStartCooking={(recipe) => {
            setSelectedRecipe(null);
            startRecipeCooking(recipe);
          }}
          onOpenSauceAcademy={openSauceAcademy}
        />
      )}

      {cookingSession && (
        <InteractiveCookingMode
          recipe={cookingSession.recipe}
          language={selectedLanguage}
          targetType={cookingSession.targetType}
          targetId={cookingSession.targetId}
          detailedSteps={cookingSession.detailedSteps}
          scheduleSteps={cookingSession.scheduleSteps}
          onClose={() => setCookingSession(null)}
        />
      )}

      {user && !user.onboarding_completed && (
        <CookingOnboardingModal
          user={user}
          onComplete={(updated) => setUser(updated)}
        />
      )}
    </div>
  );
}
