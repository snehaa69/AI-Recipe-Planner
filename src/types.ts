export type AppTab =
  | 'dashboard'
  | 'thali'
  | 'sauces'
  | 'library'
  | 'generator'
  | 'chat'
  | 'planner'
  | 'nutrition'
  | 'saved'
  | 'knowledge'
  | 'profile';

export interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  phone: string;
  preferred_language: string;
  dietary_preference: string;
  health_goal: string;
  family_size: number;
  daily_calorie_target: number;
  budget_tier: 'Budget' | 'Moderate' | 'Premium';
  cooking_experience: 'Complete Beginner' | 'Basic Learner' | 'Intermediate' | 'Experienced';
  allergies: string;
  kitchen_equipment: string;
  onboarding_completed: boolean;
  created_at: string;
}

export interface RagCitation {
  documentId: string;
  documentName: string;
  category: string;
  chunkIndex: number;
  excerpt: string;
  score: number;
}

export interface RecipeTutorialStep {
  title: string;
  instruction: string;
  needed: string;
  utensil: string;
  flame: string;
  duration_min: number;
  done_cue: string;
  stage_type?: string;
  what_you_see?: string;
  image_url?: string;
}

export interface IngredientGuideItem {
  name: string;
  what_it_is: string;
  how_to_measure: string;
  alternative?: string;
}

export interface UtensilGuideItem {
  name: string;
  purpose: string;
  safety_tip?: string;
}

export interface RecipeTutorial {
  equipment?: string[];
  prep_instructions?: string;
  detailed_steps?: RecipeTutorialStep[];
  ingredient_guides?: IngredientGuideItem[];
  utensil_guides?: UtensilGuideItem[];
  common_mistakes?: string;
  serving_instructions?: string;
  storage_instructions?: string;
  glossary?: Array<{ term: string; meaning: string }>;
  homemade_notes?: string;
}

export interface Recipe {
  id: string;
  user_id: string | null;
  is_public: boolean;
  is_owner: boolean;
  is_favorite: boolean;
  title: string;
  language: string;
  cuisine: string;
  diet_type: string;
  budget_level: string;
  category?: string;
  prep_time_min: number;
  cook_time_min: number;
  difficulty: string;
  servings: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  image_url: string;
  description: string;
  ingredients: string[];
  steps: string[];
  health_benefits: string;
  cooking_tips: string;
  source_citations: RagCitation[];
  tutorial?: RecipeTutorial;
  sauce_tags?: string[];
  dependencies?: RecipeDependency[];
  quick_steps?: string[];
  created_at: string;
}

export interface RecipeDependency {
  component: string;
  role: string;
  summary: string;
  estimated_min: number;
  linked_sauce_name?: string;
}

export interface Sauce {
  id: string;
  user_id: string | null;
  is_public: boolean;
  is_owner: boolean;
  name: string;
  family: string;
  cuisine: string;
  diet_type: string;
  prep_time_min: number;
  cook_time_min: number;
  temperature_note: string;
  consistency_cue: string;
  shelf_life: string;
  storage_instructions: string;
  common_mistakes: string;
  description: string;
  image_url: string;
  ingredients: string[];
  steps: RecipeTutorialStep[];
  used_in_dishes: string[];
  created_at: string;
}

export interface RecipeCollection {
  id: string;
  name: string;
  recipe_count: number;
  created_at: string;
}

export interface ThaliDish {
  id: string;
  role: string;
  title: string;
  image_url?: string;
  prep_time_min: number;
  cook_time_min: number;
  difficulty: string;
  flame_level: string;
  equipment: string[];
  ingredients: string[];
  steps: RecipeTutorialStep[];
  cooking_tips: string;
  common_mistakes: string;
  ready_cue: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface ThaliScheduleStep {
  step_number: number;
  dish_name: string;
  phase: string;
  mode: string;
  duration_min: number;
  flame: string;
  instruction: string;
  safety_note: string;
}

export interface Thali {
  id: string;
  user_id: string | null;
  is_public: boolean;
  is_owner: boolean;
  is_favorite: boolean;
  thali_type: string;
  title: string;
  language: string;
  servings: number;
  diet_preference: string;
  budget_level: string;
  description: string;
  image_url: string;
  total_prep_min: number;
  total_cook_min: number;
  dishes: ThaliDish[];
  schedule: ThaliScheduleStep[];
  presentation_guide?: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  language: string;
  message_count?: number;
  created_at?: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  language: string;
  citations: RagCitation[];
  created_at: string;
}

export interface MealSlot {
  name: string;
  calories: number;
  time_min: number;
  notes: string;
}

export interface MealPlanDay {
  day: string;
  breakfast: MealSlot;
  lunch: MealSlot;
  snack: MealSlot;
  dinner: MealSlot;
}

export interface ShoppingItem {
  item: string;
  quantity: string;
  category: string;
  checked: boolean;
}

export interface MealPlan {
  id: string;
  title: string;
  plan_type: 'daily' | 'weekly';
  budget: string;
  diet_preference: string;
  health_goal: string;
  family_size: number;
  available_ingredients: string;
  language: string;
  plan: {
    title: string;
    summary: string;
    days: MealPlanDay[];
  };
  shopping_list: ShoppingItem[];
  created_at: string;
  updated_at: string;
}

export interface NutritionLog {
  id: string;
  log_date: string;
  meal_type: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';
  food_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  notes: string;
  created_at: string;
}

export interface NutritionAnalysis {
  food_name: string;
  serving_description: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  healthy_tips: string;
  substitutions: Array<{ original: string; substitute: string; benefit: string }>;
  disclaimer: string;
}

export interface KnowledgeDoc {
  id: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  chunk_count: number;
  category: string;
  created_at: string;
}

export interface AiProviderInfo {
  provider: string;
  model: string;
  configured: boolean;
}
