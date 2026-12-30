import { GoogleGenAI } from '@google/genai';
import type { RagCitation } from './rag.ts';

const GEMINI_MODEL = 'gemini-helium';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function getActiveAiProviderInfo() {
  if (process.env.GROQ_API_KEY?.trim()) {
    return { provider: 'Groq API', model: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile', configured: true };
  }
  if (process.env.LM_STUDIO_URL?.trim()) {
    return { provider: 'LM Studio (Local)', model: process.env.LM_STUDIO_MODEL || 'local-model', configured: true };
  }
  if (process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') {
    return { provider: 'SmartChef Cloud AI', model: GEMINI_MODEL, configured: true };
  }
  return { provider: 'Not Configured', model: '', configured: false };
}

function validateSafeLocalUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('LM Studio URL must use http or https.');
  }
  return parsed.toString().replace(/\/+$/, '');
}

async function callOpenAiCompatible(opts: {
  baseUrl: string;
  apiKey?: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  jsonMode?: boolean;
}): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;

  const body: Record<string, unknown> = {
    model: opts.model,
    messages: [
      { role: 'system', content: opts.systemInstruction },
      { role: 'user', content: opts.userPrompt },
    ],
  };
  if (opts.jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(`${opts.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`AI upstream error (${res.status}): ${errText.slice(0, 200)}`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return data.choices?.[0]?.message?.content?.trim() || '';
}

async function generateTextUnified(opts: {
  systemInstruction: string;
  userPrompt: string;
  jsonSchema?: Record<string, unknown>;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<string> {
  // Optional Groq API routing if configured in server environment
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const historyText = opts.history?.length
      ? `${opts.history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')}\n\n`
      : '';
    return callOpenAiCompatible({
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: groqKey,
      model: process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile',
      systemInstruction: opts.systemInstruction,
      userPrompt: `${historyText}${opts.userPrompt}`,
      jsonMode: Boolean(opts.jsonSchema),
    });
  }

  // Optional LM Studio routing if configured in server environment
  const lmUrl = process.env.LM_STUDIO_URL?.trim();
  if (lmUrl) {
    const safeBase = validateSafeLocalUrl(lmUrl).replace(/\/chat\/completions$/, '');
    const historyText = opts.history?.length
      ? `${opts.history.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n')}\n\n`
      : '';
    return callOpenAiCompatible({
      baseUrl: safeBase.endsWith('/v1') ? safeBase : `${safeBase}/v1`,
      model: process.env.LM_STUDIO_MODEL?.trim() || 'local-model',
      systemInstruction: opts.systemInstruction,
      userPrompt: `${historyText}${opts.userPrompt}`,
      jsonMode: Boolean(opts.jsonSchema),
    });
  }

  // Primary runtime AI via @google/genai Interactions API
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('AI service is not configured. Please check GEMINI_API_KEY in Settings > Secrets.');
  }

  let input: unknown = opts.userPrompt;
  if (opts.history && opts.history.length > 0 && !opts.jsonSchema) {
    const turns = opts.history.slice(-10).map((m) =>
      m.role === 'user'
        ? { type: 'user_input', content: [{ type: 'text', text: m.content }] }
        : { type: 'model_output', content: [{ type: 'text', text: m.content }] }
    );
    turns.push({ type: 'user_input', content: [{ type: 'text', text: opts.userPrompt }] });
    input = turns;
  }

  const requestParams: Record<string, unknown> = {
    model: GEMINI_MODEL,
    input,
    system_instruction: opts.systemInstruction,
    store: false,
  };

  if (opts.jsonSchema) {
    requestParams.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: opts.jsonSchema,
    };
  }

  const interaction = (await ai.interactions.create({
    ...(requestParams as Parameters<typeof ai.interactions.create>[0]),
    stream: false,
  })) as { output_text?: string };

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('No response was returned from the AI assistant. Please try again.');
  }
  return text;
}

export async function extractPdfTextWithGemini(base64Data: string, mimeType: string): Promise<string> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('PDF indexing requires GEMINI_API_KEY to be configured in Settings > Secrets.');
  }
  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    input: [
      { type: 'document', mime_type: mimeType || 'application/pdf', data: base64Data },
      {
        type: 'text',
        text: 'Extract all readable culinary, recipe, nutrition, and reference text from this PDF accurately without summarizing or adding commentary.',
      },
    ],
    system_instruction: 'Return verbatim extracted text organized with blank lines between sections.',
    store: false,
  });
  return interaction.output_text?.trim() || '';
}

export async function chatWithAssistant(opts: {
  message: string;
  language: string;
  dietPreference: string;
  cookingExperience?: string;
  allergies?: string;
  kitchenEquipment?: string;
  budget?: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  citations: RagCitation[];
}) {
  const experience = opts.cookingExperience || 'Complete Beginner';
  const langDirective =
    opts.language === 'Auto' || !opts.language
      ? 'Automatically detect the language used by the user (supporting English, Kannada, Hindi, Marathi, Tamil, Telugu, Malayalam, Bengali, Gujarati, and Punjabi) and respond naturally in that exact same language and script.'
      : `Always respond in ${opts.language} using its native script (if ${opts.language} is an Indian language).`;

  const experienceDirective =
    experience === 'Complete Beginner'
      ? `USER EXPERIENCE LEVEL: Complete Beginner (has never cooked before).
Be a warm, patient personal cooking teacher—never assume the user knows ANY basic cooking terms or techniques!
- Start reassuringly when appropriate (e.g. "Don't worry! I'll teach you from the beginning.").
- Use very simple everyday words and explain unfamiliar terms (like "simmer", "sauté", "tempering/tadka").
- Clearly state difficulty, cooking time, and "Things you need" with exact measurements (cups, teaspoons, tablespoons).
- Explain how to switch on a gas stove or induction cooktop safely, which flame/heat level to pick (low/medium/high), and which utensil to use.
- Explain how to wash, peel, and safely cut vegetables, and how to wash rice/lentils.
- Explain how to tell when food is properly cooked (visual, texture, aroma, or taste test).
- Include 1–2 common mistakes beginners make and how to avoid them.
- Break recipes into numbered simple steps (Step 1, Step 2, …) that are easy to follow one at a time.`
      : experience === 'Basic Learner'
      ? `USER EXPERIENCE LEVEL: Basic Learner (knows a few simple recipes). Use clear, friendly step-by-step instructions, explain flame levels, timing cues, and brief tips to avoid common mistakes.`
      : `USER EXPERIENCE LEVEL: ${experience}. Adapt detail and pacing accordingly while keeping steps crisp, practical, and clear.`;

  const ragContext =
    opts.citations.length > 0
      ? `\n\nVERIFIED KNOWLEDGE BASE EXCERPTS (cite these accurately by exact document name only when you use their facts—never invent sources):\n${opts.citations
          .map((c, i) => `[Source ${i + 1}: ${c.documentName}, excerpt #${c.chunkIndex + 1}]\n${c.excerpt}`)
          .join('\n\n')}`
      : '\n\nNo knowledge base excerpts matched this query directly. Do not fabricate document citations.';

  const systemInstruction = `You are SmartChef AI, a warm, patient multilingual personal cooking teacher and nutrition assistant.
${langDirective}
${experienceDirective}
User profile:
- Dietary preference: ${opts.dietPreference || 'Vegetarian'}
- Allergies / restrictions to strictly avoid: ${opts.allergies || 'None listed'}
- Available kitchen equipment: ${opts.kitchenEquipment || 'Standard stove, pan, pot, knife, chopping board'}
- Budget preference: ${opts.budget || 'Moderate'}

EMERGENCY COOKING HELP & SAFETY:
If the user asks about burning food, smoke, oil splatter, overheating, too much salt/spice, mushy rice, or kitchen accidents:
- First prioritize immediate safety (turn off gas/induction heat when safe, never pour water on an oil/grease fire, step back from hot steam or splattering oil).
- Then give calm, practical step-by-step fixes to rescue the dish.

When sharing recipes, include approximate nutrition estimates with a gentle reminder that values are estimates and not medical advice.
Use clean readable formatting without excessive markdown hashes or decorative clutter.${ragContext}`;

  const reply = await generateTextUnified({
    systemInstruction,
    userPrompt: opts.message,
    history: opts.history,
  });

  return reply;
}

export interface TutorialStepPayload {
  title: string;
  instruction: string;
  needed: string;
  utensil: string;
  flame: string;
  duration_min: number;
  done_cue: string;
  stage_type?: string;
  what_you_see?: string;
}

export interface GeneratedRecipePayload {
  title: string;
  cuisine: string;
  category: string;
  diet_type: string;
  budget_level: string;
  prep_time_min: number;
  cook_time_min: number;
  difficulty: string;
  servings: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  description: string;
  ingredients: string[];
  equipment: string[];
  prep_instructions: string;
  homemade_notes: string;
  ingredient_guides: Array<{ name: string; what_it_is: string; how_to_measure: string; alternative: string }>;
  utensil_guides: Array<{ name: string; purpose: string; safety_tip: string }>;
  sauce_tags: string[];
  dependencies: Array<{ component: string; role: string; summary: string; estimated_min: number; linked_sauce_name: string }>;
  quick_steps: string[];
  steps: string[];
  detailed_steps: TutorialStepPayload[];
  health_benefits: string;
  cooking_tips: string;
  common_mistakes: string;
  serving_instructions: string;
  storage_instructions: string;
  glossary: Array<{ term: string; meaning: string }>;
}

export async function generateStructuredRecipe(opts: {
  ingredients: string;
  dietPreference: string;
  language: string;
  cuisine: string;
  budget: string;
  servings: number;
  maxTimeMin: number;
  cookingExperience?: string;
  allergies?: string;
  kitchenEquipment?: string;
  citations: RagCitation[];
}): Promise<GeneratedRecipePayload> {
  const experience = opts.cookingExperience || 'Complete Beginner';
  const ragBlock = opts.citations.length
    ? `\nReference notes from trusted kitchen docs (incorporate accurate tips if relevant):\n${opts.citations
        .map((c) => `- ${c.documentName}: ${c.excerpt}`)
        .join('\n')}`
    : '';

  const schema = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      cuisine: { type: 'string' },
      category: { type: 'string' },
      diet_type: { type: 'string' },
      budget_level: { type: 'string' },
      prep_time_min: { type: 'integer' },
      cook_time_min: { type: 'integer' },
      difficulty: { type: 'string' },
      servings: { type: 'integer' },
      calories: { type: 'integer' },
      protein_g: { type: 'number' },
      carbs_g: { type: 'number' },
      fat_g: { type: 'number' },
      fiber_g: { type: 'number' },
      description: { type: 'string' },
      ingredients: { type: 'array', items: { type: 'string' } },
      equipment: { type: 'array', items: { type: 'string' } },
      prep_instructions: { type: 'string' },
      homemade_notes: { type: 'string' },
      ingredient_guides: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            what_it_is: { type: 'string' },
            how_to_measure: { type: 'string' },
            alternative: { type: 'string' },
          },
          required: ['name', 'what_it_is', 'how_to_measure', 'alternative'],
        },
      },
      utensil_guides: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            purpose: { type: 'string' },
            safety_tip: { type: 'string' },
          },
          required: ['name', 'purpose', 'safety_tip'],
        },
      },
      sauce_tags: { type: 'array', items: { type: 'string' } },
      dependencies: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            component: { type: 'string' },
            role: { type: 'string' },
            summary: { type: 'string' },
            estimated_min: { type: 'integer' },
            linked_sauce_name: { type: 'string' },
          },
          required: ['component', 'role', 'summary', 'estimated_min', 'linked_sauce_name'],
        },
      },
      quick_steps: { type: 'array', items: { type: 'string' } },
      steps: { type: 'array', items: { type: 'string' } },
      detailed_steps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            instruction: { type: 'string' },
            needed: { type: 'string' },
            utensil: { type: 'string' },
            flame: { type: 'string' },
            duration_min: { type: 'integer' },
            done_cue: { type: 'string' },
            stage_type: { type: 'string' },
            what_you_see: { type: 'string' },
          },
          required: ['title', 'instruction', 'needed', 'utensil', 'flame', 'duration_min', 'done_cue', 'stage_type', 'what_you_see'],
        },
      },
      health_benefits: { type: 'string' },
      cooking_tips: { type: 'string' },
      common_mistakes: { type: 'string' },
      serving_instructions: { type: 'string' },
      storage_instructions: { type: 'string' },
      glossary: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            term: { type: 'string' },
            meaning: { type: 'string' },
          },
          required: ['term', 'meaning'],
        },
      },
    },
    required: [
      'title', 'cuisine', 'category', 'diet_type', 'budget_level', 'prep_time_min', 'cook_time_min',
      'difficulty', 'servings', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g',
      'description', 'ingredients', 'equipment', 'prep_instructions', 'homemade_notes',
      'ingredient_guides', 'utensil_guides', 'sauce_tags', 'dependencies', 'quick_steps', 'steps', 'detailed_steps',
      'health_benefits', 'cooking_tips', 'common_mistakes', 'serving_instructions', 'storage_instructions', 'glossary',
    ],
  };

  const beginnerGuidance =
    `CRITICAL RULE — FROM RAW INGREDIENTS TO FINISHED DISH:
Never skip ANY preparation stage and assume ZERO prior cooking knowledge (user experience: "${experience}").
Always start from raw ingredients:
1. Selecting and measuring raw ingredients accurately (explain cup/teaspoon/tablespoon leveling).
2. Washing, soaking (exact duration), draining, peeling, cutting, grinding (mixer/wet grinder + exact water added + batter consistency), mixing, fermenting (duration + fermentation test), kneading, resting, rolling, steaming, frying safely, or baking temperature/testing—whichever stages apply to the dish.
3. For recipes needing prepared bases (e.g., dosa/idli batter, white sauce, marinara sauce, pizza dough, paneer, garam masala, chutney, cooked dal/rice), ALWAYS teach how to make that base from scratch AND list every prerequisite stage in dependencies[] (use linked_sauce_name when it uses a sauce like "White Sauce / Béchamel", "Red Pasta Sauce", "Marinara Sauce", "Coconut Chutney", "Schezwan Sauce", etc., else empty string "").
4. Also provide quick_steps[] (3–6 concise steps for Quick Recipe Mode experienced cooks) AND detailed_steps[] (complete Learn From Zero beginner steps).
5. Populate stage_type on every step using one of: "measure", "wash", "soak", "drain", "chop", "grind", "mix", "ferment", "knead", "roll", "temper", "cook", "steam", "fry", "bake", "serve".
6. Populate what_you_see on every step describing visually (color, bubbles, texture, thickness, steam, sound) what a beginner should see at that exact moment.
7. Populate ingredient_guides and utensil_guides with safety tips.
8. Include sauce_tags[] naming any matching sauces/chutneys/bases used in this dish.`;

  const systemInstruction = `You are SmartChef AI, an expert home-cooking chef, patient personal cooking teacher, and nutrition planner.
Generate ONE practical, delicious, authentic recipe tutorial written strictly in ${opts.language || 'English'} (all user-facing fields in ${opts.language || 'English'}).
${beginnerGuidance}
Set category to one of: "Breakfast", "Lunch", "Dinner", "Snacks", "Desserts", "Beverages", or "Festival Foods".
Keep diet_type one of: "Vegetarian", "Non-Vegetarian", "Vegan", or "Jain" (if Jain, strictly avoid onion, garlic, potato, and root vegetables).
Strictly avoid these user allergies/restrictions: ${opts.allergies || 'None listed'}.
Prefer equipment from: ${opts.kitchenEquipment || 'Standard stove, pan, pot, knife, chopping board'}.
Keep budget_level one of: "Budget", "Moderate", or "Premium".
Keep difficulty one of: "Easy", "Medium", or "Hard".
Ensure steps[] matches detailed_steps[] as clear numbered summary sentences.
Calories and macro values must be realistic per-serving estimates.
Mention in health_benefits that values are estimates and not medical advice.${ragBlock}`;

  const prompt = `Available home ingredients: ${opts.ingredients}
Dietary preference: ${opts.dietPreference}
Preferred cuisine style: ${opts.cuisine || 'Indian Home Style'}
Budget: ${opts.budget}
Servings: ${opts.servings}
Maximum total cooking time: ${opts.maxTimeMin} minutes`;

  const raw = await generateTextUnified({
    systemInstruction,
    userPrompt: prompt,
    jsonSchema: schema,
  });

  const parsed = JSON.parse(raw) as GeneratedRecipePayload;
  if ((!parsed.steps || parsed.steps.length === 0) && Array.isArray(parsed.detailed_steps)) {
    parsed.steps = parsed.detailed_steps.map((s) => `${s.title}: ${s.instruction}`);
  }
  return parsed;
}

export interface MealPlanDay {
  day: string;
  breakfast: { name: string; calories: number; time_min: number; notes: string };
  lunch: { name: string; calories: number; time_min: number; notes: string };
  snack: { name: string; calories: number; time_min: number; notes: string };
  dinner: { name: string; calories: number; time_min: number; notes: string };
}

export interface ShoppingListItem {
  item: string;
  quantity: string;
  category: string;
  checked: boolean;
}

export interface GeneratedMealPlanPayload {
  title: string;
  summary: string;
  days: MealPlanDay[];
  shopping_list: ShoppingListItem[];
}

export async function generateSmartMealPlan(opts: {
  planType: 'daily' | 'weekly';
  budget: string;
  dietPreference: string;
  healthGoal: string;
  familySize: number;
  availableIngredients: string;
  language: string;
}): Promise<GeneratedMealPlanPayload> {
  const numDays = opts.planType === 'daily' ? 1 : 7;
  const schema = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      summary: { type: 'string' },
      days: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            day: { type: 'string' },
            breakfast: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                calories: { type: 'integer' },
                time_min: { type: 'integer' },
                notes: { type: 'string' },
              },
              required: ['name', 'calories', 'time_min', 'notes'],
            },
            lunch: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                calories: { type: 'integer' },
                time_min: { type: 'integer' },
                notes: { type: 'string' },
              },
              required: ['name', 'calories', 'time_min', 'notes'],
            },
            snack: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                calories: { type: 'integer' },
                time_min: { type: 'integer' },
                notes: { type: 'string' },
              },
              required: ['name', 'calories', 'time_min', 'notes'],
            },
            dinner: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                calories: { type: 'integer' },
                time_min: { type: 'integer' },
                notes: { type: 'string' },
              },
              required: ['name', 'calories', 'time_min', 'notes'],
            },
          },
          required: ['day', 'breakfast', 'lunch', 'snack', 'dinner'],
        },
      },
      shopping_list: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'string' },
            quantity: { type: 'string' },
            category: { type: 'string' },
            checked: { type: 'boolean' },
          },
          required: ['item', 'quantity', 'category', 'checked'],
        },
      },
    },
    required: ['title', 'summary', 'days', 'shopping_list'],
  };

  const systemInstruction = `You are SmartChef AI, a practical Indian family meal planner.
Generate a realistic ${numDays}-day meal plan in ${opts.language || 'English'} (keep day names readable like "Monday" or localized equivalent).
For each day provide breakfast, lunch, snack (evening snack), and dinner with realistic per-serving calories, cooking time in minutes, and a concise note.
Respect the dietary preference strictly (if Jain, zero onion, garlic, potato, or root veggies).
Build a consolidated shopping_list grouped by categories like Produce, Grains & Pulses, Dairy & Protein, Spices & Pantry with quantities scaled for ${opts.familySize} family member(s), all with checked: false.`;

  const prompt = `Plan type: ${opts.planType} (${numDays} day${numDays > 1 ? 's' : ''})
Budget: ${opts.budget}
Dietary preference: ${opts.dietPreference}
Health goal: ${opts.healthGoal}
Family size: ${opts.familySize}
Ingredients already available at home: ${opts.availableIngredients || 'Basic Indian pantry staples'}`;

  const raw = await generateTextUnified({
    systemInstruction,
    userPrompt: prompt,
    jsonSchema: schema,
  });

  return JSON.parse(raw) as GeneratedMealPlanPayload;
}

export interface NutritionEstimatePayload {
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

export async function analyzeNutritionAndSubstitutions(opts: {
  query: string;
  dietPreference: string;
  language: string;
}): Promise<NutritionEstimatePayload> {
  const schema = {
    type: 'object',
    properties: {
      food_name: { type: 'string' },
      serving_description: { type: 'string' },
      calories: { type: 'integer' },
      protein_g: { type: 'number' },
      carbs_g: { type: 'number' },
      fat_g: { type: 'number' },
      fiber_g: { type: 'number' },
      healthy_tips: { type: 'string' },
      substitutions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            original: { type: 'string' },
            substitute: { type: 'string' },
            benefit: { type: 'string' },
          },
          required: ['original', 'substitute', 'benefit'],
        },
      },
      disclaimer: { type: 'string' },
    },
    required: [
      'food_name', 'serving_description', 'calories', 'protein_g',
      'carbs_g', 'fat_g', 'fiber_g', 'healthy_tips', 'substitutions', 'disclaimer',
    ],
  };

  const systemInstruction = `You are SmartChef AI, a culinary nutrition estimation helper.
Respond in ${opts.language || 'English'}. Estimate macros and dietary fiber realistically for the described meal/ingredient, offer 3 practical healthy ingredient substitutions suitable for a ${opts.dietPreference || 'Vegetarian'} kitchen, and clearly state in disclaimer that values are AI-generated estimates and not medical advice.`;

  const raw = await generateTextUnified({
    systemInstruction,
    userPrompt: `Estimate nutrition and suggest healthier swaps for: ${opts.query}`,
    jsonSchema: schema,
  });

  return JSON.parse(raw) as NutritionEstimatePayload;
}

export interface ThaliDishPayload {
  id: string;
  role: string;
  title: string;
  prep_time_min: number;
  cook_time_min: number;
  difficulty: string;
  flame_level: string;
  equipment: string[];
  ingredients: string[];
  steps: TutorialStepPayload[];
  cooking_tips: string;
  common_mistakes: string;
  ready_cue: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
}

export interface ThaliScheduleStepPayload {
  step_number: number;
  dish_name: string;
  phase: string;
  mode: string;
  duration_min: number;
  flame: string;
  instruction: string;
  safety_note: string;
}

export interface GeneratedThaliPayload {
  title: string;
  description: string;
  total_prep_min: number;
  total_cook_min: number;
  presentation_guide: string;
  dishes: ThaliDishPayload[];
  schedule: ThaliScheduleStepPayload[];
}

export async function generateCompleteThali(opts: {
  thaliType: string;
  dietPreference: string;
  language: string;
  budget: string;
  servings: number;
  cookingExperience?: string;
  allergies?: string;
  kitchenEquipment?: string;
  citations: RagCitation[];
}): Promise<GeneratedThaliPayload> {
  const experience = opts.cookingExperience || 'Complete Beginner';
  const ragBlock = opts.citations.length
    ? `\nReference notes from trusted kitchen docs (incorporate accurate tips if relevant):\n${opts.citations
        .map((c) => `- ${c.documentName}: ${c.excerpt}`)
        .join('\n')}`
    : '';

  const schema = {
    type: 'object',
    properties: {
      title: { type: 'string' },
      description: { type: 'string' },
      total_prep_min: { type: 'integer' },
      total_cook_min: { type: 'integer' },
      presentation_guide: { type: 'string' },
      dishes: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            role: { type: 'string' },
            title: { type: 'string' },
            prep_time_min: { type: 'integer' },
            cook_time_min: { type: 'integer' },
            difficulty: { type: 'string' },
            flame_level: { type: 'string' },
            equipment: { type: 'array', items: { type: 'string' } },
            ingredients: { type: 'array', items: { type: 'string' } },
            steps: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  instruction: { type: 'string' },
                  needed: { type: 'string' },
                  utensil: { type: 'string' },
                  flame: { type: 'string' },
                  duration_min: { type: 'integer' },
                  done_cue: { type: 'string' },
                  stage_type: { type: 'string' },
                  what_you_see: { type: 'string' },
                },
                required: ['title', 'instruction', 'needed', 'utensil', 'flame', 'duration_min', 'done_cue', 'stage_type', 'what_you_see'],
              },
            },
            cooking_tips: { type: 'string' },
            common_mistakes: { type: 'string' },
            ready_cue: { type: 'string' },
            calories: { type: 'integer' },
            protein_g: { type: 'number' },
            carbs_g: { type: 'number' },
            fat_g: { type: 'number' },
            fiber_g: { type: 'number' },
          },
          required: [
            'id', 'role', 'title', 'prep_time_min', 'cook_time_min', 'difficulty', 'flame_level',
            'equipment', 'ingredients', 'steps', 'cooking_tips', 'common_mistakes', 'ready_cue',
            'calories', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g',
          ],
        },
      },
      schedule: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            step_number: { type: 'integer' },
            dish_name: { type: 'string' },
            phase: { type: 'string' },
            mode: { type: 'string' },
            duration_min: { type: 'integer' },
            flame: { type: 'string' },
            instruction: { type: 'string' },
            safety_note: { type: 'string' },
          },
          required: [
            'step_number', 'dish_name', 'phase', 'mode', 'duration_min', 'flame', 'instruction', 'safety_note',
          ],
        },
      },
    },
    required: ['title', 'description', 'total_prep_min', 'total_cook_min', 'presentation_guide', 'dishes', 'schedule'],
  };

  const systemInstruction = `You are SmartChef AI, an authentic Indian Thali planner and patient personal cooking teacher.
Generate a COMPLETE, balanced regional Indian Thali strictly in ${opts.language || 'English'} (keep dish ids short ASCII slugs like "dish-rice", "dish-dal").
User experience level: "${experience}". Teach EVERY dish FROM RAW INGREDIENTS TO FINISHED SERVING: selecting & measuring, washing, soaking, draining, grinding/kneading/chopping, cooking, tempering, and serving. Include stage_type (measure/wash/soak/drain/chop/grind/mix/ferment/knead/roll/temper/cook/steam/fry/bake/serve) and what_you_see on every step!

Include 6 to 8 authentic Thali components fitting "${opts.thaliType}" (Rice, Chapati/Roti, Dal/Sambar, Vegetable Curry, Dry Vegetable Palya, Rasam, Curd, Pickle, Papad, Chutney, Sweet/Dessert).
Populate presentation_guide explaining exactly how to arrange the Thali plate (center, top, left, right bowls, serving temperature, final garnish).
For Non-Vegetarian Thali, include an authentic non-vegetarian main curry alongside rice/roti and sides.
For Healthy Diet Thali, favor millets, light oil, steamed veggies, and balanced protein.
For Budget-Friendly Thali, use affordable everyday pantry staples.
For Vegetarian / Jain preferences: strictly respect "${opts.dietPreference}" (if Jain, ZERO onion, garlic, potato, or root vegetables).
Strictly avoid user allergies: ${opts.allergies || 'None listed'}.
Prefer equipment from: ${opts.kitchenEquipment || 'Gas stove, pressure cooker, pan, tawa, bowls, knife, chopping board'}.

CRITICAL SAFETY RULE FOR THE COOKING SCHEDULE:
Create an intelligent 7 to 10 step ordered schedule combining "Sequential" and "Safe Parallel" tasks (e.g., chopping vegetables or mixing curd/chutney while a pot rests off-heat or pressure releases—NEVER tell the user to leave an active gas stove flame unattended or leave the kitchen while oil/food is cooking). Always populate safety_note on every schedule step with clear beginner stove/knife safety guidance.${ragBlock}`;

  const prompt = `Thali type: ${opts.thaliType}
Dietary preference: ${opts.dietPreference}
Budget level: ${opts.budget}
Servings: ${opts.servings}
Language: ${opts.language}`;

  const raw = await generateTextUnified({
    systemInstruction,
    userPrompt: prompt,
    jsonSchema: schema,
  });

  return JSON.parse(raw) as GeneratedThaliPayload;
}

export interface GeneratedSaucePayload {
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
  ingredients: string[];
  steps: TutorialStepPayload[];
  used_in_dishes: string[];
}

export async function generateCustomSauce(opts: {
  sauceQuery: string;
  language: string;
  dietPreference: string;
}): Promise<GeneratedSaucePayload> {
  const schema = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      family: { type: 'string' },
      cuisine: { type: 'string' },
      diet_type: { type: 'string' },
      prep_time_min: { type: 'integer' },
      cook_time_min: { type: 'integer' },
      temperature_note: { type: 'string' },
      consistency_cue: { type: 'string' },
      shelf_life: { type: 'string' },
      storage_instructions: { type: 'string' },
      common_mistakes: { type: 'string' },
      description: { type: 'string' },
      ingredients: { type: 'array', items: { type: 'string' } },
      steps: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            instruction: { type: 'string' },
            needed: { type: 'string' },
            utensil: { type: 'string' },
            flame: { type: 'string' },
            duration_min: { type: 'integer' },
            done_cue: { type: 'string' },
            stage_type: { type: 'string' },
            what_you_see: { type: 'string' },
          },
          required: ['title', 'instruction', 'needed', 'utensil', 'flame', 'duration_min', 'done_cue', 'stage_type', 'what_you_see'],
        },
      },
      used_in_dishes: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'name', 'family', 'cuisine', 'diet_type', 'prep_time_min', 'cook_time_min',
      'temperature_note', 'consistency_cue', 'shelf_life', 'storage_instructions',
      'common_mistakes', 'description', 'ingredients', 'steps', 'used_in_dishes',
    ],
  };

  const systemInstruction = `You are SmartChef AI Sauce Academy instructor.
Teach how to prepare the requested sauce, dip, chutney, or curry base completely from raw scratch ingredients strictly in ${opts.language || 'English'}.
Include exact measurements, temperature control, how to spot the perfect consistency, common mistakes and fixes, food-safe storage & shelf life, and 4–6 dishes that use this sauce.`;

  const raw = await generateTextUnified({
    systemInstruction,
    userPrompt: `Sauce / dip to teach from scratch: ${opts.sauceQuery}\nDietary preference: ${opts.dietPreference}`,
    jsonSchema: schema,
  });

  return JSON.parse(raw) as GeneratedSaucePayload;
}
