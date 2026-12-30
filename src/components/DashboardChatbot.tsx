import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Send,
  Mic,
  MicOff,
  Plus,
  Trash2,
  BookOpen,
  ChefHat,
  History,
  Volume2,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CHAT_LANGUAGE_OPTIONS } from '../lib/languages';
import type { ChatMessage, Conversation } from '../types';

interface DashboardChatbotProps {
  defaultLanguage: string;
  onHistoryChanged?: () => void;
  onOpenFullHistory?: () => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  autoSendPrompt?: { id: number; text: string } | null;
}

const SPEECH_LOCALES: Record<string, string> = {
  Auto: 'en-IN',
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

const QUICK_SUGGESTIONS = [
  '🍚 What can I cook with my ingredients?',
  '🥗 Suggest a healthy dinner.',
  '🍳 Give me a quick breakfast.',
  '💪 Suggest high-protein recipes.',
  '💰 Meals under ₹100.',
  '📅 Create a weekly meal plan.',
  '🆘 My curry is too spicy — how can I fix it?',
  '🧂 I added too much salt — help!',
  '🔥 My food is burning — what should I do?',
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function DashboardChatbot({
  defaultLanguage,
  onHistoryChanged,
  onOpenFullHistory,
  inputRef,
  autoSendPrompt,
}: DashboardChatbotProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState(defaultLanguage || 'Auto');
  const [useRag, setUseRag] = useState(true);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const [showDrawer, setShowDrawer] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (defaultLanguage && defaultLanguage !== 'English' && language === 'Auto') {
      setLanguage(defaultLanguage);
    }
  }, [defaultLanguage]);

  const loadHistory = useCallback(async (conversationId?: string) => {
    setLoadingHistory(true);
    try {
      const qs = conversationId ? `?conversationId=${encodeURIComponent(conversationId)}` : '';
      const res = await apiRequest<{
        conversations: Conversation[];
        activeConversation: Conversation | null;
        messages: ChatMessage[];
      }>(`/api/chat/history${qs}`);
      setConversations(res.conversations);
      setActiveConvId(res.activeConversation?.id || null);
      setMessages(res.messages || []);
      if (res.activeConversation?.language) {
        setLanguage(res.activeConversation.language);
      }
    } catch {
      // Leave welcome screen ready
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, sending]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const lastAutoIdRef = useRef<number>(0);
  useEffect(() => {
    if (autoSendPrompt && autoSendPrompt.id !== lastAutoIdRef.current && autoSendPrompt.text.trim()) {
      lastAutoIdRef.current = autoSendPrompt.id;
      handleSend(autoSendPrompt.text);
    }
  }, [autoSendPrompt]);

  const speakMessage = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 600));
      utter.lang = SPEECH_LOCALES[language] || 'en-IN';
      utter.rate = 0.94;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore if speech synthesis unavailable
    }
  };

  const handleNewChat = async () => {
    setError('');
    try {
      const res = await apiRequest<{ conversation: Conversation; messages: ChatMessage[] }>(
        '/api/chat/new',
        {
          method: 'POST',
          body: JSON.stringify({ language }),
        }
      );
      setConversations((prev) => [res.conversation, ...prev]);
      setActiveConvId(res.conversation.id);
      setMessages([]);
      setShowDrawer(false);
      onHistoryChanged?.();
      inputRef?.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start a new chat.');
    }
  };

  const handleDeleteConv = async (convId: string) => {
    setError('');
    try {
      await apiRequest(`/api/chat/delete/${convId}`, { method: 'DELETE' });
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);
      if (activeConvId === convId) {
        if (remaining.length > 0) {
          await loadHistory(remaining[0].id);
        } else {
          setActiveConvId(null);
          setMessages([]);
        }
      }
      onHistoryChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete conversation.');
    }
  };

  const handleSend = async (overrideText?: string, e?: React.FormEvent) => {
    e?.preventDefault();
    const text = (overrideText ?? input).trim();
    if (!text || sending) return;

    setError('');
    setInput('');
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: tempId,
        role: 'user',
        content: text,
        language,
        citations: [],
        created_at: new Date().toISOString(),
      },
    ]);

    try {
      const res = await apiRequest<{
        conversation: Conversation;
        userMessage: ChatMessage;
        assistantMessage: ChatMessage;
      }>('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          message: text,
          language,
          useRag,
        }),
      });
      setActiveConvId(res.conversation.id);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        res.userMessage,
        res.assistantMessage,
      ]);
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== res.conversation.id);
        return [res.conversation, ...filtered];
      });
      onHistoryChanged?.();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
      setInput(text);
      setError(err instanceof Error ? err.message : 'Could not reach the cooking assistant.');
    } finally {
      setSending(false);
    }
  };

  const toggleVoiceInput = () => {
    setError('');
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge, or type your question.');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = SPEECH_LOCALES[language] || 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      recognition.onerror = (event) => {
        if (event.error !== 'aborted') {
          setError('Microphone input could not be captured. Please check microphone permission.');
        }
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setError('Unable to start voice recognition.');
    }
  };

  return (
    <section
      id="dashboard-chatbot"
      aria-label="SmartChef AI Recipe Assistant Chatbot"
      className="bg-white border border-[#E3DFD3] rounded-2xl overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-[#F4F2EA] border-b border-[#E3DFD3] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#E8F1E8] flex items-center justify-center shrink-0">
            <ChefHat className="w-5 h-5 text-[#1E4D38]" strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-xl font-semibold text-[#1C241E] leading-tight truncate">
              AI Recipe Assistant
            </h2>
            <p className="text-xs text-[#4F5A51] truncate">
              10 Indian languages · recipe ideas · nutrition estimates · document citations
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="hidden sm:flex items-center gap-1.5 text-xs text-[#4F5A51] cursor-pointer pr-1 whitespace-nowrap">
            <input
              type="checkbox"
              checked={useRag}
              onChange={(e) => setUseRag(e.target.checked)}
              className="accent-[#2D6A4F]"
            />
            <BookOpen className="w-3.5 h-3.5 text-[#2D6A4F]" />
            <span>Citations</span>
          </label>

          <select
            aria-label="Assistant response language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-lg bg-white border border-[#E3DFD3] text-[#1C241E] focus:outline-none focus:border-[#2D6A4F]"
          >
            {CHAT_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.code === 'Auto' ? 'Auto Detect' : `${opt.label} (${opt.native})`}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowDrawer(!showDrawer)}
            className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FAF8F2] text-xs font-medium text-[#1C241E] flex items-center gap-1.5 whitespace-nowrap"
          >
            <History className="w-3.5 h-3.5 text-[#4F5A51]" />
            <span>History ({conversations.length})</span>
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            className="px-2.5 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-[#1E4D38] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New chat</span>
          </button>

          {activeConvId && (
            <button
              type="button"
              onClick={() => handleDeleteConv(activeConvId)}
              aria-label="Delete current conversation"
              title="Delete current conversation"
              className="p-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:bg-[#FDF2EE] text-[#9B3409] transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Collapsible inline chat history list */}
      {showDrawer && (
        <div className="px-5 py-3 bg-[#FAF8F2] border-b border-[#E3DFD3] space-y-2 max-h-48 overflow-y-auto">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#4F5A51]">Saved conversations</p>
            {onOpenFullHistory && (
              <button
                type="button"
                onClick={onOpenFullHistory}
                className="text-xs font-medium text-[#2D6A4F] hover:underline"
              >
                Open full history
              </button>
            )}
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-[#6B756D]">No past conversations yet.</p>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    activeConvId === conv.id
                      ? 'bg-[#E8F1E8] border-[#BBD6BE] text-[#1E4D38]'
                      : 'bg-white border-[#E3DFD3] hover:border-[#2D6A4F] text-[#1C241E]'
                  }`}
                  onClick={() => {
                    loadHistory(conv.id);
                    setShowDrawer(false);
                  }}
                >
                  <span className="truncate font-medium">{conv.title}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteConv(conv.id);
                    }}
                    aria-label={`Delete ${conv.title}`}
                    className="p-0.5 text-[#9B3409] hover:bg-[#FDF2EE] rounded shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Messages area */}
      <div className="h-[340px] sm:h-[380px] overflow-y-auto px-5 py-5 space-y-4 bg-[#FCFBF7]">
        {/* Always-friendly welcome bubble */}
        <div className="flex justify-start">
          <div className="max-w-[85%] rounded-2xl rounded-tl-sm px-4 py-3 bg-[#E8F1E8] border border-[#CBE0CC] text-sm text-[#1C241E] leading-relaxed">
            👋 Hello! I&apos;m your SmartChef AI Assistant. What would you like to cook today?
          </div>
        </div>

        {loadingHistory ? (
          <p className="text-xs text-[#6B756D] pl-1">Loading your recent conversation…</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-[#1E4D38] text-white rounded-tr-sm'
                    : 'bg-white border border-[#E3DFD3] text-[#1C241E] rounded-tl-sm'
                }`}
              >
                {msg.content}
                {msg.role === 'assistant' && (
                  <div className="mt-2.5 pt-2 border-t border-[#EAE6DA] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => speakMessage(msg.content)}
                      className="text-[11px] font-medium text-[#2D6A4F] hover:underline flex items-center gap-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Listen</span>
                    </button>
                  </div>
                )}
                {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-[#EAE6DA] space-y-1">
                    <p className="text-[11px] font-medium text-[#1E4D38] flex items-center gap-1">
                      <BookOpen className="w-3 h-3" />
                      <span>Sources cited</span>
                    </p>
                    {msg.citations.map((c, idx) => (
                      <p key={idx} className="text-[11px] text-[#4F5A51]">
                        {c.documentName} · excerpt {c.chunkIndex + 1}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {/* Typing indicator */}
        {sending && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white border border-[#E3DFD3] flex items-center gap-1.5">
              <span className="text-xs text-[#4F5A51] mr-1">SmartChef is typing</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F] animate-bounce [animation-delay:-0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F] animate-bounce [animation-delay:-0.1s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#2D6A4F] animate-bounce" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Suggestion Buttons */}
      <div className="px-5 pt-3 pb-2 bg-[#FAF8F2] border-t border-[#E3DFD3] flex flex-wrap gap-2">
        {QUICK_SUGGESTIONS.map((label) => (
          <button
            key={label}
            type="button"
            disabled={sending}
            onClick={() => handleSend(label)}
            className="text-xs px-3 py-1.5 rounded-lg bg-white border border-[#E3DFD3] hover:border-[#2D6A4F] hover:bg-[#E8F1E8] text-[#1C241E] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mx-5 mt-2 px-3.5 py-2 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-xs text-[#9B3409]">
          {error}
        </div>
      )}

      {/* Input Bar */}
      <form
        onSubmit={(e) => handleSend(undefined, e)}
        className="px-5 py-3.5 bg-[#FAF8F2] flex items-center gap-2.5"
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask me anything about cooking or recipes..."
          className="flex-1 min-w-0 px-4 py-2.5 text-sm rounded-xl bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
        />
        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={listening ? 'Stop voice input' : 'Start voice input'}
          title={listening ? 'Listening… click to stop' : 'Speak your question'}
          className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
            listening
              ? 'bg-[#FDF2EE] border-[#C85116] text-[#C85116]'
              : 'bg-white border-[#E3DFD3] hover:bg-[#E8F1E8] text-[#1E4D38]'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center gap-1.5 shrink-0 whitespace-nowrap"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
