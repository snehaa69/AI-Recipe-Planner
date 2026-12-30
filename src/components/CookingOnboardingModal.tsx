import React, { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { User } from '../types';

interface CookingOnboardingModalProps {
  user: User;
  onComplete: (updated: User) => void;
}

const LEVELS: Array<{
  value: User['cooking_experience'];
  label: string;
  desc: string;
}> = [
  {
    value: 'Complete Beginner',
    label: '👶 Complete Beginner',
    desc: "I don't know how to cook. Teach me every step simply and safely.",
  },
  {
    value: 'Basic Learner',
    label: '🌱 Basic Learner',
    desc: 'I know a few simple recipes and want clear timing and flame cues.',
  },
  {
    value: 'Intermediate',
    label: '👩‍🍳 Intermediate',
    desc: 'I can cook regular meals and want balanced ideas and shortcuts.',
  },
  {
    value: 'Experienced',
    label: '⭐ Experienced',
    desc: 'I know advanced cooking and want crisp, creative recipe inspiration.',
  },
];

export function CookingOnboardingModal({ user, onComplete }: CookingOnboardingModalProps) {
  const [experience, setExperience] = useState<User['cooking_experience']>(
    user.cooking_experience || 'Complete Beginner'
  );
  const [allergies, setAllergies] = useState(user.allergies || '');
  const [equipment, setEquipment] = useState(
    user.kitchen_equipment || 'Gas stove, Pan, Pressure cooker, Knife, Chopping board'
  );
  const [budget, setBudget] = useState<User['budget_tier']>(user.budget_tier || 'Moderate');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest<{ user: User }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          cooking_experience: experience,
          allergies,
          kitchen_equipment: equipment,
          budget_tier: budget,
          onboarding_completed: true,
        }),
      });
      onComplete(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your cooking profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C241E]/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Personalize your cooking experience"
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bg-[#FAF8F2] border border-[#E3DFD3] rounded-2xl p-6 sm:p-8"
      >
        <p className="text-xs font-medium text-[#2D6A4F] mb-1">Welcome, {user.name.split(' ')[0]}</p>
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C241E]">
          How comfortable are you in the kitchen?
        </h2>
        <p className="mt-2 text-sm text-[#4F5A51]">
          We personalize every recipe step, safety cue, and chatbot answer to match your experience level. You can change this anytime in Profile.
        </p>

        {error && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-6">
          <div className="grid sm:grid-cols-2 gap-3">
            {LEVELS.map((lvl) => {
              const selected = experience === lvl.value;
              return (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => setExperience(lvl.value)}
                  className={`text-left p-4 rounded-xl border transition-colors ${
                    selected
                      ? 'bg-[#E8F1E8] border-[#2D6A4F] text-[#1C241E]'
                      : 'bg-white border-[#E3DFD3] hover:border-[#2D6A4F] text-[#1C241E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{lvl.label}</span>
                    {selected && <Check className="w-4 h-4 text-[#2D6A4F] shrink-0" />}
                  </div>
                  <p className="mt-1.5 text-xs text-[#4F5A51] leading-relaxed">{lvl.desc}</p>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E3DFD3]">
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Allergies or foods to avoid (optional)
              </label>
              <input
                type="text"
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                placeholder="e.g. Peanuts, lactose, gluten, none"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Preferred meal budget
              </label>
              <select
                value={budget}
                onChange={(e) => setBudget(e.target.value as User['budget_tier'])}
                className="w-full px-3 py-2 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
              >
                <option value="Budget">Budget-friendly</option>
                <option value="Moderate">Moderate</option>
                <option value="Premium">Premium</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">
                Available kitchen equipment
              </label>
              <input
                type="text"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                placeholder="e.g. Gas stove, induction, pan, pot, pressure cooker, mixer"
                className="w-full px-3.5 py-2 text-sm rounded-lg bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save & start cooking</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
