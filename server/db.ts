import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'smartchef.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      phone TEXT DEFAULT '',
      preferred_language TEXT NOT NULL DEFAULT 'English',
      dietary_preference TEXT NOT NULL DEFAULT 'Vegetarian',
      health_goal TEXT NOT NULL DEFAULT 'Balanced Eating',
      family_size INTEGER NOT NULL DEFAULT 2,
      daily_calorie_target INTEGER NOT NULL DEFAULT 2000,
      budget_tier TEXT NOT NULL DEFAULT 'Moderate',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS phone_otps (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      is_public INTEGER NOT NULL DEFAULT 0,
      title TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'English',
      cuisine TEXT NOT NULL DEFAULT 'Indian',
      diet_type TEXT NOT NULL DEFAULT 'Vegetarian',
      budget_level TEXT NOT NULL DEFAULT 'Moderate',
      prep_time_min INTEGER NOT NULL DEFAULT 15,
      cook_time_min INTEGER NOT NULL DEFAULT 25,
      difficulty TEXT NOT NULL DEFAULT 'Easy',
      servings INTEGER NOT NULL DEFAULT 2,
      calories INTEGER NOT NULL DEFAULT 320,
      protein_g REAL NOT NULL DEFAULT 12,
      carbs_g REAL NOT NULL DEFAULT 42,
      fat_g REAL NOT NULL DEFAULT 10,
      fiber_g REAL NOT NULL DEFAULT 6,
      image_url TEXT DEFAULT '',
      description TEXT DEFAULT '',
      ingredients_json TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      health_benefits TEXT DEFAULT '',
      cooking_tips TEXT DEFAULT '',
      source_citations_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL,
      recipe_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, recipe_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'Auto',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'English',
      citations_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      plan_type TEXT NOT NULL DEFAULT 'weekly',
      budget TEXT NOT NULL DEFAULT 'Moderate',
      diet_preference TEXT NOT NULL DEFAULT 'Vegetarian',
      health_goal TEXT NOT NULL DEFAULT 'Balanced Eating',
      family_size INTEGER NOT NULL DEFAULT 2,
      available_ingredients TEXT DEFAULT '',
      language TEXT NOT NULL DEFAULT 'English',
      plan_json TEXT NOT NULL,
      shopping_list_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS nutrition_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      log_date TEXT NOT NULL,
      meal_type TEXT NOT NULL,
      food_name TEXT NOT NULL,
      calories INTEGER NOT NULL,
      protein_g REAL NOT NULL DEFAULT 0,
      carbs_g REAL NOT NULL DEFAULT 0,
      fat_g REAL NOT NULL DEFAULT 0,
      fiber_g REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      uploaded_by TEXT,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      category TEXT NOT NULL DEFAULT 'Nutrition Guide',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS document_chunks (
      id TEXT PRIMARY KEY,
      document_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      token_count INTEGER NOT NULL,
      keywords_json TEXT NOT NULL,
      FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS thalis (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      is_public INTEGER NOT NULL DEFAULT 0,
      thali_type TEXT NOT NULL,
      title TEXT NOT NULL,
      language TEXT NOT NULL DEFAULT 'English',
      servings INTEGER NOT NULL DEFAULT 2,
      diet_preference TEXT NOT NULL DEFAULT 'Vegetarian',
      budget_level TEXT NOT NULL DEFAULT 'Moderate',
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      total_prep_min INTEGER NOT NULL DEFAULT 25,
      total_cook_min INTEGER NOT NULL DEFAULT 45,
      dishes_json TEXT NOT NULL,
      schedule_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS thali_favorites (
      user_id TEXT NOT NULL,
      thali_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, thali_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (thali_id) REFERENCES thalis(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cooking_progress (
      user_id TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      current_step INTEGER NOT NULL DEFAULT 0,
      completed_steps_json TEXT NOT NULL DEFAULT '[]',
      checked_ingredients_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, target_type, target_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sauces (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      is_public INTEGER NOT NULL DEFAULT 0,
      name TEXT NOT NULL,
      family TEXT NOT NULL DEFAULT 'Classic Western',
      cuisine TEXT NOT NULL DEFAULT 'Continental',
      diet_type TEXT NOT NULL DEFAULT 'Vegetarian',
      prep_time_min INTEGER NOT NULL DEFAULT 10,
      cook_time_min INTEGER NOT NULL DEFAULT 15,
      temperature_note TEXT NOT NULL DEFAULT '',
      consistency_cue TEXT NOT NULL DEFAULT '',
      shelf_life TEXT NOT NULL DEFAULT '',
      storage_instructions TEXT NOT NULL DEFAULT '',
      common_mistakes TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      used_in_dishes_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS collections (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS collection_recipes (
      collection_id TEXT NOT NULL,
      recipe_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (collection_id, recipe_id),
      FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
      FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
    );
  `);

  ensureUserPersonalizationColumns();
  ensureRecipeTutorialColumns();
  ensureThaliAndProgressColumns();
  seedStarterRecipes();
  seedBaselineKnowledgeDocuments();
}

function ensureUserPersonalizationColumns() {
  const existing = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  const names = new Set(existing.map((c) => c.name));
  if (!names.has('cooking_experience')) {
    db.exec("ALTER TABLE users ADD COLUMN cooking_experience TEXT NOT NULL DEFAULT 'Complete Beginner';");
  }
  if (!names.has('allergies')) {
    db.exec("ALTER TABLE users ADD COLUMN allergies TEXT NOT NULL DEFAULT '';");
  }
  if (!names.has('kitchen_equipment')) {
    db.exec("ALTER TABLE users ADD COLUMN kitchen_equipment TEXT NOT NULL DEFAULT 'Gas stove, Pan, Pressure cooker, Knife, Chopping board';");
  }
  if (!names.has('onboarding_completed')) {
    db.exec('ALTER TABLE users ADD COLUMN onboarding_completed INTEGER NOT NULL DEFAULT 0;');
  }
}

function ensureRecipeTutorialColumns() {
  const existing = db.prepare('PRAGMA table_info(recipes)').all() as Array<{ name: string }>;
  const names = new Set(existing.map((c) => c.name));
  if (!names.has('category')) {
    db.exec("ALTER TABLE recipes ADD COLUMN category TEXT NOT NULL DEFAULT 'Lunch';");
  }
  if (!names.has('tutorial_json')) {
    db.exec("ALTER TABLE recipes ADD COLUMN tutorial_json TEXT NOT NULL DEFAULT '{}';");
  }
  if (!names.has('sauce_tags_json')) {
    db.exec("ALTER TABLE recipes ADD COLUMN sauce_tags_json TEXT NOT NULL DEFAULT '[]';");
  }
  if (!names.has('dependencies_json')) {
    db.exec("ALTER TABLE recipes ADD COLUMN dependencies_json TEXT NOT NULL DEFAULT '[]';");
  }
  if (!names.has('quick_steps_json')) {
    db.exec("ALTER TABLE recipes ADD COLUMN quick_steps_json TEXT NOT NULL DEFAULT '[]';");
  }
}

function ensureThaliAndProgressColumns() {
  const thaliCols = db.prepare('PRAGMA table_info(thalis)').all() as Array<{ name: string }>;
  const thaliNames = new Set(thaliCols.map((c) => c.name));
  if (!thaliNames.has('presentation_guide')) {
    db.exec("ALTER TABLE thalis ADD COLUMN presentation_guide TEXT NOT NULL DEFAULT '';");
  }

  const progCols = db.prepare('PRAGMA table_info(cooking_progress)').all() as Array<{ name: string }>;
  const progNames = new Set(progCols.map((c) => c.name));
  if (!progNames.has('paused')) {
    db.exec('ALTER TABLE cooking_progress ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;');
  }
}

function seedStarterRecipes() {
  const existing = db.prepare('SELECT COUNT(*) as count FROM recipes WHERE is_public = 1').get() as { count: number };
  if (existing.count > 0) return;

  const now = new Date().toISOString();
  const insert = db.prepare(`
    INSERT INTO recipes (
      id, user_id, is_public, title, language, cuisine, diet_type, budget_level,
      prep_time_min, cook_time_min, difficulty, servings,
      calories, protein_g, carbs_g, fat_g, fiber_g,
      image_url, description, ingredients_json, steps_json,
      health_benefits, cooking_tips, source_citations_json, created_at
    ) VALUES (?, NULL, 1, ?, 'English', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?)
  `);

  const starters = [
    {
      id: 'starter-moong-khichdi',
      title: 'Garden Vegetable Moong Khichdi',
      cuisine: 'North Indian',
      diet_type: 'Vegetarian',
      budget_level: 'Budget',
      prep_time_min: 12,
      cook_time_min: 22,
      difficulty: 'Easy',
      servings: 3,
      calories: 340,
      protein_g: 13.5,
      carbs_g: 54,
      fat_g: 7.5,
      fiber_g: 8.2,
      image_url: '/src/assets/images/recipe_veg_bowl_1798613300882.jpg',
      description: 'Comforting one-pot rice and yellow moong lentil dish simmered with cauliflower, carrots, peas, turmeric, and toasted cumin.',
      ingredients: [
        '1 cup basmati or sona masoori rice, rinsed',
        '1/2 cup yellow split moong dal, soaked 15 min',
        '1 cup mixed cauliflower florets, diced carrots, and green peas',
        '1 medium tomato, chopped',
        '1 tsp cumin seeds',
        '1/2 tsp turmeric powder',
        '1 tbsp ghee or cold-pressed sesame oil',
        '1 inch fresh ginger, grated',
        '4 cups warm water',
        'Salt to taste, fresh coriander and lime wedge to serve',
      ],
      steps: [
        'Heat ghee in a pressure cooker or heavy pot over medium heat. Crackles cumin seeds and sauté grated ginger for 30 seconds.',
        'Add chopped tomatoes and turmeric; cook until softened.',
        'Fold in cauliflower, carrots, peas, drained rice, and moong dal. Stir gently for 2 minutes.',
        'Pour in 4 cups warm water and season with salt. Pressure cook for 3 whistles (or simmer covered 22 minutes) until creamy.',
        'Let pressure release naturally, fluff gently, and serve warm with fresh coriander, lime juice, and plain yogurt.',
      ],
      health_benefits: 'Combines cereal grains and legumes to form a complete amino acid profile while remaining gentle on digestion and rich in soluble fiber.',
      cooking_tips: 'Toast the moong dal dry for 2 minutes before rinsing for a deeper nutty aroma. Add a splash of hot water when reheating leftovers.',
    },
    {
      id: 'starter-masala-dosa',
      title: 'Crisp Masala Dosa with Vegetable Sambar',
      cuisine: 'South Indian',
      diet_type: 'Vegan',
      budget_level: 'Budget',
      prep_time_min: 20,
      cook_time_min: 25,
      difficulty: 'Medium',
      servings: 4,
      calories: 390,
      protein_g: 11,
      carbs_g: 64,
      fat_g: 9.5,
      fiber_g: 7.4,
      image_url: '/src/assets/images/recipe_south_indian_1798613302185.jpg',
      description: 'Naturally fermented crispy rice-and-lentil crêpes folded around spiced potato masala, paired with tamarind vegetable sambar and coconut chutney.',
      ingredients: [
        '2 cups fermented dosa batter',
        '3 medium potatoes, boiled and coarsely mashed',
        '1 large onion, thinly sliced',
        '2 green chillies, slit',
        '1 sprig curry leaves & 1/2 tsp mustard seeds',
        '1/2 tsp turmeric powder',
        '1 tbsp cold-pressed groundnut oil',
        '2 tbsp fresh coriander leaves',
        '1 bowl warm toor dal vegetable sambar',
        '1/2 cup fresh coconut chutney',
      ],
      steps: [
        'Warm oil in a pan, pop mustard seeds, then sauté curry leaves, green chillies, and sliced onions until translucent.',
        'Stir in turmeric, mashed potatoes, salt, and 2 tbsp water. Cook 3 minutes, fold in coriander, and set aside.',
        'Heat a seasoned cast-iron tawa until lightly smoking. Sprinkle water and wipe clean, then pour a ladle of batter in the center.',
        'Spread smoothly outward into a thin circle, drizzle a few drops of oil around the edges, and cook until golden crisp.',
        'Place potato filling along the center, fold neatly, and serve immediately alongside steaming sambar and coconut chutney.',
      ],
      health_benefits: 'Natural overnight fermentation boosts bioavailable B vitamins, improves iron absorption, and supports gut microbiome health.',
      cooking_tips: 'Keep the tawa moderately hot before spreading batter so it adheres evenly without tearing. Use a flat steel ladle for thin lacy edges.',
    },
    {
      id: 'starter-palak-paneer',
      title: 'Roasted Garlic Palak Paneer & Phulka',
      cuisine: 'North Indian',
      diet_type: 'Vegetarian',
      budget_level: 'Moderate',
      prep_time_min: 15,
      cook_time_min: 20,
      difficulty: 'Easy',
      servings: 3,
      calories: 430,
      protein_g: 21,
      carbs_g: 28,
      fat_g: 25,
      fiber_g: 6.5,
      image_url: '/src/assets/images/recipe_paneer_curry_1798613303605.jpg',
      description: 'Velvety blanched spinach gravy tempered with garlic and cumin, crowned with golden seared paneer cubes and served with whole wheat phulkas.',
      ingredients: [
        '250 g fresh spinach leaves, washed thoroughly',
        '200 g paneer, cut into 1-inch cubes',
        '1 medium onion, finely chopped',
        '1 medium tomato, pureed',
        '4 cloves garlic, minced',
        '1 inch ginger & 1 green chilli',
        '1 tsp cumin seeds & 1/2 tsp garam masala',
        '1 tbsp oil or ghee',
        '2 tbsp fresh curd or light cream (optional)',
        'Whole wheat phulkas to serve',
      ],
      steps: [
        'Blanch spinach leaves in boiling water for 90 seconds, then plunge immediately into ice water to preserve the bright green color.',
        'Blend spinach with green chilli and a splash of water into a silky puree.',
        'Sear paneer cubes lightly in a non-stick pan until golden on edges; transfer to warm salted water so they stay soft.',
        'In the same pan, sauté cumin seeds, garlic, ginger, and onions until golden. Add tomato puree and cook until oil separates.',
        'Pour in spinach puree, simmer 4 minutes on low heat, stir in garam masala, salt, and paneer cubes. Finish with a light swirl of cream or curd.',
      ],
      health_benefits: 'Spinach supplies folate, lutein, and vitamin K while paneer provides complete dairy protein and calcium.',
      cooking_tips: 'Never cover the pot while simmering spinach gravy—leaving it uncovered preserves its vibrant emerald hue.',
    },
    {
      id: 'starter-millet-sprouts-bowl',
      title: 'Foxtail Millet & Sprouted Moong Kosambari',
      cuisine: 'Karnataka',
      diet_type: 'Jain',
      budget_level: 'Budget',
      prep_time_min: 15,
      cook_time_min: 15,
      difficulty: 'Easy',
      servings: 2,
      calories: 310,
      protein_g: 14,
      carbs_g: 46,
      fat_g: 8,
      fiber_g: 9.8,
      image_url: '/src/assets/images/recipe_millet_salad_1798613303004.jpg',
      description: 'No-onion, no-garlic Karnataka-inspired grain bowl pairing fluffy foxtail millet, crunchy sprouted green moong, cucumber, tomato, pomegranate, and roasted peanuts.',
      ingredients: [
        '3/4 cup foxtail millet (navane), rinsed and cooked',
        '1 cup sprouted whole green moong beans, lightly steamed',
        '1/2 cup finely diced cucumber',
        '1/2 cup ripe diced tomato',
        '1/4 cup fresh pomegranate arils',
        '2 tbsp dry-roasted peanuts',
        '1 tbsp fresh lemon juice',
        '2 tbsp chopped mint and coriander leaves',
        '1 tsp cold-pressed oil, pinch of asafoetida (hing), roasted cumin, and rock salt',
      ],
      steps: [
        'Simmer rinsed foxtail millet in 1.5 cups water until tender and fluffy, then let cool completely for 10 minutes.',
        'Steam sprouted moong beans for 3 minutes until tender-crisp for easy digestion.',
        'Toss millet, moong sprouts, cucumber, tomato, pomegranate, mint, and coriander together in a wide stoneware bowl.',
        'Whisk lemon juice, cold-pressed oil, rock salt, roasted cumin, and a pinch of hing; drizzle over the salad.',
        'Top with roasted peanuts right before serving so they stay crisp.',
      ],
      health_benefits: 'Low-glycemic foxtail millet and sprouted legumes offer sustained energy, high dietary fiber, plant iron, and antioxidants.',
      cooking_tips: 'Keep the dressing separate if packing for office lunch and toss just before eating.',
    },
    {
      id: 'starter-jain-tomato-curry',
      title: 'Homestyle Tomato Batata Curry & Jeera Rice',
      cuisine: 'Gujarati',
      diet_type: 'Jain',
      budget_level: 'Budget',
      prep_time_min: 10,
      cook_time_min: 20,
      difficulty: 'Easy',
      servings: 3,
      calories: 365,
      protein_g: 7.5,
      carbs_g: 62,
      fat_g: 9.2,
      fiber_g: 5.4,
      image_url: '',
      description: 'Quick everyday pantry meal using ripe tomatoes, raw banana or potato substitute, cumin, green chilli, and fragrant jeera rice without onion or garlic.',
      ingredients: [
        '4 ripe tomatoes, chopped',
        '2 raw bananas (or potatoes for non-Jain variation), diced',
        '1 green chilli, finely chopped',
        '1 tsp cumin seeds & pinch of hing',
        '1 tsp coriander powder & 1/2 tsp turmeric',
        '1 tsp jaggery (optional Gujarati balance)',
        '1 tbsp peanut oil & fresh coriander',
        '1 cup cooked basmati jeera rice',
      ],
      steps: [
        'Heat oil in a heavy pan; temper cumin seeds, pinch of hing, and chopped green chilli.',
        'Add chopped tomatoes, turmeric, coriander powder, and salt. Cook down until rich and glossy.',
        'Toss in diced raw banana (or potatoes) with 1 cup hot water. Cover and simmer 12–14 minutes until fork-tender.',
        'Stir in optional jaggery and fresh coriander. Serve hot with fluffy jeera rice.',
      ],
      health_benefits: 'Rich in lycopene from cooked tomatoes, potassium, and digestive warming spices.',
      cooking_tips: 'Lightly mashing 2–3 cooked pieces into the gravy naturally thickens the curry without cream or starch.',
    },
    {
      id: 'starter-coastal-chicken-stew',
      title: 'Light Coastal Pepper Chicken & Red Rice',
      cuisine: 'Coastal South Indian',
      diet_type: 'Non-Vegetarian',
      budget_level: 'Moderate',
      prep_time_min: 15,
      cook_time_min: 30,
      difficulty: 'Medium',
      servings: 3,
      calories: 445,
      protein_g: 34,
      carbs_g: 38,
      fat_g: 16,
      fiber_g: 4.1,
      image_url: '',
      description: 'Aromatic low-oil coastal chicken stew simmered with freshly cracked black pepper, curry leaves, shallots, tomato, and thin coconut milk.',
      ingredients: [
        '450 g bone-in or boneless skinless chicken thighs, cut into chunks',
        '1 cup sliced shallots or red onions',
        '2 medium tomatoes, chopped',
        '1.5 tsp freshly cracked black pepper',
        '1 tsp fennel seeds & 1 sprig curry leaves',
        '1 tbsp ginger-garlic paste',
        '3/4 cup thin coconut milk',
        '1 tbsp coconut oil',
        'Steamed Kerala red matta rice to serve',
      ],
      steps: [
        'Heat coconut oil in a wide pan; sauté fennel seeds, curry leaves, shallots, and ginger-garlic paste until fragrant.',
        'Add tomatoes and turmeric; cook down for 4 minutes until soft.',
        'Add chicken pieces and cracked black pepper, searing on medium-high heat for 5 minutes.',
        'Pour in 1/2 cup warm water, cover, and simmer 15 minutes until chicken is tender.',
        'Lower flame, swirl in thin coconut milk for 3 minutes without boiling vigorously, and serve with red rice.',
      ],
      health_benefits: 'Delivers lean high-quality protein alongside anti-inflammatory ginger, turmeric, and piperine from black pepper.',
      cooking_tips: 'Crack whole peppercorns fresh in a mortar just before cooking for bright citrus-floral heat.',
    },
  ];

  for (const r of starters) {
    insert.run(
      r.id,
      r.title,
      r.cuisine,
      r.diet_type,
      r.budget_level,
      r.prep_time_min,
      r.cook_time_min,
      r.difficulty,
      r.servings,
      r.calories,
      r.protein_g,
      r.carbs_g,
      r.fat_g,
      r.fiber_g,
      r.image_url,
      r.description,
      JSON.stringify(r.ingredients),
      JSON.stringify(r.steps),
      r.health_benefits,
      r.cooking_tips,
      now
    );
  }
}

function seedBaselineKnowledgeDocuments() {
  const existing = db.prepare('SELECT COUNT(*) as count FROM documents').get() as { count: number };
  if (existing.count > 0) return;

  const docs = [
    {
      id: 'doc-icmr-balanced-plate',
      name: 'ICMR-Inspired Balanced Indian Plate Guide.txt',
      category: 'Nutrition Guide',
      text: `Section 1: Balanced Indian Meal Proportions. For everyday home cooking, aim to fill half of the plate with seasonal vegetables and leafy greens (palak, methi, beans, gourds, carrot, cabbage) to supply potassium, folate, antioxidants, and dietary fiber. Fill one quarter of the plate with whole grains or millets (unpolished rice, ragi, jowar, bajra, foxtail millet, whole wheat roti) for steady complex carbohydrate energy. Fill the remaining quarter with quality protein sources: dal, rajma, chana, sprouted moong, paneer, curd, tofu, eggs, fish, or lean poultry.

Section 2: Cereal-Pulse Protein Synergy. Traditional Indian combinations such as rice with dal (khichdi, sambar rice), idli/dosa (fermented rice and urad dal), and roti with chole naturally complement each other's amino acid profiles—grains provide methionine while legumes supply lysine—yielding a higher quality complete protein profile without expensive supplements.

Section 3: Visible Cooking Oil & Sodium Moderation. For healthy home kitchens, limit added visible cooking oils to approximately 2 to 3 teaspoons per person per meal, favoring rotation between cold-pressed groundnut, sesame, mustard, or olive oils. Enhance flavor with toasted cumin, coriander, ginger, garlic, curry leaves, black pepper, and fresh lime juice rather than excess salt. Keep daily sodium intake moderate, especially for heart-healthy meal plans.`,
    },
    {
      id: 'doc-seasonal-produce-india',
      name: 'Seasonal Indian Kitchen & Produce Almanac.txt',
      category: 'Seasonal Produce',
      text: `Winter Season (November to February): Ideal time for leafy greens including palak (spinach), methi (fenugreek), sarson (mustard greens), bathua, carrots, beetroot, cauliflower, green peas, and sweet potatoes. Warm dishes featuring ginger, black pepper, jaggery, bajra, sesame seeds (til), and fresh ghee help comfort digestion and supply vitamin A, iron, and calcium.

Summer Season (March to June): Focus on hydrating, cooling produce such as bottle gourd (lauki), ridge gourd (turai), cucumber, ash gourd, watermelon, muskmelon, mint, raw mango, and buttermilk (chaas/majjige). Lighter preparations like lemon rice, moong dal kosambari, kokum sherbet, and sprouted salads help maintain hydration and electrolyte balance during high heat.

Monsoon Season (July to October): Prioritize freshly cooked warm soups, steamed dishes, turmeric-ginger infusions, garlic, hing (asafoetida), roasted cumin, and well-washed seasonal gourds. Fermented foods and cooked lentils like rasam, hot khichdi, and vegetable stews are gentle on digestion during humid weather.`,
    },
    {
      id: 'doc-smart-substitutions',
      name: 'Healthy Kitchen Ingredient Substitutions.txt',
      category: 'Cooking Reference',
      text: `Grain & Flour Swaps: Replace half or all of refined maida with whole wheat atta, ragi flour, jowar flour, or oat flour to increase fiber and slow glycemic response. Substitute white rice occasionally with foxtail millet (navane), little millet (samai), barnyard millet, or hand-pounded brown rice for extra iron and magnesium.

Dairy, Fat & Cream Swaps: For lighter curries, replace heavy cream with blended soaked cashews, thick whisked curd (added off-heat to avoid curdling), or pureed cooked cauliflower/potato. For vegan cooking, swap paneer with extra-firm pressed tofu and swap ghee with cold-pressed sesame or peanut oil.

Sweetener & Salt Swaps: Replace refined white sugar in everyday snacks with natural dates paste, small amounts of unrefined jaggery, or mashed ripe banana. For Jain cooking (no onion, garlic, or root vegetables), build aromatic depth using asafoetida (hing), cumin, toasted fennel, dry ginger powder (sonth), curry leaves, tomato, and raw banana in place of potato.`,
    },
  ];

  const now = new Date().toISOString();
  const insertDoc = db.prepare(`
    INSERT INTO documents (id, uploaded_by, original_name, mime_type, file_size, chunk_count, category, created_at)
    VALUES (?, NULL, ?, 'text/plain', ?, ?, ?, ?)
  `);
  const insertChunk = db.prepare(`
    INSERT INTO document_chunks (id, document_id, chunk_index, content, token_count, keywords_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const d of docs) {
    const paragraphs = d.text.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    insertDoc.run(d.id, d.name, Buffer.byteLength(d.text, 'utf8'), paragraphs.length, d.category, now);
    paragraphs.forEach((p, idx) => {
      const tokens = tokenizeForIndex(p);
      insertChunk.run(
        `${d.id}-chunk-${idx}`,
        d.id,
        idx,
        p,
        tokens.length,
        JSON.stringify(buildTermFreq(tokens))
      );
    });
  }
}

export function tokenizeForIndex(text: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our',
    'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'way',
    'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'with', 'from', 'that', 'this',
    'have', 'been', 'will', 'your', 'about', 'into', 'than', 'them', 'then', 'they', 'what', 'when',
    'which', 'more', 'some', 'such', 'only', 'also', 'help', 'using', 'used', 'each', 'make',
  ]);
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
}

export function buildTermFreq(tokens: string[]): Record<string, number> {
  const tf: Record<string, number> = {};
  for (const t of tokens) {
    tf[t] = (tf[t] || 0) + 1;
  }
  return tf;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${crypto.randomUUID()}`;
}
