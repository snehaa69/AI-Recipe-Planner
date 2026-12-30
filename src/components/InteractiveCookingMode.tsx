import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Volume2,
  Timer,
  Play,
  Pause,
  RotateCcw,
  Send,
  Mic,
  MicOff,
  MessageSquareText,
  Loader2,
  Flame,
  Utensils,
  ShieldCheck,
  CheckCircle2,
  Package,
  Eye,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { resolveStageVisual } from '../lib/stageVisuals';
import type { Recipe, RecipeTutorialStep, ThaliScheduleStep } from '../types';

interface InteractiveCookingModeProps {
  recipe: Recipe;
  language: string;
  onClose: () => void;
  targetType?: 'recipe' | 'thali_dish' | 'thali_schedule';
  targetId?: string;
  detailedSteps?: RecipeTutorialStep[];
  scheduleSteps?: ThaliScheduleStep[];
}

const SPEECH_LOCALES: Record<string, string> = {
  English: 'en-IN',
  Kannada: 'kn-IN',
  Hindi: 'hi-IN',
  Marathi: 'mr-IN',
  Tamil: 'ta-IN',
  Telugu: 'te-IN',
  Malayalam: 'ml-IN',
  Bengali: 'bn-IN',
  Gujarati: 'gu-IN',
  Punjabi: 'pa-IN',
};

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function InteractiveCookingMode({
  recipe,
  language,
  onClose,
  targetType = 'recipe',
  targetId,
  detailedSteps,
  scheduleSteps,
}: InteractiveCookingModeProps) {
  const effectiveTargetId = targetId || recipe.id;
  const isScheduleMode = Boolean(scheduleSteps && scheduleSteps.length > 0);

  const resolvedDetailedSteps = useMemo<RecipeTutorialStep[] | null>(() => {
    if (detailedSteps && detailedSteps.length > 0) return detailedSteps;
    if (recipe.tutorial?.detailed_steps && recipe.tutorial.detailed_steps.length > 0) {
      return recipe.tutorial.detailed_steps;
    }
    return null;
  }, [detailedSteps, recipe.tutorial]);

  const totalSteps = isScheduleMode
    ? scheduleSteps!.length
    : resolvedDetailedSteps
    ? resolvedDetailedSteps.length
    : Math.max(1, recipe.steps.length);

  const [stepIdx, setStepIdx] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [checkedIngredients, setCheckedIngredients] = useState<Set<number>>(new Set());
  const [tutorialPaused, setTutorialPaused] = useState(false);
  const [hasSavedProgress, setHasSavedProgress] = useState(false);
  const [introOpen, setIntroOpen] = useState(false);
  const [progressLoaded, setProgressLoaded] = useState(false);

  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  const [showAskAi, setShowAskAi] = useState(false);
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState('');
  const [asking, setAsking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');
  const [convId, setConvId] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecInstance | null>(null);

  const activeSchedule = isScheduleMode ? scheduleSteps![stepIdx] : null;
  const activeDetailed = !isScheduleMode && resolvedDetailedSteps ? resolvedDetailedSteps[stepIdx] : null;
  const activePlain = !isScheduleMode && !resolvedDetailedSteps
    ? recipe.steps[stepIdx] || 'Follow the recipe safely and switch off the stove when done.'
    : '';

  const activeTitle = activeSchedule
    ? activeSchedule.dish_name
    : activeDetailed
    ? activeDetailed.title
    : `Step ${stepIdx + 1}`;

  const activeInstruction = activeSchedule
    ? activeSchedule.instruction
    : activeDetailed
    ? activeDetailed.instruction
    : activePlain;

  const activeDurationMin = activeSchedule
    ? activeSchedule.duration_min
    : activeDetailed
    ? activeDetailed.duration_min
    : 5;

  const activeWhatYouSee = activeDetailed?.what_you_see || '';
  const stageVisual = resolveStageVisual(
    activeTitle,
    activeInstruction,
    activeDetailed?.stage_type || activeSchedule?.phase,
    recipe.image_url
  );
  const progressPct = Math.round((completedSteps.size / totalSteps) * 100);

  // Load saved progress from SQLite
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await apiRequest<{
          progress: {
            current_step: number;
            completed_steps: number[];
            checked_ingredients: number[];
            paused?: boolean;
            updated_at: string | null;
          };
        }>(`/api/progress/${encodeURIComponent(targetType)}/${encodeURIComponent(effectiveTargetId)}`);
        if (!cancelled && res.progress) {
          const safeIdx = Math.min(Math.max(0, res.progress.current_step || 0), totalSteps - 1);
          const resumed = Boolean(
            res.progress.updated_at &&
            ((res.progress.completed_steps?.length || 0) > 0 || safeIdx > 0 || res.progress.paused)
          );
          setStepIdx(safeIdx);
          setCompletedSteps(new Set(res.progress.completed_steps || []));
          setCheckedIngredients(new Set(res.progress.checked_ingredients || []));
          setTutorialPaused(Boolean(res.progress.paused));
          setHasSavedProgress(resumed);
          if (!resumed) setIntroOpen(true);
        }
      } catch {
        if (!cancelled) setIntroOpen(true);
      } finally {
        if (!cancelled) setProgressLoaded(true);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [targetType, effectiveTargetId, totalSteps]);

  // Persist progress changes to SQLite
  useEffect(() => {
    if (!progressLoaded) return;
    const id = setTimeout(() => {
      apiRequest(`/api/progress/${encodeURIComponent(targetType)}/${encodeURIComponent(effectiveTargetId)}`, {
        method: 'PUT',
        body: JSON.stringify({
          current_step: stepIdx,
          completed_steps: Array.from(completedSteps),
          checked_ingredients: Array.from(checkedIngredients),
          paused: tutorialPaused,
        }),
      }).catch(() => {});
    }, 200);
    return () => clearTimeout(id);
  }, [progressLoaded, targetType, effectiveTargetId, stepIdx, completedSteps, checkedIngredients, tutorialPaused]);

  // Update timer default when switching steps
  useEffect(() => {
    if (!timerRunning && activeDurationMin > 0) {
      setTimerSeconds(Math.min(activeDurationMin, 120) * 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIdx, activeDurationMin]);

  useEffect(() => {
    if (!timerRunning || tutorialPaused) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          speakText('Your cooking timer is done. Please check your food safely.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, tutorialPaused]);

  useEffect(() => {
    return () => {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop();
    };
  }, []);

  const speakText = (text: string) => {
    setVoiceNote('');
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setVoiceNote('Spoken audio is not supported in this browser.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = SPEECH_LOCALES[language] || 'en-IN';
      utter.rate = 0.92;
      window.speechSynthesis.speak(utter);
    } catch {
      setVoiceNote('Unable to play spoken audio.');
    }
  };

  const handlePauseToggle = () => {
    setTutorialPaused((prev) => {
      const next = !prev;
      if (next) {
        setTimerRunning(false);
        window.speechSynthesis?.cancel();
      }
      return next;
    });
  };

  const toggleStepComplete = () => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(stepIdx)) next.delete(stepIdx);
      else next.add(stepIdx);
      return next;
    });
  };

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleAskAi = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const q = (preset ?? question).trim();
    if (!q || asking) return;
    setQuestion('');
    setAsking(true);
    setShowAskAi(true);
    try {
      const contextMsg = `I am currently cooking "${recipe.title}" at Step ${stepIdx + 1} of ${totalSteps} (${activeTitle}): "${activeInstruction}". My question: ${q}`;
      const res = await apiRequest<{
        conversation: { id: string };
        assistantMessage: { content: string };
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: convId,
          message: contextMsg,
          language,
          useRag: true,
        }),
      });
      setConvId(res.conversation.id);
      setAiAnswer(res.assistantMessage.content);
      speakText(res.assistantMessage.content.slice(0, 420));
    } catch (err) {
      setAiAnswer(err instanceof Error ? err.message : 'Unable to reach your cooking teacher.');
    } finally {
      setAsking(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceNote('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const rec = new Rec();
    rec.lang = SPEECH_LOCALES[language] || 'en-IN';
    rec.interimResults = false;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript);
        handleAskAi(undefined, transcript);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF8F2] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="px-4 sm:px-6 py-3.5 bg-[#F4F2EA] border-b border-[#E3DFD3] flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <p className="text-xs text-[#2D6A4F] font-medium">
            {isScheduleMode ? 'Complete Thali Tutorial' : 'From Raw Ingredients Tutorial'} · {recipe.difficulty} · {tutorialPaused ? 'Paused' : 'Saved in SQLite'}
          </p>
          <h1 className="font-display text-lg sm:text-2xl font-semibold text-[#1C241E] truncate">
            {recipe.title}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePauseToggle}
            className={`px-3 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 whitespace-nowrap ${
              tutorialPaused
                ? 'bg-[#1E4D38] border-[#1E4D38] text-white'
                : 'bg-white border-[#E3DFD3] hover:bg-[#FAF8F2] text-[#1C241E]'
            }`}
          >
            {tutorialPaused ? <Play className="w-3.5 h-3.5" fill="currentColor" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{tutorialPaused ? 'Resume Tutorial' : 'Pause Tutorial'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-2 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-xs font-medium text-[#1C241E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <X className="w-4 h-4" />
            <span>Exit</span>
          </button>
        </div>
      </header>

      {/* Progress bar */}
      <div className="h-1.5 w-full bg-[#E8F1E8] shrink-0">
        <div className="h-full bg-[#2D6A4F] transition-all" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 max-w-6xl w-full mx-auto">
        {/* Welcome / Start Tutorial Overview */}
        {introOpen ? (
          <div className="max-w-2xl mx-auto bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
            <div className="h-56 bg-[#E8F1E8] relative">
              <img
                src={stageVisual.image}
                alt={recipe.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#16231B]/75 via-[#16231B]/20 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 text-white">
                <p className="text-xs text-[#E4EDE6]">Zero prior experience needed · {totalSteps} guided stages</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-0.5">{recipe.title}</h2>
              </div>
            </div>
            <div className="p-6 space-y-5">
              <p className="text-sm text-[#4F5A51] leading-relaxed">
                This step-by-step teacher walks you from raw ingredients all the way to the finished plate—showing stage photos, exact measurements, flame settings, timers, and what you should see at every step. You can pause and resume anytime.
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs border-y border-[#EAE6DA] py-3.5 tabular-nums">
                <div>
                  <p className="text-[#6B756D]">Total stages</p>
                  <p className="font-mono font-semibold text-base text-[#1C241E]">{totalSteps}</p>
                </div>
                <div>
                  <p className="text-[#6B756D]">Prep + Cook</p>
                  <p className="font-mono font-semibold text-base text-[#1C241E]">
                    {recipe.prep_time_min + recipe.cook_time_min}m
                  </p>
                </div>
                <div>
                  <p className="text-[#6B756D]">Servings</p>
                  <p className="font-mono font-semibold text-base text-[#1C241E]">{recipe.servings}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white border border-[#E3DFD3] text-sm font-medium text-[#4F5A51] hover:bg-[#FAF8F2]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIntroOpen(false);
                    setTutorialPaused(false);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] text-white text-sm font-medium flex items-center gap-2"
                >
                  <Play className="w-4 h-4" fill="currentColor" />
                  <span>{hasSavedProgress ? 'Resume Tutorial' : 'Start Tutorial'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Sidebar: Timer + Checklist */}
            <aside className="lg:col-span-4 space-y-5 order-2 lg:order-1">
              <div className="bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#1C241E] flex items-center gap-2">
                    <Timer className="w-4 h-4 text-[#C85116]" />
                    <span>Cooking timer</span>
                  </h2>
                  <span className="font-mono text-2xl font-semibold text-[#1C241E] tabular-nums">
                    {formatTimer(timerSeconds)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[2, 5, 10, 15, 20].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerSeconds(m * 60);
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#F4F2EA] hover:bg-[#E8F1E8] text-xs font-mono text-[#1C241E]"
                    >
                      {m}m
                    </button>
                  ))}
                  {activeDurationMin > 0 && activeDurationMin <= 120 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setTimerSeconds(activeDurationMin * 60);
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#E8F1E8] hover:bg-[#D5E6D6] text-xs font-mono text-[#1E4D38]"
                    >
                      Step ({activeDurationMin}m)
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={tutorialPaused}
                    onClick={() => setTimerRunning((r) => !r)}
                    className="flex-1 py-2 rounded-lg bg-[#1E4D38] hover:bg-[#163A2A] disabled:opacity-50 text-white text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{timerRunning ? 'Pause' : 'Start timer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(Math.min(activeDurationMin || 5, 120) * 60);
                    }}
                    aria-label="Reset timer"
                    className="p-2 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FAF8F2] text-[#4F5A51]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#1C241E]">
                    {isScheduleMode ? 'Thali checklist' : 'Ingredient checklist'}
                  </h2>
                  <span className="text-xs text-[#6B756D] tabular-nums">
                    {checkedIngredients.size}/{recipe.ingredients.length}
                  </span>
                </div>
                <ul className="space-y-2 max-h-80 overflow-y-auto pr-1">
                  {recipe.ingredients.map((item, idx) => {
                    const done = checkedIngredients.has(idx);
                    return (
                      <li key={idx}>
                        <button
                          type="button"
                          onClick={() => toggleIngredient(idx)}
                          className="w-full flex items-start gap-2.5 text-left text-xs leading-snug py-1"
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              done ? 'bg-[#2D6A4F] border-[#2D6A4F] text-white' : 'border-[#C8C3B3] bg-white'
                            }`}
                          >
                            {done && <Check className="w-3 h-3" />}
                          </span>
                          <span className={done ? 'line-through text-[#6B756D]' : 'text-[#1C241E]'}>{item}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </aside>

            {/* Main Active Step Card */}
            <section className="lg:col-span-8 space-y-5 order-1 lg:order-2">
              {tutorialPaused && (
                <div className="bg-[#FDF2EE] border border-[#F0C8B8] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#9B3409]">Tutorial paused</p>
                    <p className="text-xs text-[#4F5A51]">
                      Your place (Step {stepIdx + 1}) and checklist are saved. Remember to turn off gas flames before leaving the kitchen.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePauseToggle}
                    className="px-4 py-2 rounded-lg bg-[#1E4D38] text-white text-xs font-medium flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" fill="currentColor" />
                    <span>Resume Tutorial</span>
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden">
                {/* Authentic Stage-Matched Visual Photo */}
                <div className="relative h-56 sm:h-64 bg-[#E8F1E8]">
                  <img
                    src={stageVisual.image}
                    alt={`${stageVisual.label} for ${activeTitle}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#16231B]/80 via-[#16231B]/20 to-transparent" />
                  <div className="absolute top-3 left-4 right-4 flex items-center justify-between text-xs text-white/95">
                    <span className="font-mono bg-[#16231B]/60 px-2.5 py-1 rounded-md tabular-nums">
                      Step {stepIdx + 1} of {totalSteps}
                    </span>
                    <span className="bg-[#16231B]/60 px-2.5 py-1 rounded-md tabular-nums">
                      {completedSteps.size} completed ({progressPct}%)
                    </span>
                  </div>
                  <div className="absolute bottom-4 left-5 right-5 text-white">
                    <p className="text-xs text-[#E4EDE6]">
                      {stageVisual.label}
                      {activeSchedule ? ` · ${activeSchedule.phase} · ${activeSchedule.mode}` : ''}
                    </p>
                    <h2 className="font-display text-xl sm:text-2xl font-semibold leading-snug mt-0.5">
                      {activeTitle}
                    </h2>
                  </div>
                </div>

                <div className="p-6 sm:p-7 space-y-5">
                  <p className="text-base sm:text-lg text-[#1C241E] leading-relaxed">
                    {activeInstruction}
                  </p>

                  {/* What you should see at this stage */}
                  <div className="bg-[#E8F1E8] border border-[#CBE0CC] rounded-xl p-4 flex items-start gap-3">
                    <Eye className="w-4 h-4 text-[#1E4D38] shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed text-[#1C241E]">
                      <span className="font-semibold text-[#1E4D38]">What you should see: </span>
                      {activeWhatYouSee || stageVisual.caption}
                    </div>
                  </div>

                  {/* Structured Step Metadata */}
                  {activeDetailed && (
                    <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#EAE6DA] text-xs">
                      <div className="space-y-1">
                        <p className="font-medium text-[#6B756D] flex items-center gap-1.5">
                          <Package className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          <span>What you need</span>
                        </p>
                        <p className="text-[#1C241E] leading-relaxed">{activeDetailed.needed}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-[#6B756D] flex items-center gap-1.5">
                          <Utensils className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          <span>Utensil required</span>
                        </p>
                        <p className="text-[#1C241E] leading-relaxed">{activeDetailed.utensil}</p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-[#6B756D] flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-[#C85116]" />
                          <span>Flame / heat & duration</span>
                        </p>
                        <p className="text-[#1C241E] font-mono tabular-nums">
                          {activeDetailed.flame} · {activeDetailed.duration_min} min
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-[#6B756D] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          <span>How to know it is complete</span>
                        </p>
                        <p className="text-[#1C241E] leading-relaxed">{activeDetailed.done_cue}</p>
                      </div>
                    </div>
                  )}

                  {activeSchedule && (
                    <div className="grid sm:grid-cols-2 gap-4 pt-4 border-t border-[#EAE6DA] text-xs">
                      <div className="space-y-1">
                        <p className="font-medium text-[#6B756D] flex items-center gap-1.5">
                          <Flame className="w-3.5 h-3.5 text-[#C85116]" />
                          <span>Flame / heat & time</span>
                        </p>
                        <p className="text-[#1C241E] font-mono tabular-nums">
                          {activeSchedule.flame} · {activeSchedule.duration_min} min
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-medium text-[#9B3409] flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C85116]" />
                          <span>Safety note</span>
                        </p>
                        <p className="text-[#1C241E] leading-relaxed">{activeSchedule.safety_note}</p>
                      </div>
                    </div>
                  )}

                  {voiceNote && (
                    <p className="text-xs text-[#9B3409] bg-[#FDF2EE] border border-[#F0C8B8] rounded-lg px-3 py-2">
                      {voiceNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={toggleStepComplete}
                      className={`px-4 py-2 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                        completedSteps.has(stepIdx)
                          ? 'bg-[#E8F1E8] border-[#2D6A4F] text-[#1E4D38]'
                          : 'bg-white border-[#E3DFD3] text-[#1C241E] hover:bg-[#FAF8F2]'
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>{completedSteps.has(stepIdx) ? 'Completed' : 'Mark Completed'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => speakText(`Step ${stepIdx + 1}: ${activeTitle}. ${activeInstruction}`)}
                      className="px-4 py-2 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#E8F1E8] text-xs font-medium text-[#1C241E] flex items-center gap-1.5"
                    >
                      <Volume2 className="w-4 h-4 text-[#2D6A4F]" />
                      <span>Repeat Instruction</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAskAi((s) => !s)}
                      className="px-4 py-2 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-xs font-medium text-[#1E4D38] flex items-center gap-1.5"
                    >
                      <MessageSquareText className="w-4 h-4" />
                      <span>Ask AI</span>
                    </button>
                  </div>

                  <div className="pt-5 border-t border-[#EAE6DA] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={stepIdx === 0}
                      onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2.5 rounded-xl bg-white border border-[#E3DFD3] hover:bg-[#FAF8F2] disabled:opacity-40 text-sm font-medium text-[#1C241E] flex items-center gap-1.5"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Previous Step</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompletedSteps((prev) => new Set(prev).add(stepIdx));
                        if (stepIdx < totalSteps - 1) setStepIdx((i) => i + 1);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] text-white text-sm font-medium flex items-center gap-1.5"
                    >
                      <span>{stepIdx === totalSteps - 1 ? 'Finish cooking' : 'Next Step'}</span>
                      {stepIdx < totalSteps - 1 && <ChevronRight className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Step Quick Jumper */}
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: totalSteps }).map((_, i) => {
                  const isDone = completedSteps.has(i);
                  const isCurrent = i === stepIdx;
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setStepIdx(i)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums border transition-colors ${
                        isCurrent
                          ? 'bg-[#C85116] border-[#C85116] text-white'
                          : isDone
                          ? 'bg-[#E8F1E8] border-[#2D6A4F]/40 text-[#1E4D38]'
                          : 'bg-white border-[#E3DFD3] text-[#4F5A51] hover:bg-[#F4F2EA]'
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>

              {/* Voice / Text Ask AI Panel */}
              {showAskAi && (
                <div className="bg-white border border-[#E3DFD3] rounded-2xl p-5 space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Explain this step more simply',
                      'How should it look right now?',
                      'What if I made a mistake here?',
                      'Can I replace an ingredient?',
                    ].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => handleAskAi(undefined, q)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] hover:bg-[#E8F1E8] text-[#1C241E]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={(e) => handleAskAi(e)} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask your cooking teacher about this step…"
                      className="flex-1 px-3.5 py-2 text-sm rounded-lg bg-[#FAF8F2] border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
                    />
                    <button
                      type="button"
                      onClick={toggleMic}
                      aria-label="Voice question"
                      className={`p-2 rounded-lg border ${
                        listening
                          ? 'bg-[#FDF2EE] border-[#C85116] text-[#C85116]'
                          : 'bg-white border-[#E3DFD3] text-[#1E4D38]'
                      }`}
                    >
                      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    <button
                      type="submit"
                      disabled={asking || !question.trim()}
                      className="px-3.5 py-2 rounded-lg bg-[#C85116] text-white text-xs font-medium disabled:opacity-50 flex items-center gap-1"
                    >
                      {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      <span>Ask</span>
                    </button>
                  </form>

                  {aiAnswer && (
                    <div className="p-4 rounded-xl bg-[#E8F1E8] border border-[#CBE0CC] text-sm text-[#1C241E] whitespace-pre-wrap leading-relaxed">
                      {aiAnswer}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
