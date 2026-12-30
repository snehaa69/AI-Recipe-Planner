import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import type { AiProviderInfo, User } from '../types';

interface ProfileViewProps {
  user: User;
  aiInfo: AiProviderInfo | null;
  onUserUpdated: (user: User) => void;
}

export function ProfileView({ user, aiInfo, onUserUpdated }: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState(user.preferred_language);
  const [dietaryPreference, setDietaryPreference] = useState(user.dietary_preference);
  const [healthGoal, setHealthGoal] = useState(user.health_goal);
  const [familySize, setFamilySize] = useState(user.family_size);
  const [dailyCalorieTarget, setDailyCalorieTarget] = useState(user.daily_calorie_target);
  const [budgetTier, setBudgetTier] = useState<'Budget' | 'Moderate' | 'Premium'>(user.budget_tier);
  const [cookingExperience, setCookingExperience] = useState<User['cooking_experience']>(
    user.cooking_experience || 'Complete Beginner'
  );
  const [allergies, setAllergies] = useState(user.allergies || '');
  const [kitchenEquipment, setKitchenEquipment] = useState(
    user.kitchen_equipment || 'Gas stove, Pan, Pressure cooker, Knife, Chopping board'
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await apiRequest<{ user: User }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          phone,
          preferred_language: preferredLanguage,
          dietary_preference: dietaryPreference,
          health_goal: healthGoal,
          family_size: Number(familySize) || 2,
          daily_calorie_target: Number(dailyCalorieTarget) || 2000,
          budget_tier: budgetTier,
          cooking_experience: cookingExperience,
          allergies,
          kitchen_equipment: kitchenEquipment,
        }),
      });
      onUserUpdated(res.user);
      setNotice('Profile preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1C241E]">Profile & Preferences</h1>
        <p className="mt-1.5 text-sm text-[#4F5A51]">
          Customize your default language, dietary preference, calorie target, and household size for smarter suggestions.
        </p>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
          {error}
        </div>
      )}
      {notice && (
        <div className="px-4 py-3 rounded-lg bg-[#E8F1E8] border border-[#C6DEC8] text-sm text-[#1E4D38]">
          {notice}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-[#E3DFD3] rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Email address</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F4F2EA] border border-[#E3DFD3] text-[#6B756D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Phone number</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Preferred language</label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Dietary preference</label>
            <select
              value={dietaryPreference}
              onChange={(e) => setDietaryPreference(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Vegetarian">Vegetarian</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Jain">Jain</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Budget tier</label>
            <select
              value={budgetTier}
              onChange={(e) => setBudgetTier(e.target.value as 'Budget' | 'Moderate' | 'Premium')}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Budget">Budget</option>
              <option value="Moderate">Moderate</option>
              <option value="Premium">Premium</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Health goal</label>
            <input
              type="text"
              value={healthGoal}
              onChange={(e) => setHealthGoal(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Family size</label>
              <input
                type="number"
                min={1}
                max={20}
                value={familySize}
                onChange={(e) => setFamilySize(Number(e.target.value) || 2)}
                className="w-full px-3 py-2.5 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Calorie target</label>
              <input
                type="number"
                min={1000}
                max={5000}
                step={50}
                value={dailyCalorieTarget}
                onChange={(e) => setDailyCalorieTarget(Number(e.target.value) || 2000)}
                className="w-full px-3 py-2.5 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Cooking experience</label>
            <select
              value={cookingExperience}
              onChange={(e) => setCookingExperience(e.target.value as User['cooking_experience'])}
              className="w-full px-3 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            >
              <option value="Complete Beginner">Complete Beginner</option>
              <option value="Basic Learner">Basic Learner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Experienced">Experienced</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Allergies / restrictions</label>
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g. Peanuts, lactose, gluten"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#1C241E] mb-1.5">Available kitchen equipment</label>
            <input
              type="text"
              value={kitchenEquipment}
              onChange={(e) => setKitchenEquipment(e.target.value)}
              placeholder="e.g. Gas stove, induction, pan, pot, pressure cooker, mixer"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#EAE6DA] flex items-center justify-between gap-4">
          <p className="text-xs text-[#6B756D]">
            Active AI service: <span className="text-[#1C241E] font-medium">{aiInfo?.provider || 'Server AI'}</span>
          </p>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-60 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving…' : 'Save preferences'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
