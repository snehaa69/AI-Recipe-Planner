import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db, initDatabase, generateId } from './server/db.ts';
import { seedStarterThaliAndLibrary } from './server/thaliSeed.ts';
import { seedGlobalCatalog } from './server/globalCatalogSeed.ts';
import {
  hashPassword,
  verifyPassword,
  hashToken,
  toSafeUser,
  createSession,
  deleteSession,
  setSessionCookie,
  clearSessionCookie,
  optionalAuth,
  requireAuth,
  createPasswordResetRecord,
  createPhoneOtpRecord,
  type AuthRequest,
} from './server/auth.ts';
import { ingestDocument, retrieveRelevantChunks, type RagCitation } from './server/rag.ts';
import {
  getActiveAiProviderInfo,
  chatWithAssistant,
  generateStructuredRecipe,
  generateSmartMealPlan,
  analyzeNutritionAndSubstitutions,
  generateCompleteThali,
  generateCustomSauce,
} from './server/ai.ts';

initDatabase();
seedStarterThaliAndLibrary();
seedGlobalCatalog();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '4mb' }));

// Security response headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function safeJsonParse<T>(value: unknown, fallback: T): T {
  try {
    return JSON.parse(String(value)) as T;
  } catch {
    return fallback;
  }
}

function serializeRecipe(row: Record<string, unknown>, favSet: Set<string>, currentUserId?: string) {
  const parsedTutorial = safeJsonParse<Record<string, unknown>>(row.tutorial_json, {});
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    is_public: Boolean(row.is_public),
    is_owner: Boolean(currentUserId && row.user_id === currentUserId),
    is_favorite: favSet.has(String(row.id)),
    title: String(row.title),
    language: String(row.language || 'English'),
    cuisine: String(row.cuisine || 'Indian'),
    category: String(row.category || 'Lunch'),
    diet_type: String(row.diet_type || 'Vegetarian'),
    budget_level: String(row.budget_level || 'Moderate'),
    prep_time_min: Number(row.prep_time_min || 15),
    cook_time_min: Number(row.cook_time_min || 25),
    difficulty: String(row.difficulty || 'Easy'),
    servings: Number(row.servings || 2),
    calories: Number(row.calories || 0),
    protein_g: Number(row.protein_g || 0),
    carbs_g: Number(row.carbs_g || 0),
    fat_g: Number(row.fat_g || 0),
    fiber_g: Number(row.fiber_g || 0),
    image_url: String(row.image_url || ''),
    description: String(row.description || ''),
    ingredients: safeJsonParse<string[]>(row.ingredients_json, []),
    steps: safeJsonParse<string[]>(row.steps_json, []),
    health_benefits: String(row.health_benefits || ''),
    cooking_tips: String(row.cooking_tips || ''),
    source_citations: safeJsonParse<RagCitation[]>(row.source_citations_json, []),
    tutorial: Object.keys(parsedTutorial).length > 0 ? parsedTutorial : undefined,
    sauce_tags: safeJsonParse<string[]>(row.sauce_tags_json, []),
    dependencies: safeJsonParse<unknown[]>(row.dependencies_json, []),
    quick_steps: safeJsonParse<string[]>(row.quick_steps_json, []),
    created_at: String(row.created_at),
  };
}

function getUserFavSet(userId?: string): Set<string> {
  if (!userId) return new Set();
  const rows = db.prepare('SELECT recipe_id FROM favorites WHERE user_id = ?').all(userId) as Array<{ recipe_id: string }>;
  return new Set(rows.map((r) => r.recipe_id));
}

function getUserThaliFavSet(userId?: string): Set<string> {
  if (!userId) return new Set();
  const rows = db.prepare('SELECT thali_id FROM thali_favorites WHERE user_id = ?').all(userId) as Array<{ thali_id: string }>;
  return new Set(rows.map((r) => r.thali_id));
}

function serializeThali(row: Record<string, unknown>, favSet: Set<string>, currentUserId?: string) {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    is_public: Boolean(row.is_public),
    is_owner: Boolean(currentUserId && row.user_id === currentUserId),
    is_favorite: favSet.has(String(row.id)),
    thali_type: String(row.thali_type || 'South Indian'),
    title: String(row.title),
    language: String(row.language || 'English'),
    servings: Number(row.servings || 2),
    diet_preference: String(row.diet_preference || 'Vegetarian'),
    budget_level: String(row.budget_level || 'Moderate'),
    description: String(row.description || ''),
    image_url: String(row.image_url || ''),
    total_prep_min: Number(row.total_prep_min || 25),
    total_cook_min: Number(row.total_cook_min || 45),
    dishes: safeJsonParse<unknown[]>(row.dishes_json, []),
    schedule: safeJsonParse<unknown[]>(row.schedule_json, []),
    presentation_guide: String(row.presentation_guide || ''),
    created_at: String(row.created_at),
  };
}

// ---------- SYSTEM / CONFIG ----------
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    ai: getActiveAiProviderInfo(),
    auth: {
      googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      smsProviderConfigured: Boolean(
        process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER
      ),
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
    },
  });
});

// ---------- AUTH ROUTES ----------
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  preferred_language: z.string().trim().max(40).optional(),
  dietary_preference: z.string().trim().max(40).optional(),
});

app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
  }
  const { name, email, password, preferred_language, dietary_preference } = parsed.data;
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number }).count;
  const role = userCount === 0 ? 'admin' : 'user';
  const id = generateId('usr');
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO users (
      id, email, name, password_hash, role, preferred_language, dietary_preference, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    email,
    name,
    hashPassword(password),
    role,
    preferred_language || 'English',
    dietary_preference || 'Vegetarian',
    now
  );

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
  const token = createSession(id);
  setSessionCookie(req, res, token);
  res.status(201).json({ token, user: toSafeUser(row) });
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
  }
  const { email, password } = parsed.data;
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined;
  if (!row || !verifyPassword(password, String(row.password_hash))) {
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }
  const token = createSession(String(row.id));
  setSessionCookie(req, res, token);
  res.json({ token, user: toSafeUser(row) });
});

app.post('/api/auth/logout', optionalAuth, (req: AuthRequest, res) => {
  if (req.authToken) {
    deleteSession(req.authToken);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user, ai: getActiveAiProviderInfo() });
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(24).optional(),
  preferred_language: z.string().trim().max(40).optional(),
  dietary_preference: z.string().trim().max(40).optional(),
  health_goal: z.string().trim().max(80).optional(),
  family_size: z.number().int().min(1).max(20).optional(),
  daily_calorie_target: z.number().int().min(1000).max(5000).optional(),
  budget_tier: z.enum(['Budget', 'Moderate', 'Premium']).optional(),
  cooking_experience: z.enum(['Complete Beginner', 'Basic Learner', 'Intermediate', 'Experienced']).optional(),
  allergies: z.string().trim().max(300).optional(),
  kitchen_equipment: z.string().trim().max(300).optional(),
  onboarding_completed: z.boolean().optional(),
});

app.put('/api/profile', requireAuth, (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
  }
  const d = parsed.data;
  const cur = req.user!;
  db.prepare(`
    UPDATE users SET
      name = ?, phone = ?, preferred_language = ?, dietary_preference = ?,
      health_goal = ?, family_size = ?, daily_calorie_target = ?, budget_tier = ?,
      cooking_experience = ?, allergies = ?, kitchen_equipment = ?, onboarding_completed = ?
    WHERE id = ?
  `).run(
    d.name ?? cur.name,
    d.phone ?? cur.phone,
    d.preferred_language ?? cur.preferred_language,
    d.dietary_preference ?? cur.dietary_preference,
    d.health_goal ?? cur.health_goal,
    d.family_size ?? cur.family_size,
    d.daily_calorie_target ?? cur.daily_calorie_target,
    d.budget_tier ?? cur.budget_tier,
    d.cooking_experience ?? cur.cooking_experience,
    d.allergies ?? cur.allergies,
    d.kitchen_equipment ?? cur.kitchen_equipment,
    d.onboarding_completed !== undefined ? (d.onboarding_completed ? 1 : 0) : (cur.onboarding_completed ? 1 : 0),
    cur.id
  );
  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(cur.id) as Record<string, unknown>;
  res.json({ user: toSafeUser(updated) });
});

// Forgot / Reset Password
app.post('/api/auth/forgot-password', (req, res) => {
  const parsed = z.object({ email: z.string().trim().email().toLowerCase() }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(parsed.data.email) as { id: string } | undefined;
  const smtpReady = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
  if (user) {
    createPasswordResetRecord(user.id);
  }
  res.json({
    ok: true,
    smtpConfigured: smtpReady,
    message: smtpReady
      ? 'If an account exists for that email, a password reset link has been sent.'
      : 'Password reset token created. Connect SMTP_HOST, SMTP_USER, and SMTP_PASS in server secrets to deliver reset emails automatically.',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const parsed = z
    .object({
      token: z.string().min(10),
      password: z.string().min(8, 'New password must be at least 8 characters.').max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
  }
  const row = db
    .prepare('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0')
    .get(hashToken(parsed.data.token)) as Record<string, unknown> | undefined;
  if (!row || new Date(String(row.expires_at)).getTime() < Date.now()) {
    return res.status(400).json({ error: 'This reset token is invalid or has expired.' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(parsed.data.password), String(row.user_id));
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(String(row.id));
  res.json({ ok: true, message: 'Password updated successfully. You can now sign in.' });
});

// Phone OTP request & verify (requires real SMS provider env vars to send SMS)
app.post('/api/auth/phone/send-otp', async (req, res) => {
  const parsed = z
    .object({ phone: z.string().trim().regex(/^\+?[1-9]\d{7,14}$/, 'Enter a valid phone number with country code (e.g. +919876543210).') })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid phone number.' });
  }

  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!sid || !authToken || !from) {
    return res.status(501).json({
      error: 'SMS OTP delivery is not configured yet. Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in server secrets to enable live phone OTP sign-in.',
    });
  }

  const code = createPhoneOtpRecord(parsed.data.phone);
  try {
    const authHeader = Buffer.from(`${sid}:${authToken}`).toString('base64');
    const body = new URLSearchParams({
      To: parsed.data.phone,
      From: from,
      Body: `Your SmartChef AI verification code is ${code}. Valid for 5 minutes.`,
    });
    const smsRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!smsRes.ok) {
      throw new Error('SMS provider rejected the request.');
    }
    res.json({ ok: true, message: 'Verification code sent via SMS.' });
  } catch {
    res.status(502).json({ error: 'Failed to send SMS verification code. Please check Twilio credentials.' });
  }
});

app.post('/api/auth/phone/verify-otp', (req, res) => {
  const parsed = z
    .object({
      phone: z.string().trim().min(8).max(16),
      code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid code.' });
  }

  const otpRow = db
    .prepare('SELECT * FROM phone_otps WHERE phone = ? AND verified = 0 ORDER BY created_at DESC LIMIT 1')
    .get(parsed.data.phone) as Record<string, unknown> | undefined;

  if (!otpRow || new Date(String(otpRow.expires_at)).getTime() < Date.now()) {
    return res.status(400).json({ error: 'Verification code expired or not found.' });
  }
  if (!verifyPassword(parsed.data.code, String(otpRow.code_hash))) {
    return res.status(401).json({ error: 'Incorrect verification code.' });
  }

  db.prepare('UPDATE phone_otps SET verified = 1 WHERE id = ?').run(String(otpRow.id));

  let userRow = db.prepare('SELECT * FROM users WHERE phone = ?').get(parsed.data.phone) as Record<string, unknown> | undefined;
  if (!userRow) {
    const id = generateId('usr');
    const now = new Date().toISOString();
    const safeEmail = `${parsed.data.phone.replace(/\D/g, '')}@phone.smartchef.local`;
    db.prepare(`
      INSERT INTO users (id, email, name, password_hash, role, phone, created_at)
      VALUES (?, ?, ?, ?, 'user', ?, ?)
    `).run(id, safeEmail, `Chef ${parsed.data.phone.slice(-4)}`, hashPassword(generateId('pw')), parsed.data.phone, now);
    userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>;
  }

  const token = createSession(String(userRow.id));
  setSessionCookie(req, res, token);
  res.json({ token, user: toSafeUser(userRow) });
});

// ---------- RECIPES ROUTES ----------
app.get('/api/recipes', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const search = String(req.query.search || '').trim().toLowerCase();
  const cuisine = String(req.query.cuisine || '').trim();
  const category = String(req.query.category || '').trim();
  const diet = String(req.query.diet || '').trim();
  const budget = String(req.query.budget || '').trim();
  const sauce = String(req.query.sauce || '').trim();
  const difficulty = String(req.query.difficulty || '').trim();
  const collectionId = String(req.query.collectionId || '').trim();
  const maxTime = Number(req.query.maxTime || 0);
  const favoritesOnly = req.query.favorites === 'true';
  const mineOnly = req.query.mine === 'true';

  const params: Array<string | number> = [userId];
  let sql = 'SELECT * FROM recipes WHERE (is_public = 1 OR user_id = ?)';

  if (mineOnly) {
    sql = 'SELECT * FROM recipes WHERE user_id = ?';
  }
  if (collectionId) {
    sql = `SELECT r.* FROM recipes r
           INNER JOIN collection_recipes cr ON cr.recipe_id = r.id
           INNER JOIN collections c ON c.id = cr.collection_id
           WHERE cr.collection_id = ? AND c.user_id = ? AND (r.is_public = 1 OR r.user_id = ?)`;
    params.length = 0;
    params.push(collectionId, userId, userId);
  }
  if (cuisine && cuisine !== 'All') {
    sql += ' AND LOWER(cuisine) LIKE ?';
    params.push(`%${cuisine.toLowerCase()}%`);
  }
  if (category && category !== 'All') {
    const catL = category.toLowerCase();
    if (catL === 'vegetarian recipes') {
      sql += " AND LOWER(diet_type) = 'vegetarian'";
    } else if (catL === 'non-vegetarian recipes') {
      sql += " AND LOWER(diet_type) = 'non-vegetarian'";
    } else if (catL === 'vegan recipes') {
      sql += " AND LOWER(diet_type) = 'vegan'";
    } else if (catL === 'south indian foods') {
      sql += " AND (LOWER(cuisine) LIKE '%south%' OR LOWER(cuisine) LIKE '%karnataka%' OR LOWER(cuisine) LIKE '%tamil%' OR LOWER(cuisine) LIKE '%kerala%' OR LOWER(cuisine) LIKE '%andhra%' OR LOWER(category) LIKE '%south%')";
    } else if (catL === 'north indian foods') {
      sql += " AND (LOWER(cuisine) LIKE '%north%' OR LOWER(cuisine) LIKE '%punjab%' OR LOWER(cuisine) LIKE '%gujarat%' OR LOWER(cuisine) LIKE '%rajasthan%' OR LOWER(category) LIKE '%north%')";
    } else if (catL === 'karnataka special foods') {
      sql += " AND LOWER(cuisine) LIKE '%karnataka%'";
    } else if (catL === 'indian special foods') {
      sql += " AND (LOWER(cuisine) LIKE '%indian%' OR LOWER(cuisine) LIKE '%karnataka%' OR LOWER(cuisine) LIKE '%gujarat%' OR LOWER(cuisine) LIKE '%punjab%' OR LOWER(cuisine) LIKE '%maharashtra%' OR LOWER(cuisine) LIKE '%bengal%' OR LOWER(cuisine) LIKE '%kerala%' OR LOWER(cuisine) LIKE '%tamil%')";
    } else if (catL === 'italian foods') {
      sql += " AND LOWER(cuisine) LIKE '%italian%'";
    } else if (catL === 'continental foods') {
      sql += " AND (LOWER(cuisine) LIKE '%continental%' OR LOWER(cuisine) LIKE '%italian%' OR LOWER(category) LIKE '%continental%')";
    } else if (catL === 'chinese foods') {
      sql += " AND LOWER(cuisine) LIKE '%chinese%'";
    } else if (catL === 'mexican foods') {
      sql += " AND LOWER(cuisine) LIKE '%mexican%'";
    } else if (catL === 'thai foods') {
      sql += " AND LOWER(cuisine) LIKE '%thai%'";
    } else if (catL === 'japanese foods') {
      sql += " AND LOWER(cuisine) LIKE '%japanese%'";
    } else if (catL === 'international complete meals') {
      sql += " AND (LOWER(cuisine) IN ('italian','continental','chinese','mexican','thai','japanese','international'))";
    } else if (catL === 'breakfast recipes') {
      sql += " AND LOWER(category) LIKE '%breakfast%'";
    } else if (catL === 'lunch recipes') {
      sql += " AND LOWER(category) LIKE '%lunch%'";
    } else if (catL === 'dinner recipes') {
      sql += " AND LOWER(category) LIKE '%dinner%'";
    } else if (catL === 'desserts and sweets') {
      sql += " AND (LOWER(category) LIKE '%dessert%' OR LOWER(category) LIKE '%sweet%')";
    } else if (catL === 'beverages and mocktails') {
      sql += " AND (LOWER(category) LIKE '%beverage%' OR LOWER(category) LIKE '%mocktail%')";
    } else {
      sql += ' AND LOWER(category) LIKE ?';
      params.push(`%${catL.split(' ')[0]}%`);
    }
  }
  if (sauce && sauce !== 'All') {
    sql += ' AND LOWER(sauce_tags_json) LIKE ?';
    params.push(`%${sauce.toLowerCase()}%`);
  }
  if (difficulty && difficulty !== 'All') {
    sql += ' AND LOWER(difficulty) = ?';
    params.push(difficulty.toLowerCase());
  }
  if (diet && diet !== 'All') {
    sql += ' AND LOWER(diet_type) = ?';
    params.push(diet.toLowerCase());
  }
  if (budget && budget !== 'All') {
    sql += ' AND LOWER(budget_level) = ?';
    params.push(budget.toLowerCase());
  }
  if (maxTime > 0 && Number.isFinite(maxTime)) {
    sql += ' AND (prep_time_min + cook_time_min) <= ?';
    params.push(maxTime);
  }
  if (search) {
    sql += ' AND (LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(ingredients_json) LIKE ? OR LOWER(cuisine) LIKE ? OR LOWER(category) LIKE ? OR LOWER(sauce_tags_json) LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern, pattern);
  }
  sql += ' ORDER BY created_at DESC';

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const favSet = getUserFavSet(userId);
  let recipes = rows.map((r) => serializeRecipe(r, favSet, userId));
  if (favoritesOnly) {
    recipes = recipes.filter((r) => r.is_favorite);
  }
  res.json({ recipes });
});

app.get('/api/recipes/:id', requireAuth, (req: AuthRequest, res) => {
  const row = db
    .prepare('SELECT * FROM recipes WHERE id = ? AND (is_public = 1 OR user_id = ?)')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!row) return res.status(404).json({ error: 'Recipe not found.' });
  const favSet = getUserFavSet(req.user!.id);
  res.json({ recipe: serializeRecipe(row, favSet, req.user!.id) });
});

const generateRecipeSchema = z.object({
  ingredients: z.string().trim().min(3, 'Enter at least one ingredient.').max(600),
  dietPreference: z.enum(['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Jain']).default('Vegetarian'),
  language: z.string().trim().min(2).max(40).default('English'),
  cuisine: z.string().trim().max(60).default('Indian Home Style'),
  budget: z.enum(['Budget', 'Moderate', 'Premium']).default('Moderate'),
  servings: z.number().int().min(1).max(16).default(2),
  maxTimeMin: z.number().int().min(10).max(180).default(40),
  useRag: z.boolean().default(true),
});

app.post('/api/recipes/generate', requireAuth, async (req: AuthRequest, res) => {
  const parsed = generateRecipeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid recipe request.' });
  }
  const d = parsed.data;
  try {
    const citations = d.useRag ? retrieveRelevantChunks(`${d.ingredients} ${d.dietPreference} ${d.cuisine}`, 3) : [];
    const generated = await generateStructuredRecipe({
      ingredients: d.ingredients,
      dietPreference: d.dietPreference,
      language: d.language,
      cuisine: d.cuisine,
      budget: d.budget,
      servings: d.servings,
      maxTimeMin: d.maxTimeMin,
      cookingExperience: req.user!.cooking_experience,
      allergies: req.user!.allergies,
      kitchenEquipment: req.user!.kitchen_equipment,
      citations,
    });

    const id = generateId('rcp');
    const now = new Date().toISOString();
    const tutorialObj = {
      equipment: generated.equipment || [],
      prep_instructions: generated.prep_instructions || '',
      homemade_notes: generated.homemade_notes || '',
      ingredient_guides: generated.ingredient_guides || [],
      utensil_guides: generated.utensil_guides || [],
      detailed_steps: generated.detailed_steps || [],
      common_mistakes: generated.common_mistakes || '',
      serving_instructions: generated.serving_instructions || '',
      storage_instructions: generated.storage_instructions || '',
      glossary: generated.glossary || [],
    };
    const safeCategory = (generated.category || 'Lunch').slice(0, 60);

    db.prepare(`
      INSERT INTO recipes (
        id, user_id, is_public, title, language, cuisine, category, diet_type, budget_level,
        prep_time_min, cook_time_min, difficulty, servings,
        calories, protein_g, carbs_g, fat_g, fiber_g,
        image_url, description, ingredients_json, steps_json,
        health_benefits, cooking_tips, source_citations_json, tutorial_json,
        sauce_tags_json, dependencies_json, quick_steps_json, created_at
      ) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      generated.title,
      d.language,
      generated.cuisine || d.cuisine,
      safeCategory,
      generated.diet_type || d.dietPreference,
      generated.budget_level || d.budget,
      Number(generated.prep_time_min || 15),
      Number(generated.cook_time_min || 20),
      generated.difficulty || 'Easy',
      Number(generated.servings || d.servings),
      Number(generated.calories || 320),
      Number(generated.protein_g || 10),
      Number(generated.carbs_g || 42),
      Number(generated.fat_g || 9),
      Number(generated.fiber_g || 6),
      generated.description,
      JSON.stringify(generated.ingredients),
      JSON.stringify(generated.steps),
      generated.health_benefits,
      generated.cooking_tips,
      JSON.stringify(citations),
      JSON.stringify(tutorialObj),
      JSON.stringify(generated.sauce_tags || []),
      JSON.stringify(generated.dependencies || []),
      JSON.stringify(generated.quick_steps || generated.steps || []),
      now
    );

    const row = db.prepare('SELECT * FROM recipes WHERE id = ?').get(id) as Record<string, unknown>;
    const favSet = getUserFavSet(req.user!.id);
    res.status(201).json({ recipe: serializeRecipe(row, favSet, req.user!.id) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate recipe.' });
  }
});

app.post('/api/recipes/:id/favorite', requireAuth, (req: AuthRequest, res) => {
  const recipe = db
    .prepare('SELECT id FROM recipes WHERE id = ? AND (is_public = 1 OR user_id = ?)')
    .get(req.params.id, req.user!.id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found.' });

  const existing = db
    .prepare('SELECT 1 FROM favorites WHERE user_id = ? AND recipe_id = ?')
    .get(req.user!.id, req.params.id);

  if (existing) {
    db.prepare('DELETE FROM favorites WHERE user_id = ? AND recipe_id = ?').run(req.user!.id, req.params.id);
    return res.json({ is_favorite: false });
  }
  db.prepare('INSERT INTO favorites (user_id, recipe_id, created_at) VALUES (?, ?, ?)').run(
    req.user!.id,
    req.params.id,
    new Date().toISOString()
  );
  res.json({ is_favorite: true });
});

app.delete('/api/recipes/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db
    .prepare('DELETE FROM recipes WHERE id = ? AND user_id = ? AND is_public = 0')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Recipe not found or cannot be deleted.' });
  }
  res.json({ ok: true });
});

// ---------- CHATBOT ROUTES ----------
app.get('/api/conversations', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) as message_count
       FROM conversations c WHERE c.user_id = ? ORDER BY c.updated_at DESC`
    )
    .all(req.user!.id);
  res.json({ conversations: rows });
});

app.get('/api/conversations/:id/messages', requireAuth, (req: AuthRequest, res) => {
  const conv = db
    .prepare('SELECT * FROM conversations WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id);
  if (!conv) return res.status(404).json({ error: 'Conversation not found.' });

  const msgs = (
    db
      .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
      .all(req.params.id) as Array<Record<string, unknown>>
  ).map((m) => ({
    id: String(m.id),
    role: String(m.role),
    content: String(m.content),
    language: String(m.language),
    citations: safeJsonParse<RagCitation[]>(m.citations_json, []),
    created_at: String(m.created_at),
  }));

  res.json({ conversation: conv, messages: msgs });
});

app.delete('/api/conversations/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db
    .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Conversation not found.' });
  res.json({ ok: true });
});

app.get('/api/chat/history', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const conversations = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) as message_count
       FROM conversations c WHERE c.user_id = ? ORDER BY c.updated_at DESC`
    )
    .all(userId) as Array<Record<string, unknown>>;

  const requestedId = String(req.query.conversationId || '').trim();
  const target = requestedId
    ? conversations.find((c) => String(c.id) === requestedId)
    : conversations[0];

  const messages = target
    ? (
        db
          .prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC')
          .all(String(target.id)) as Array<Record<string, unknown>>
      ).map((m) => ({
        id: String(m.id),
        role: String(m.role),
        content: String(m.content),
        language: String(m.language),
        citations: safeJsonParse<RagCitation[]>(m.citations_json, []),
        created_at: String(m.created_at),
      }))
    : [];

  res.json({
    conversations,
    activeConversation: target || null,
    messages,
  });
});

app.post('/api/chat/new', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const lang = typeof req.body?.language === 'string' && req.body.language.trim()
    ? req.body.language.trim().slice(0, 40)
    : req.user!.preferred_language || 'Auto';
  const id = generateId('conv');
  const now = new Date().toISOString();
  const title = 'New cooking chat';
  db.prepare(
    'INSERT INTO conversations (id, user_id, title, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, userId, title, lang, now, now);
  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
  res.status(201).json({ conversation, messages: [] });
});

app.delete('/api/chat/delete/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db
    .prepare('DELETE FROM conversations WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Conversation not found.' });
  res.json({ ok: true });
});

const chatSendSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  language: z.string().trim().max(40).default('Auto'),
  useRag: z.boolean().default(true),
});

app.post('/api/chat', requireAuth, async (req: AuthRequest, res) => {
  const parsed = chatSendSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat input.' });
  }
  const { message, language, useRag } = parsed.data;
  const userId = req.user!.id;
  const now = new Date().toISOString();

  let convId = parsed.data.conversationId || '';
  if (convId) {
    const owned = db
      .prepare('SELECT id FROM conversations WHERE id = ? AND user_id = ?')
      .get(convId, userId);
    if (!owned) return res.status(404).json({ error: 'Conversation not found.' });
  } else {
    convId = generateId('conv');
    const title = message.length > 52 ? `${message.slice(0, 52)}…` : message;
    db.prepare(
      'INSERT INTO conversations (id, user_id, title, language, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(convId, userId, title, language, now, now);
  }

  const prevRows = db
    .prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT 12')
    .all(convId) as Array<{ role: 'user' | 'assistant'; content: string }>;

  const citations = useRag ? retrieveRelevantChunks(message, 4) : [];

  try {
    const reply = await chatWithAssistant({
      message,
      language,
      dietPreference: req.user!.dietary_preference,
      cookingExperience: req.user!.cooking_experience,
      allergies: req.user!.allergies,
      kitchenEquipment: req.user!.kitchen_equipment,
      budget: req.user!.budget_tier,
      history: prevRows,
      citations,
    });

    const userMsgId = generateId('msg');
    const aiMsgId = generateId('msg');
    const replyTime = new Date(Date.now() + 10).toISOString();

    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content, language, citations_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(userMsgId, convId, 'user', message, language, '[]', now);

    db.prepare(
      'INSERT INTO messages (id, conversation_id, role, content, language, citations_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(aiMsgId, convId, 'assistant', reply, language, JSON.stringify(citations), replyTime);

    db.prepare('UPDATE conversations SET updated_at = ?, language = ? WHERE id = ?').run(replyTime, language, convId);

    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId);
    res.json({
      conversation: conv,
      userMessage: { id: userMsgId, role: 'user', content: message, language, citations: [], created_at: now },
      assistantMessage: { id: aiMsgId, role: 'assistant', content: reply, language, citations, created_at: replyTime },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to reach AI assistant.' });
  }
});

// ---------- MEAL PLANNER ROUTES ----------
app.get('/api/meal-plans', requireAuth, (req: AuthRequest, res) => {
  const rows = (
    db.prepare('SELECT * FROM meal_plans WHERE user_id = ? ORDER BY updated_at DESC').all(req.user!.id) as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    ...r,
    plan: safeJsonParse(r.plan_json, { title: '', summary: '', days: [] }),
    shopping_list: safeJsonParse(r.shopping_list_json, []),
  }));
  res.json({ mealPlans: rows });
});

const mealPlanGenerateSchema = z.object({
  planType: z.enum(['daily', 'weekly']).default('weekly'),
  budget: z.enum(['Budget', 'Moderate', 'Premium']).default('Moderate'),
  dietPreference: z.enum(['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Jain']).default('Vegetarian'),
  healthGoal: z.string().trim().min(2).max(100).default('Balanced Eating'),
  familySize: z.number().int().min(1).max(16).default(2),
  availableIngredients: z.string().trim().max(500).default(''),
  language: z.string().trim().max(40).default('English'),
});

app.post('/api/meal-plans/generate', requireAuth, async (req: AuthRequest, res) => {
  const parsed = mealPlanGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid meal plan request.' });
  }
  const d = parsed.data;
  try {
    const generated = await generateSmartMealPlan(d);
    const id = generateId('mp');
    const now = new Date().toISOString();
    const planData = { title: generated.title, summary: generated.summary, days: generated.days };
    db.prepare(`
      INSERT INTO meal_plans (
        id, user_id, title, plan_type, budget, diet_preference, health_goal,
        family_size, available_ingredients, language, plan_json, shopping_list_json,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      generated.title,
      d.planType,
      d.budget,
      d.dietPreference,
      d.healthGoal,
      d.familySize,
      d.availableIngredients,
      d.language,
      JSON.stringify(planData),
      JSON.stringify(generated.shopping_list || []),
      now,
      now
    );

    const row = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({
      mealPlan: {
        ...row,
        plan: planData,
        shopping_list: generated.shopping_list || [],
      },
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate meal plan.' });
  }
});

app.put('/api/meal-plans/:id', requireAuth, (req: AuthRequest, res) => {
  const existing = db
    .prepare('SELECT * FROM meal_plans WHERE id = ? AND user_id = ?')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Meal plan not found.' });

  const body = req.body as { title?: string; plan?: unknown; shopping_list?: unknown };
  const now = new Date().toISOString();
  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : String(existing.title);
  const nextPlan = body.plan ? JSON.stringify(body.plan) : String(existing.plan_json);
  const nextList = Array.isArray(body.shopping_list) ? JSON.stringify(body.shopping_list) : String(existing.shopping_list_json);

  db.prepare('UPDATE meal_plans SET title = ?, plan_json = ?, shopping_list_json = ?, updated_at = ? WHERE id = ? AND user_id = ?').run(
    nextTitle,
    nextPlan,
    nextList,
    now,
    req.params.id,
    req.user!.id
  );
  const updated = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({
    mealPlan: {
      ...updated,
      plan: safeJsonParse(updated.plan_json, { title: '', summary: '', days: [] }),
      shopping_list: safeJsonParse(updated.shopping_list_json, []),
    },
  });
});

app.delete('/api/meal-plans/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db.prepare('DELETE FROM meal_plans WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Meal plan not found.' });
  res.json({ ok: true });
});

// ---------- NUTRITION TRACKER & AI ASSISTANT ----------
app.get('/api/nutrition/logs', requireAuth, (req: AuthRequest, res) => {
  const dateFilter = String(req.query.date || '').trim();
  const rows = dateFilter
    ? db
        .prepare('SELECT * FROM nutrition_logs WHERE user_id = ? AND log_date = ? ORDER BY created_at DESC')
        .all(req.user!.id, dateFilter)
    : db
        .prepare('SELECT * FROM nutrition_logs WHERE user_id = ? ORDER BY log_date DESC, created_at DESC LIMIT 120')
        .all(req.user!.id);
  res.json({ logs: rows });
});

const nutritionLogSchema = z.object({
  log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  meal_type: z.enum(['Breakfast', 'Lunch', 'Snack', 'Dinner']),
  food_name: z.string().trim().min(1).max(120),
  calories: z.number().int().min(0).max(5000),
  protein_g: z.number().min(0).max(300).default(0),
  carbs_g: z.number().min(0).max(600).default(0),
  fat_g: z.number().min(0).max(300).default(0),
  fiber_g: z.number().min(0).max(150).default(0),
  notes: z.string().trim().max(300).default(''),
});

app.post('/api/nutrition/logs', requireAuth, (req: AuthRequest, res) => {
  const parsed = nutritionLogSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid nutrition entry.' });
  }
  const d = parsed.data;
  const id = generateId('nut');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO nutrition_logs (
      id, user_id, log_date, meal_type, food_name, calories, protein_g, carbs_g, fat_g, fiber_g, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, req.user!.id, d.log_date, d.meal_type, d.food_name, d.calories, d.protein_g, d.carbs_g, d.fat_g, d.fiber_g, d.notes, now);
  const created = db.prepare('SELECT * FROM nutrition_logs WHERE id = ?').get(id);
  res.status(201).json({ log: created });
});

app.delete('/api/nutrition/logs/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db.prepare('DELETE FROM nutrition_logs WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Log entry not found.' });
  res.json({ ok: true });
});

app.post('/api/nutrition/analyze', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      query: z.string().trim().min(2).max(400),
      language: z.string().trim().max(40).default('English'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Describe a meal or ingredient to analyze.' });
  }
  try {
    const result = await analyzeNutritionAndSubstitutions({
      query: parsed.data.query,
      dietPreference: req.user!.dietary_preference,
      language: parsed.data.language,
    });
    res.json({ analysis: result });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to analyze nutrition.' });
  }
});

// ---------- RAG KNOWLEDGE BASE ROUTES ----------
app.get('/api/rag/documents', requireAuth, (_req, res) => {
  const docs = db
    .prepare('SELECT id, original_name, mime_type, file_size, chunk_count, category, created_at FROM documents ORDER BY created_at DESC')
    .all();
  res.json({ documents: docs });
});

app.post('/api/rag/upload', requireAuth, upload.single('file'), async (req: AuthRequest, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Please select a document to upload.' });
  }
  const category = String(req.body?.category || 'Culinary Reference').trim().slice(0, 60);
  try {
    const doc = await ingestDocument({
      uploadedBy: req.user!.id,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
      category,
    });
    res.status(201).json({ document: doc });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to index document.' });
  }
});

app.delete('/api/rag/documents/:id', requireAuth, (req: AuthRequest, res) => {
  const doc = db.prepare('SELECT id, uploaded_by FROM documents WHERE id = ?').get(req.params.id) as
    | { id: string; uploaded_by: string | null }
    | undefined;
  if (!doc) return res.status(404).json({ error: 'Document not found.' });
  if (doc.uploaded_by && doc.uploaded_by !== req.user!.id && req.user!.role !== 'admin') {
    return res.status(403).json({ error: 'You do not have permission to delete this document.' });
  }
  db.prepare('DELETE FROM documents WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/rag/query', requireAuth, (req, res) => {
  const parsed = z.object({ query: z.string().trim().min(2).max(400) }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Enter a search query to test knowledge retrieval.' });
  }
  const citations = retrieveRelevantChunks(parsed.data.query, 5);
  res.json({ citations });
});

// ---------- SAUCE ACADEMY ROUTES ----------
function serializeSauce(row: Record<string, unknown>, currentUserId?: string) {
  return {
    id: String(row.id),
    user_id: row.user_id ? String(row.user_id) : null,
    is_public: Boolean(row.is_public),
    is_owner: Boolean(currentUserId && row.user_id === currentUserId),
    name: String(row.name),
    family: String(row.family || ''),
    cuisine: String(row.cuisine || 'Continental'),
    diet_type: String(row.diet_type || 'Vegetarian'),
    prep_time_min: Number(row.prep_time_min || 10),
    cook_time_min: Number(row.cook_time_min || 15),
    temperature_note: String(row.temperature_note || ''),
    consistency_cue: String(row.consistency_cue || ''),
    shelf_life: String(row.shelf_life || ''),
    storage_instructions: String(row.storage_instructions || ''),
    common_mistakes: String(row.common_mistakes || ''),
    description: String(row.description || ''),
    image_url: String(row.image_url || ''),
    ingredients: safeJsonParse<string[]>(row.ingredients_json, []),
    steps: safeJsonParse<unknown[]>(row.steps_json, []),
    used_in_dishes: safeJsonParse<string[]>(row.used_in_dishes_json, []),
    created_at: String(row.created_at),
  };
}

app.get('/api/sauces', requireAuth, (req: AuthRequest, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const rows = db
    .prepare('SELECT * FROM sauces WHERE is_public = 1 OR user_id = ? ORDER BY is_public ASC, name ASC')
    .all(req.user!.id) as Array<Record<string, unknown>>;
  let sauces = rows.map((r) => serializeSauce(r, req.user!.id));
  if (search) {
    sauces = sauces.filter(
      (s) =>
        s.name.toLowerCase().includes(search) ||
        s.family.toLowerCase().includes(search) ||
        s.cuisine.toLowerCase().includes(search) ||
        s.used_in_dishes.some((d) => d.toLowerCase().includes(search))
    );
  }
  res.json({ sauces });
});

app.post('/api/sauces/generate', requireAuth, async (req: AuthRequest, res) => {
  const parsed = z
    .object({
      sauceQuery: z.string().trim().min(2, 'Enter a sauce or dip name.').max(120),
      language: z.string().trim().max(40).default('English'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid sauce query.' });
  }
  try {
    const generated = await generateCustomSauce({
      sauceQuery: parsed.data.sauceQuery,
      language: parsed.data.language,
      dietPreference: req.user!.dietary_preference,
    });
    const id = generateId('sauce');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO sauces (
        id, user_id, is_public, name, family, cuisine, diet_type,
        prep_time_min, cook_time_min, temperature_note, consistency_cue,
        shelf_life, storage_instructions, common_mistakes, description,
        image_url, ingredients_json, steps_json, used_in_dishes_json, created_at
      ) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      generated.name,
      generated.family,
      generated.cuisine,
      generated.diet_type,
      Number(generated.prep_time_min || 10),
      Number(generated.cook_time_min || 10),
      generated.temperature_note,
      generated.consistency_cue,
      generated.shelf_life,
      generated.storage_instructions,
      generated.common_mistakes,
      generated.description,
      '/src/assets/images/sauce_academy_trio_1798616644897.jpg',
      JSON.stringify(generated.ingredients || []),
      JSON.stringify(generated.steps || []),
      JSON.stringify(generated.used_in_dishes || []),
      now
    );
    const created = db.prepare('SELECT * FROM sauces WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ sauce: serializeSauce(created, req.user!.id) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to create sauce tutorial.' });
  }
});

// ---------- PERSONAL RECIPE COLLECTIONS ----------
app.get('/api/collections', requireAuth, (req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.created_at, COUNT(cr.recipe_id) as recipe_count
       FROM collections c
       LEFT JOIN collection_recipes cr ON cr.collection_id = c.id
       WHERE c.user_id = ?
       GROUP BY c.id
       ORDER BY c.created_at DESC`
    )
    .all(req.user!.id);
  res.json({ collections: rows });
});

app.post('/api/collections', requireAuth, (req: AuthRequest, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(60) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Enter a collection name (2–60 characters).' });
  const id = generateId('col');
  const now = new Date().toISOString();
  db.prepare('INSERT INTO collections (id, user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    req.user!.id,
    parsed.data.name,
    now
  );
  res.status(201).json({ collection: { id, name: parsed.data.name, recipe_count: 0, created_at: now } });
});

app.delete('/api/collections/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db.prepare('DELETE FROM collections WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Collection not found.' });
  res.json({ ok: true });
});

app.post('/api/collections/:id/recipes', requireAuth, (req: AuthRequest, res) => {
  const col = db.prepare('SELECT id FROM collections WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id);
  if (!col) return res.status(404).json({ error: 'Collection not found.' });
  const recipeId = typeof req.body?.recipeId === 'string' ? req.body.recipeId.trim() : '';
  const recipe = db.prepare('SELECT id FROM recipes WHERE id = ? AND (is_public = 1 OR user_id = ?)').get(recipeId, req.user!.id);
  if (!recipe) return res.status(404).json({ error: 'Recipe not found.' });
  db.prepare('INSERT OR IGNORE INTO collection_recipes (collection_id, recipe_id, created_at) VALUES (?, ?, ?)').run(
    req.params.id,
    recipeId,
    new Date().toISOString()
  );
  res.json({ ok: true });
});

// ---------- INDIAN THALI PLANNER ROUTES ----------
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
  'South Indian',
  'North Indian',
  'Karnataka Special',
  'Maharashtrian',
  'Gujarati',
  'Punjabi',
  'Tamil Nadu',
  'Kerala',
  'Healthy Diet',
  'Budget-Friendly',
  'Vegetarian',
  'Non-Vegetarian',
] as const;

app.get('/api/thalis', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const favoritesOnly = req.query.favorites === 'true';
  const rows = db
    .prepare('SELECT * FROM thalis WHERE is_public = 1 OR user_id = ? ORDER BY is_public ASC, created_at DESC')
    .all(userId) as Array<Record<string, unknown>>;
  const favSet = getUserThaliFavSet(userId);
  let thalis = rows.map((r) => serializeThali(r, favSet, userId));
  if (favoritesOnly) thalis = thalis.filter((t) => t.is_favorite);
  res.json({ thalis });
});

app.get('/api/thalis/:id', requireAuth, (req: AuthRequest, res) => {
  const row = db
    .prepare('SELECT * FROM thalis WHERE id = ? AND (is_public = 1 OR user_id = ?)')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!row) return res.status(404).json({ error: 'Thali not found.' });
  const favSet = getUserThaliFavSet(req.user!.id);
  res.json({ thali: serializeThali(row, favSet, req.user!.id) });
});

const generateThaliSchema = z.object({
  thaliType: z.enum(THALI_TYPES).default('South Indian'),
  dietPreference: z.enum(['Vegetarian', 'Non-Vegetarian', 'Vegan', 'Jain']).default('Vegetarian'),
  language: z.string().trim().min(2).max(40).default('English'),
  budget: z.enum(['Budget', 'Moderate', 'Premium']).default('Moderate'),
  servings: z.number().int().min(1).max(16).default(2),
});

app.post('/api/thalis/generate', requireAuth, async (req: AuthRequest, res) => {
  const parsed = generateThaliSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid Thali request.' });
  }
  const d = parsed.data;
  try {
    const citations = retrieveRelevantChunks(`${d.thaliType} Indian thali ${d.dietPreference}`, 3);
    const generated = await generateCompleteThali({
      thaliType: d.thaliType,
      dietPreference: d.thaliType === 'Non-Vegetarian' ? 'Non-Vegetarian' : d.dietPreference,
      language: d.language,
      budget: d.thaliType === 'Budget-Friendly' ? 'Budget' : d.budget,
      servings: d.servings,
      cookingExperience: req.user!.cooking_experience,
      allergies: req.user!.allergies,
      kitchenEquipment: req.user!.kitchen_equipment,
      citations,
    });

    const id = generateId('thl');
    const now = new Date().toISOString();
    const safeDishes = (generated.dishes || []).map((dish, idx) => ({
      ...dish,
      id: dish.id ? String(dish.id).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) : `dish-${idx + 1}`,
    }));

    db.prepare(`
      INSERT INTO thalis (
        id, user_id, is_public, thali_type, title, language, servings,
        diet_preference, budget_level, description, image_url,
        total_prep_min, total_cook_min, dishes_json, schedule_json, presentation_guide, created_at
      ) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      req.user!.id,
      d.thaliType,
      generated.title,
      d.language,
      d.servings,
      d.thaliType === 'Non-Vegetarian' ? 'Non-Vegetarian' : d.dietPreference,
      d.thaliType === 'Budget-Friendly' ? 'Budget' : d.budget,
      generated.description || '',
      '/src/assets/images/recipe_south_indian_1798613302185.jpg',
      Number(generated.total_prep_min || 25),
      Number(generated.total_cook_min || 45),
      JSON.stringify(safeDishes),
      JSON.stringify(generated.schedule || []),
      generated.presentation_guide || '',
      now
    );

    const row = db.prepare('SELECT * FROM thalis WHERE id = ?').get(id) as Record<string, unknown>;
    const favSet = getUserThaliFavSet(req.user!.id);
    res.status(201).json({ thali: serializeThali(row, favSet, req.user!.id) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate Thali.' });
  }
});

app.put('/api/thalis/:id', requireAuth, (req: AuthRequest, res) => {
  const existing = db
    .prepare('SELECT * FROM thalis WHERE id = ? AND (is_public = 1 OR user_id = ?)')
    .get(req.params.id, req.user!.id) as Record<string, unknown> | undefined;
  if (!existing) return res.status(404).json({ error: 'Thali not found.' });

  const body = req.body as { title?: string; dishes?: unknown[]; schedule?: unknown[] };
  if (!Array.isArray(body.dishes)) {
    return res.status(400).json({ error: 'Dishes list is required.' });
  }

  const nextTitle = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : String(existing.title);
  const nextSchedule = Array.isArray(body.schedule) ? body.schedule : safeJsonParse<unknown[]>(existing.schedule_json, []);
  const favSet = getUserThaliFavSet(req.user!.id);

  // If editing a public starter Thali, save a customized copy owned by this user so the public starter remains intact
  if (Boolean(existing.is_public) || existing.user_id !== req.user!.id) {
    const newId = generateId('thl');
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO thalis (
        id, user_id, is_public, thali_type, title, language, servings,
        diet_preference, budget_level, description, image_url,
        total_prep_min, total_cook_min, dishes_json, schedule_json, created_at
      ) VALUES (?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newId,
      req.user!.id,
      String(existing.thali_type),
      nextTitle.includes('(Custom)') ? nextTitle : `${nextTitle} (Custom)`,
      String(existing.language),
      Number(existing.servings || 2),
      String(existing.diet_preference),
      String(existing.budget_level),
      String(existing.description || ''),
      String(existing.image_url || ''),
      Number(existing.total_prep_min || 25),
      Number(existing.total_cook_min || 45),
      JSON.stringify(body.dishes),
      JSON.stringify(nextSchedule),
      now
    );
    const created = db.prepare('SELECT * FROM thalis WHERE id = ?').get(newId) as Record<string, unknown>;
    return res.status(201).json({ thali: serializeThali(created, favSet, req.user!.id), cloned: true });
  }

  db.prepare('UPDATE thalis SET title = ?, dishes_json = ?, schedule_json = ? WHERE id = ? AND user_id = ?').run(
    nextTitle,
    JSON.stringify(body.dishes),
    JSON.stringify(nextSchedule),
    req.params.id,
    req.user!.id
  );
  const updated = db.prepare('SELECT * FROM thalis WHERE id = ?').get(req.params.id) as Record<string, unknown>;
  res.json({ thali: serializeThali(updated, favSet, req.user!.id), cloned: false });
});

app.post('/api/thalis/:id/favorite', requireAuth, (req: AuthRequest, res) => {
  const thali = db
    .prepare('SELECT id FROM thalis WHERE id = ? AND (is_public = 1 OR user_id = ?)')
    .get(req.params.id, req.user!.id);
  if (!thali) return res.status(404).json({ error: 'Thali not found.' });

  const existing = db
    .prepare('SELECT 1 FROM thali_favorites WHERE user_id = ? AND thali_id = ?')
    .get(req.user!.id, req.params.id);

  if (existing) {
    db.prepare('DELETE FROM thali_favorites WHERE user_id = ? AND thali_id = ?').run(req.user!.id, req.params.id);
    return res.json({ is_favorite: false });
  }
  db.prepare('INSERT INTO thali_favorites (user_id, thali_id, created_at) VALUES (?, ?, ?)').run(
    req.user!.id,
    req.params.id,
    new Date().toISOString()
  );
  res.json({ is_favorite: true });
});

app.delete('/api/thalis/:id', requireAuth, (req: AuthRequest, res) => {
  const result = db
    .prepare('DELETE FROM thalis WHERE id = ? AND user_id = ? AND is_public = 0')
    .run(req.params.id, req.user!.id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Thali not found or cannot be deleted.' });
  }
  res.json({ ok: true });
});

// ---------- COOKING PROGRESS ROUTES ----------
const VALID_PROGRESS_TYPES = new Set(['recipe', 'thali_dish', 'thali_schedule']);

app.get('/api/progress/:targetType/:targetId', requireAuth, (req: AuthRequest, res) => {
  const { targetType, targetId } = req.params;
  if (!VALID_PROGRESS_TYPES.has(targetType) || !targetId || targetId.length > 160) {
    return res.status(400).json({ error: 'Invalid progress target.' });
  }
  const row = db
    .prepare(
      'SELECT current_step, completed_steps_json, checked_ingredients_json, paused, updated_at FROM cooking_progress WHERE user_id = ? AND target_type = ? AND target_id = ?'
    )
    .get(req.user!.id, targetType, targetId) as Record<string, unknown> | undefined;

  if (!row) {
    return res.json({
      progress: { current_step: 0, completed_steps: [], checked_ingredients: [], paused: false, updated_at: null },
    });
  }
  res.json({
    progress: {
      current_step: Number(row.current_step || 0),
      completed_steps: safeJsonParse<number[]>(row.completed_steps_json, []),
      checked_ingredients: safeJsonParse<number[]>(row.checked_ingredients_json, []),
      paused: Boolean(row.paused),
      updated_at: String(row.updated_at),
    },
  });
});

const progressSchema = z.object({
  current_step: z.number().int().min(0).max(200),
  completed_steps: z.array(z.number().int().min(0).max(200)).max(200),
  checked_ingredients: z.array(z.number().int().min(0).max(200)).max(200),
  paused: z.boolean().optional(),
});

app.put('/api/progress/:targetType/:targetId', requireAuth, (req: AuthRequest, res) => {
  const { targetType, targetId } = req.params;
  if (!VALID_PROGRESS_TYPES.has(targetType) || !targetId || targetId.length > 160) {
    return res.status(400).json({ error: 'Invalid progress target.' });
  }
  const parsed = progressSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid progress payload.' });
  }
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO cooking_progress (user_id, target_type, target_id, current_step, completed_steps_json, checked_ingredients_json, paused, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, target_type, target_id) DO UPDATE SET
      current_step = excluded.current_step,
      completed_steps_json = excluded.completed_steps_json,
      checked_ingredients_json = excluded.checked_ingredients_json,
      paused = excluded.paused,
      updated_at = excluded.updated_at
  `).run(
    req.user!.id,
    targetType,
    targetId,
    parsed.data.current_step,
    JSON.stringify(parsed.data.completed_steps),
    JSON.stringify(parsed.data.checked_ingredients),
    parsed.data.paused ? 1 : 0,
    now
  );
  res.json({ ok: true, updated_at: now });
});

// ---------- DASHBOARD SUMMARY ----------
app.get('/api/dashboard', requireAuth, (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const today = new Date().toISOString().slice(0, 10);

  const favCount = (db.prepare('SELECT COUNT(*) as c FROM favorites WHERE user_id = ?').get(userId) as { c: number }).c;
  const generatedCount = (db.prepare('SELECT COUNT(*) as c FROM recipes WHERE user_id = ?').get(userId) as { c: number }).c;
  const mealPlanCount = (db.prepare('SELECT COUNT(*) as c FROM meal_plans WHERE user_id = ?').get(userId) as { c: number }).c;
  const thaliCount = (db.prepare('SELECT COUNT(*) as c FROM thalis WHERE is_public = 1 OR user_id = ?').get(userId) as { c: number }).c;
  const docCount = (db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }).c;
  const todayMacros = db
    .prepare(
      `SELECT COALESCE(SUM(calories), 0) as calories,
              COALESCE(SUM(protein_g), 0) as protein_g,
              COALESCE(SUM(carbs_g), 0) as carbs_g,
              COALESCE(SUM(fat_g), 0) as fat_g,
              COALESCE(SUM(fiber_g), 0) as fiber_g
       FROM nutrition_logs WHERE user_id = ? AND log_date = ?`
    )
    .get(userId, today);

  const recentConversations = db
    .prepare('SELECT id, title, language, updated_at FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 4')
    .all(userId);

  res.json({
    stats: {
      favorites: favCount,
      generatedRecipes: generatedCount,
      mealPlans: mealPlanCount,
      thalis: thaliCount,
      knowledgeDocs: docCount,
    },
    todayMacros,
    recentConversations,
    ai: getActiveAiProviderInfo(),
  });
});

// Error handler for multer & unexpected errors
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err.message?.includes('File too large')) {
    return res.status(413).json({ error: 'Uploaded file exceeds the 10 MB limit.' });
  }
  res.status(500).json({ error: err.message || 'Internal server error.' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SmartChef AI server listening on http://localhost:${port}`);
  });
}

startServer();
