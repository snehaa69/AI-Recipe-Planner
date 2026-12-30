import measureWashImg from '../assets/images/stage_measure_wash_1798615961506.jpg';
import soakGrindImg from '../assets/images/stage_soak_grind_1798615961538.jpg';
import fermentBatterImg from '../assets/images/stage_ferment_batter_1798615960516.jpg';
import chopPrepImg from '../assets/images/stage_chop_prep_1798615959894.jpg';
import kneadRollImg from '../assets/images/stage_knead_roll_1798615960294.jpg';
import tawaCookImg from '../assets/images/stage_tawa_cook_1798615963102.jpg';
import steamTemperImg from '../assets/images/stage_steam_temper_1798615976943.jpg';
import thaliPlateImg from '../assets/images/stage_thali_plate_1798615978877.jpg';
import vegBowlImg from '../assets/images/recipe_veg_bowl_1798613300882.jpg';
import southIndianImg from '../assets/images/recipe_south_indian_1798613302185.jpg';
import paneerCurryImg from '../assets/images/recipe_paneer_curry_1798613303605.jpg';
import milletSaladImg from '../assets/images/recipe_millet_salad_1798613303004.jpg';
import sauceTrioImg from '../assets/images/sauce_academy_trio_1798616644897.jpg';
import whiteSaucePastaImg from '../assets/images/dish_white_sauce_pasta_1798616645557.jpg';
import pizzaMargheritaImg from '../assets/images/dish_pizza_margherita_1798616646965.jpg';
import globalAsianCurryImg from '../assets/images/dish_global_asian_curry_1798616647452.jpg';

const ASSET_MAP: Record<string, string> = {
  '/src/assets/images/stage_measure_wash_1798615961506.jpg': measureWashImg,
  '/src/assets/images/stage_soak_grind_1798615961538.jpg': soakGrindImg,
  '/src/assets/images/stage_ferment_batter_1798615960516.jpg': fermentBatterImg,
  '/src/assets/images/stage_chop_prep_1798615959894.jpg': chopPrepImg,
  '/src/assets/images/stage_knead_roll_1798615960294.jpg': kneadRollImg,
  '/src/assets/images/stage_tawa_cook_1798615963102.jpg': tawaCookImg,
  '/src/assets/images/stage_steam_temper_1798615976943.jpg': steamTemperImg,
  '/src/assets/images/stage_thali_plate_1798615978877.jpg': thaliPlateImg,
  '/src/assets/images/recipe_veg_bowl_1798613300882.jpg': vegBowlImg,
  '/src/assets/images/recipe_south_indian_1798613302185.jpg': southIndianImg,
  '/src/assets/images/recipe_paneer_curry_1798613303605.jpg': paneerCurryImg,
  '/src/assets/images/recipe_millet_salad_1798613303004.jpg': milletSaladImg,
  '/src/assets/images/sauce_academy_trio_1798616644897.jpg': sauceTrioImg,
  '/src/assets/images/dish_white_sauce_pasta_1798616645557.jpg': whiteSaucePastaImg,
  '/src/assets/images/dish_pizza_margherita_1798616646965.jpg': pizzaMargheritaImg,
  '/src/assets/images/dish_global_asian_curry_1798616647452.jpg': globalAsianCurryImg,
};

export function resolveAssetUrl(src?: string): string {
  if (!src) return '';
  return ASSET_MAP[src] || src;
}

export interface StageVisualMeta {
  image: string;
  label: string;
  caption: string;
}

export const STAGE_IMAGES = {
  measureWash: measureWashImg,
  soakGrind: soakGrindImg,
  fermentBatter: fermentBatterImg,
  chopPrep: chopPrepImg,
  kneadRoll: kneadRollImg,
  tawaCook: tawaCookImg,
  steamTemper: steamTemperImg,
  thaliPlate: thaliPlateImg,
  vegBowl: vegBowlImg,
  southIndian: southIndianImg,
  paneerCurry: paneerCurryImg,
  milletSalad: milletSaladImg,
  sauceTrio: sauceTrioImg,
  whiteSaucePasta: whiteSaucePastaImg,
  pizzaMargherita: pizzaMargheritaImg,
  globalAsianCurry: globalAsianCurryImg,
};

export function resolveStageVisual(
  title: string,
  instruction: string,
  stageType?: string,
  fallbackDishImage?: string
): StageVisualMeta {
  const explicit = (stageType || '').toLowerCase().trim();
  const combined = `${explicit} ${title} ${instruction}`.toLowerCase();

  if (explicit === 'ferment' || combined.includes('ferment') || combined.includes('rise overnight') || combined.includes('bubbl')) {
    return {
      image: fermentBatterImg,
      label: 'Fermentation stage',
      caption: 'Airy, foamy batter risen in volume with fine bubbles throughout.',
    };
  }
  if (explicit === 'grind' || combined.includes('grind') || combined.includes('mixer') || combined.includes('blend') || combined.includes('puree') || combined.includes('chutney paste')) {
    return {
      image: soakGrindImg,
      label: 'Grinding & draining stage',
      caption: 'Soaked grains drained and ground smoothly with small splashes of water.',
    };
  }
  if (explicit === 'knead' || explicit === 'roll' || combined.includes('knead') || combined.includes('dough') || combined.includes('roll ') || combined.includes('chakla') || combined.includes('belan') || combined.includes('poori')) {
    return {
      image: kneadRollImg,
      label: 'Dough & rolling stage',
      caption: 'Soft, non-sticky dough rested smoothly and rolled evenly with light dusting flour.',
    };
  }
  if (explicit === 'measure' || explicit === 'wash' || explicit === 'soak' || explicit === 'drain' || combined.includes('measure') || combined.includes('select') || combined.includes('wash') || combined.includes('rinse') || combined.includes('soak') || combined.includes('drain')) {
    return {
      image: measureWashImg,
      label: 'Measure, wash & soak',
      caption: 'Raw grains and lentils measured in steel cups and rinsed until water clears.',
    };
  }
  if (explicit === 'chop' || combined.includes('chop') || combined.includes('peel') || combined.includes('dice') || combined.includes('slice') || combined.includes('grate') || combined.includes('cut ')) {
    return {
      image: chopPrepImg,
      label: 'Prep & chopping stage',
      caption: 'Fresh washed produce cut evenly before lighting the stove.',
    };
  }
  if (explicit === 'serve' || explicit === 'plate' || combined.includes('serve') || combined.includes('plate') || combined.includes('presentation') || combined.includes('garnish') || combined.includes('accompan')) {
    const resolved = resolveAssetUrl(fallbackDishImage);
    return {
      image: resolved || thaliPlateImg,
      label: 'Serving & presentation',
      caption: 'Final dish plated neatly alongside its warm and cool accompaniments.',
    };
  }
  if (combined.includes('dosa') && (combined.includes('tawa') || combined.includes('spread') || combined.includes('crisp') || combined.includes('ladle') || combined.includes('cook'))) {
    return {
      image: tawaCookImg,
      label: 'Tawa cooking stage',
      caption: 'Batter spread smoothly in circles over a seasoned cast-iron tawa on low-medium flame.',
    };
  }
  if (explicit === 'steam' || explicit === 'temper' || combined.includes('temper') || combined.includes('tadka') || combined.includes('mustard') || combined.includes('sambar') || combined.includes('simmer') || combined.includes('whistle') || combined.includes('pressure cooker') || combined.includes('steam') || combined.includes('boil')) {
    return {
      image: steamTemperImg,
      label: 'Simmering & tempering stage',
      caption: 'Gentle steam and aromatic spices crackling in warm oil with steady flame control.',
    };
  }
  if (combined.includes('paneer') || combined.includes('gravy') || combined.includes('masala')) {
    return {
      image: paneerCurryImg,
      label: 'Curry & gravy cooking',
      caption: 'Silky masala simmered gently until aromatic and richly coated.',
    };
  }
  if (combined.includes('tawa') || combined.includes('roast') || combined.includes('fry') || combined.includes('bake') || combined.includes('cook')) {
    return {
      image: tawaCookImg,
      label: 'Active cooking stage',
      caption: 'Steady heat cooking with crisp edges and careful flame control.',
    };
  }

  if (combined.includes('sauce') || combined.includes('whisk') || combined.includes('roux') || combined.includes('bechamel') || combined.includes('b\u00e9chamel') || combined.includes('marinara') || combined.includes('pesto') || combined.includes('emulsif')) {
    return {
      image: sauceTrioImg,
      label: 'Sauce preparation stage',
      caption: 'Stir smoothly over gentle heat until glossy, lump-free, and coating the back of a spoon.',
    };
  }

  return {
    image: resolveAssetUrl(fallbackDishImage) || vegBowlImg,
    label: 'Preparation stage',
    caption: 'Keep utensils nearby and check visual cues before moving to the next step.',
  };
}

/** Scales leading numeric quantities (integers, decimals, fractions like 1/2 or 1 1/2) in ingredient strings. */
export function scaleIngredientQuantity(line: string, ratio: number): string {
  if (!Number.isFinite(ratio) || Math.abs(ratio - 1) < 0.01) return line;
  const trimmed = line.trim();

  // Mixed fraction e.g. "1 1/2 cups rice"
  const mixedMatch = trimmed.match(/^(\d+)\s+(\d+)\/(\d+)(\s+.*)$/);
  if (mixedMatch) {
    const val = Number(mixedMatch[1]) + Number(mixedMatch[2]) / Number(mixedMatch[3]);
    return `${formatScaledNumber(val * ratio)}${mixedMatch[4]}`;
  }
  // Simple fraction e.g. "1/2 cup urad dal"
  const fracMatch = trimmed.match(/^(\d+)\/(\d+)(\s+.*)$/);
  if (fracMatch) {
    const val = Number(fracMatch[1]) / Number(fracMatch[2]);
    return `${formatScaledNumber(val * ratio)}${fracMatch[3]}`;
  }
  // Decimal or integer e.g. "2.5 cups water" or "3 potatoes"
  const numMatch = trimmed.match(/^(\d+(?:\.\d+)?)(\s*[-–]\s*\d+(?:\.\d+)?)?(\s+.*)$/);
  if (numMatch) {
    const startVal = Number(numMatch[1]) * ratio;
    if (numMatch[2]) {
      const endRaw = numMatch[2].replace(/[-–\s]/g, '');
      const endVal = Number(endRaw) * ratio;
      return `${formatScaledNumber(startVal)}–${formatScaledNumber(endVal)}${numMatch[3]}`;
    }
    return `${formatScaledNumber(startVal)}${numMatch[3]}`;
  }
  return line;
}

function formatScaledNumber(n: number): string {
  const rounded = Math.round(n * 4) / 4; // clean quarter increments
  if (Math.abs(rounded - Math.round(rounded)) < 0.01) return String(Math.round(rounded));
  const whole = Math.floor(rounded);
  const rem = rounded - whole;
  const fracMap: Record<string, string> = { '0.25': '¼', '0.5': '½', '0.75': '¾' };
  const frac = fracMap[rem.toFixed(2)] || rem.toFixed(2).replace(/^0/, '');
  return whole > 0 ? `${whole} ${frac}` : frac;
}

/** Consolidates all ingredients across a Thali's dishes into a clean categorized shopping list. */
export function buildCombinedShoppingList(
  dishes: Array<{ role: string; title: string; ingredients: string[] }>,
  scaleRatio = 1
): Array<{ category: string; item: string; sources: string[] }> {
  const buckets = new Map<string, { category: string; item: string; sources: Set<string> }>();

  const categorize = (ing: string): string => {
    const l = ing.toLowerCase();
    if (/rice|dal|lentil|flour|atta|rava|semolina|millet|poha|chana|urad|toor|moong|ragi|bread|wheat/.test(l)) {
      return 'Grains, Rice & Pulses';
    }
    if (/onion|tomato|potato|bean|carrot|cabbage|pepper|chilli|coriander|curry|ginger|garlic|coconut|lemon|lime|vegetable|spinach|palak|banana|pea|cucumber/.test(l)) {
      return 'Fresh Produce & Herbs';
    }
    if (/curd|yogurt|milk|ghee|butter|paneer|cream|cheese|egg|chicken|fish|mutton/.test(l)) {
      return 'Dairy & Protein';
    }
    return 'Spices, Oils & Pantry';
  };

  for (const dish of dishes) {
    for (const rawIng of dish.ingredients || []) {
      const scaled = scaleIngredientQuantity(rawIng, scaleRatio);
      const key = scaled.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 48);
      if (!key) continue;
      if (!buckets.has(key)) {
        buckets.set(key, {
          category: categorize(scaled),
          item: scaled,
          sources: new Set([dish.role || dish.title]),
        });
      } else {
        buckets.get(key)!.sources.add(dish.role || dish.title);
      }
    }
  }

  return Array.from(buckets.values())
    .map((b) => ({
      category: b.category,
      item: b.item,
      sources: Array.from(b.sources),
    }))
    .sort((a, b) => a.category.localeCompare(b.category) || a.item.localeCompare(b.item));
}
