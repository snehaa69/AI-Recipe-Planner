import {
  Flame,
  Clock,
  Coffee,
  Sun,
  Moon,
  BookOpen,
  AlertTriangle,
  Play,
} from 'lucide-react';
import type { Recipe } from '../types';

interface LearnFromZeroSectionProps {
  onAskTeacher: (prompt: string) => void;
  onStartLessonRecipe: (recipe: Recipe) => void;
}

const BEGINNER_TOMATO_RICE: Recipe = {
  id: 'lesson-easy-tomato-rice',
  user_id: null,
  is_public: true,
  is_owner: false,
  is_favorite: false,
  title: 'Easy Tomato Rice (Beginner Lesson)',
  language: 'English',
  cuisine: 'Indian Home Style',
  diet_type: 'Vegan',
  budget_level: 'Budget',
  prep_time_min: 10,
  cook_time_min: 20,
  difficulty: 'Easy',
  servings: 2,
  calories: 310,
  protein_g: 6,
  carbs_g: 58,
  fat_g: 5,
  fiber_g: 3.5,
  image_url: '',
  description: 'A gentle first recipe designed for anyone who has never cooked before—safe stove use, washing rice, cutting onion and tomato, and checking doneness.',
  ingredients: [
    '1 cup rice (standard measuring cup or small steel glass)',
    '1 medium ripe tomato',
    '1 small onion',
    '2 cups clean drinking water (adjust slightly by rice type)',
    '1/2 teaspoon salt (you can taste and adjust later)',
    '1 teaspoon cooking oil',
  ],
  steps: [
    'Wash the rice: Put 1 cup rice into a bowl, pour clean water to cover it, swirl gently with clean fingers, and tilt to drain the cloudy water. Repeat twice.',
    'Prepare vegetables safely: Wash the tomato and onion. Peel the dry papery skin off the onion. Place on a flat chopping board, keep your fingers curled back away from the blade, and cut into small bite-sized pieces.',
    'Turn on the stove safely: Place a deep pan or pot on the burner first. Light the gas burner (or turn on induction) to MEDIUM heat. Add 1 teaspoon oil and wait about 30 seconds until it looks slightly glossy.',
    'Cook the onion and tomato: Slide the chopped onion into the pan carefully to avoid oil splash. Stir slowly with a flat spoon for 2 minutes until soft. Add tomato and 1/2 teaspoon salt; stir for 3 more minutes until mushy.',
    'Add rice and water: Pour in the washed drained rice and 2 cups water. Stir once gently so nothing sticks to the bottom. Place a lid on the pot and turn heat down to LOW.',
    'Cook until done: Let it simmer quietly for 15 minutes without lifting the lid too often. Carefully lift the lid away from your face (hot steam rises!). Press one grain between a spoon and your finger—if it is soft inside with no hard white dot, it is ready.',
    'Switch off safely and serve: Turn the stove knob completely OFF (or switch off induction power). Keep the pot covered for 3 minutes, fluff gently with a spoon, and serve warm. Enjoy your first homemade meal!',
  ],
  health_benefits: 'Simple, low-oil carbohydrate meal with vitamin C and lycopene from fresh cooked tomatoes. Nutrition values are estimates and not medical advice.',
  cooking_tips: 'Common beginner mistakes: (1) Keeping flame too high burns the bottom before rice softens—always lower to LOW after adding water. (2) Opening the lid every minute lets steam escape and makes rice undercooked.',
  source_citations: [],
  created_at: new Date().toISOString(),
};

const MODULES = [
  {
    title: 'Basic Kitchen Skills',
    desc: 'Stove & induction safety, washing rice, cutting veggies safely.',
    icon: Flame,
    prompt: 'I am a complete beginner. Teach me basic kitchen skills: how to safely turn on a gas stove or induction, wash rice, peel and chop onion safely, and understand low/medium/high flame.',
  },
  {
    title: '10-Minute Recipes',
    desc: 'Ultra-simple meals for busy days with zero fuss.',
    icon: Clock,
    prompt: 'I am a complete beginner. Give me 3 very easy 10-minute Indian recipes with exact measurements and step-by-step instructions.',
  },
  {
    title: 'Easy Indian Breakfast',
    desc: 'Simple poha, upma, toast, and curd bowls for beginners.',
    icon: Coffee,
    prompt: 'Teach me one easy Indian breakfast for a complete beginner, explaining every utensil, flame level, and timing cue.',
  },
  {
    title: 'Beginner Lunch Recipes',
    desc: 'One-pot khichdi, easy dal, and tomato rice.',
    icon: Sun,
    prompt: 'I am a complete beginner. Teach me how to make an easy healthy Indian lunch in one pot, explaining every step from washing ingredients to turning off the stove safely.',
  },
  {
    title: 'Simple Dinner Recipes',
    desc: 'Light, comforting dinners with minimal washing up.',
    icon: Moon,
    prompt: 'Suggest a simple, comforting Indian dinner recipe for a complete beginner with step-by-step instructions and how to check when it is fully cooked.',
  },
  {
    title: 'Basic Cooking Lessons',
    desc: 'Measuring spoons, spices, and knowing when food is done.',
    icon: BookOpen,
    prompt: 'Explain basic cooking lessons for someone who has never cooked: how to measure cups and teaspoons, when to add salt, what sauté and simmer mean, and how to taste food safely.',
  },
  {
    title: 'Common Cooking Mistakes',
    desc: 'How to avoid burnt food, excess salt, and mushy rice.',
    icon: AlertTriangle,
    prompt: 'What are the most common beginner Indian cooking mistakes and how can I avoid or safely fix them?',
  },
];

export function LearnFromZeroSection({
  onAskTeacher,
  onStartLessonRecipe,
}: LearnFromZeroSectionProps) {
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#1C241E]">
            🌟 Learn Cooking From Zero
          </h2>
          <p className="text-sm text-[#4F5A51]">
            Never cooked before? Pick a lesson below or launch our guided step-by-step Tomato Rice class.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onStartLessonRecipe(BEGINNER_TOMATO_RICE)}
          className="px-4 py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" fill="currentColor" />
          <span>Start Cooking: Easy Tomato Rice</span>
        </button>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.title}
              type="button"
              onClick={() => onAskTeacher(m.prompt)}
              className="text-left p-4 rounded-xl bg-white border border-[#E3DFD3] hover:border-[#2D6A4F] hover:bg-[#F4F8F4] transition-colors space-y-2"
            >
              <Icon className="w-5 h-5 text-[#2D6A4F]" strokeWidth={1.7} />
              <h3 className="font-display text-base font-semibold text-[#1C241E]">{m.title}</h3>
              <p className="text-xs text-[#4F5A51] leading-relaxed">{m.desc}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
