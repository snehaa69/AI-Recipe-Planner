import React, { useState, useEffect } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { NutritionAnalysis, NutritionLog, User } from '../types';

interface NutritionViewProps {
  user: User;
  selectedLanguage: string;
}

export function NutritionView({ user, selectedLanguage }: NutritionViewProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);
  const [logs, setLogs] = useState<NutritionLog[]>([]);
  const [mealType, setMealType] = useState<'Breakfast' | 'Lunch' | 'Snack' | 'Dinner'>('Lunch');
  const [foodName, setFoodName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fiber, setFiber] = useState('');
  const [error, setError] = useState('');

  const [aiQuery, setAiQuery] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<NutritionAnalysis | null>(null);

  const loadLogs = async () => {
    try {
      const res = await apiRequest<{ logs: NutritionLog[] }>(`/api/nutrition/logs?date=${selectedDate}`);
      setLogs(res.logs);
    } catch {
      // Quietly handle
    }
  };

  useEffect(() => {
    loadLogs();
  }, [selectedDate]);

  const totals = logs.reduce(
    (acc, l) => ({
      calories: acc.calories + Number(l.calories || 0),
      protein: acc.protein + Number(l.protein_g || 0),
      carbs: acc.carbs + Number(l.carbs_g || 0),
      fat: acc.fat + Number(l.fat_g || 0),
      fiber: acc.fiber + Number(l.fiber_g || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
  );

  const chartData = [
    { name: 'Protein (g)', value: Math.round(totals.protein) },
    { name: 'Carbs (g)', value: Math.round(totals.carbs) },
    { name: 'Fat (g)', value: Math.round(totals.fat) },
    { name: 'Fiber (g)', value: Math.round(totals.fiber) },
  ];

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiRequest<{ log: NutritionLog }>('/api/nutrition/logs', {
        method: 'POST',
        body: JSON.stringify({
          log_date: selectedDate,
          meal_type: mealType,
          food_name: foodName,
          calories: Number(calories) || 0,
          protein_g: Number(protein) || 0,
          carbs_g: Number(carbs) || 0,
          fat_g: Number(fat) || 0,
          fiber_g: Number(fiber) || 0,
          notes: '',
        }),
      });
      setLogs((prev) => [res.log, ...prev]);
      setFoodName('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
      setFiber('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save nutrition entry.');
    }
  };

  const handleDeleteLog = async (id: string) => {
    try {
      await apiRequest(`/api/nutrition/logs/${id}`, { method: 'DELETE' });
      setLogs((prev) => prev.filter((l) => l.id !== id));
    } catch {
      // Ignore
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setError('');
    setAnalyzing(true);
    try {
      const res = await apiRequest<{ analysis: NutritionAnalysis }>('/api/nutrition/analyze', {
        method: 'POST',
        body: JSON.stringify({ query: aiQuery, language: selectedLanguage }),
      });
      setAnalysis(res.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze food.');
    } finally {
      setAnalyzing(false);
    }
  };

  const applyAnalysisToLog = () => {
    if (!analysis) return;
    setFoodName(analysis.food_name);
    setCalories(String(analysis.calories));
    setProtein(String(analysis.protein_g));
    setCarbs(String(analysis.carbs_g));
    setFat(String(analysis.fat_g));
    setFiber(String(analysis.fiber_g));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1C241E]">Nutrition & Health Assistant</h1>
          <p className="mt-1.5 text-sm text-[#4F5A51]">
            Track daily calories, protein, carbs, fat, and fiber, or ask for healthier ingredient swaps.
          </p>
        </div>
        <input
          type="date"
          aria-label="Select date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="px-3.5 py-2 text-sm font-mono rounded-lg bg-white border border-[#E3DFD3]"
        />
      </div>

      <p className="text-xs text-[#4F5A51] bg-[#F4F2EA] border border-[#E3DFD3] rounded-lg px-4 py-2.5">
        Note: All AI-generated calorie, macro, and nutrition values are estimates for everyday meal planning and are not medical advice.
      </p>

      {error && (
        <div className="px-4 py-3 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-sm text-[#9B3409]">
          {error}
        </div>
      )}

      {/* Daily Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 tabular-nums">
        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4">
          <p className="text-xs text-[#6B756D]">Calories</p>
          <p className="text-2xl font-semibold font-mono text-[#1C241E] mt-1">{totals.calories}</p>
          <p className="text-[11px] text-[#6B756D]">Target {user.daily_calorie_target} kcal</p>
        </div>
        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4">
          <p className="text-xs text-[#6B756D]">Protein</p>
          <p className="text-2xl font-semibold font-mono text-[#2D6A4F] mt-1">{totals.protein.toFixed(1)}g</p>
        </div>
        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4">
          <p className="text-xs text-[#6B756D]">Carbs</p>
          <p className="text-2xl font-semibold font-mono text-[#1C241E] mt-1">{totals.carbs.toFixed(1)}g</p>
        </div>
        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4">
          <p className="text-xs text-[#6B756D]">Fat</p>
          <p className="text-2xl font-semibold font-mono text-[#C85116] mt-1">{totals.fat.toFixed(1)}g</p>
        </div>
        <div className="bg-white border border-[#E3DFD3] rounded-xl p-4">
          <p className="text-xs text-[#6B756D]">Fiber</p>
          <p className="text-2xl font-semibold font-mono text-[#2D6A4F] mt-1">{totals.fiber.toFixed(1)}g</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* AI Estimator & Substitution Helper */}
        <section className="lg:col-span-6 bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#1C241E]">
            Estimate nutrition & healthy swaps
          </h2>
          <form onSubmit={handleAnalyze} className="flex gap-2">
            <input
              type="text"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder="e.g. 2 masala dosas with coconut chutney"
              className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
            <button
              type="submit"
              disabled={analyzing}
              className="px-4 py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] text-white text-sm font-medium whitespace-nowrap flex items-center gap-1.5"
            >
              {analyzing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Analyze</span>
            </button>
          </form>

          {analysis && (
            <div className="pt-4 border-t border-[#EAE6DA] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#1C241E]">{analysis.food_name}</h3>
                  <p className="text-xs text-[#6B756D]">{analysis.serving_description}</p>
                </div>
                <button
                  type="button"
                  onClick={applyAnalysisToLog}
                  className="px-3 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-[#1E4D38] text-xs font-medium whitespace-nowrap"
                >
                  Copy to log
                </button>
              </div>
              <p className="text-sm font-mono text-[#1C241E] tabular-nums">
                {analysis.calories} kcal · P {analysis.protein_g}g · C {analysis.carbs_g}g · F {analysis.fat_g}g · Fiber {analysis.fiber_g}g
              </p>
              <p className="text-xs text-[#4F5A51] leading-relaxed">{analysis.healthy_tips}</p>
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#1C241E]">Suggested ingredient swaps</p>
                {analysis.substitutions.map((s, idx) => (
                  <div key={idx} className="text-xs bg-[#FAF8F2] border border-[#EAE6DA] rounded-lg p-3">
                    <span className="font-medium text-[#1C241E]">{s.original}</span>
                    <span className="text-[#6B756D]"> → </span>
                    <span className="font-medium text-[#2D6A4F]">{s.substitute}</span>
                    <p className="mt-1 text-[#4F5A51]">{s.benefit}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Chart */}
        <section className="lg:col-span-6 bg-white border border-[#E3DFD3] rounded-2xl p-6">
          <h2 className="font-display text-xl font-semibold text-[#1C241E] mb-4">Macro distribution</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE6DA" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4F5A51' }} />
                <YAxis tick={{ fontSize: 12, fill: '#4F5A51' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#2D6A4F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Add Log Form */}
      <form onSubmit={handleAddLog} className="bg-white border border-[#E3DFD3] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#1C241E]">Log a meal</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-7 gap-3">
          <select
            value={mealType}
            onChange={(e) => setMealType(e.target.value as 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner')}
            className="px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
          >
            <option value="Breakfast">Breakfast</option>
            <option value="Lunch">Lunch</option>
            <option value="Snack">Snack</option>
            <option value="Dinner">Dinner</option>
          </select>
          <input
            type="text"
            required
            placeholder="Food name"
            value={foodName}
            onChange={(e) => setFoodName(e.target.value)}
            className="lg:col-span-2 px-3 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
          />
          <input
            type="number"
            required
            min={0}
            placeholder="kcal"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            className="px-3 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
          />
          <input
            type="number"
            step="0.1"
            min={0}
            placeholder="Protein g"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
            className="px-3 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
          />
          <input
            type="number"
            step="0.1"
            min={0}
            placeholder="Carbs g"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
            className="px-3 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
          />
          <div className="flex gap-2">
            <input
              type="number"
              step="0.1"
              min={0}
              placeholder="Fat g"
              value={fat}
              onChange={(e) => setFat(e.target.value)}
              className="w-1/2 px-2 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
            <input
              type="number"
              step="0.1"
              min={0}
              placeholder="Fib g"
              value={fiber}
              onChange={(e) => setFiber(e.target.value)}
              className="w-1/2 px-2 py-2 text-sm font-mono rounded-lg bg-[#FAF8F2] border border-[#E3DFD3]"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[#C85116] hover:bg-[#AE430E] text-white text-sm font-medium flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>Add entry</span>
          </button>
        </div>
      </form>

      {/* Logs Table */}
      <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3DFD3] bg-[#F4F2EA]">
          <h3 className="font-display text-lg font-semibold text-[#1C241E]">Logged entries for {selectedDate}</h3>
        </div>
        {logs.length === 0 ? (
          <p className="p-8 text-sm text-[#6B756D] text-center">No meals logged for this date yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF8F2] border-b border-[#E3DFD3] text-xs text-[#4F5A51]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Meal</th>
                  <th className="py-2.5 px-4 font-medium">Food</th>
                  <th className="py-2.5 px-4 font-medium text-right">Calories</th>
                  <th className="py-2.5 px-4 font-medium text-right">Protein</th>
                  <th className="py-2.5 px-4 font-medium text-right">Carbs</th>
                  <th className="py-2.5 px-4 font-medium text-right">Fat</th>
                  <th className="py-2.5 px-4 font-medium text-right">Fiber</th>
                  <th className="py-2.5 px-4" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE0] tabular-nums">
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 px-4 text-xs text-[#4F5A51]">{l.meal_type}</td>
                    <td className="py-2.5 px-4 font-medium text-[#1C241E]">{l.food_name}</td>
                    <td className="py-2.5 px-4 text-right font-mono">{l.calories}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#2D6A4F]">{l.protein_g}g</td>
                    <td className="py-2.5 px-4 text-right font-mono">{l.carbs_g}g</td>
                    <td className="py-2.5 px-4 text-right font-mono text-[#C85116]">{l.fat_g}g</td>
                    <td className="py-2.5 px-4 text-right font-mono">{l.fiber_g}g</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteLog(l.id)}
                        aria-label="Delete log entry"
                        className="p-1 text-[#9B3409] hover:bg-[#FDF2EE] rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
