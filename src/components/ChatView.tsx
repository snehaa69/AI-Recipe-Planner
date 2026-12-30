import React, { useState, useEffect, useRef } from 'react';
import { Send, Plus, Trash2, BookOpen, Loader2, MessageSquareText } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { CHAT_LANGUAGE_OPTIONS, SUPPORTED_LANGUAGES } from '../lib/languages';
import type { ChatMessage, Conversation } from '../types';

interface ChatViewProps {
  defaultLanguage: string;
}

export function ChatView({ defaultLanguage }: ChatViewProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [language, setLanguage] = useState(defaultLanguage || 'Auto');
  const [useRag, setUseRag] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = async () => {
    try {
      const res = await apiRequest<{ conversations: Conversation[] }>('/api/conversations');
      setConversations(res.conversations);
    } catch {
      // Quietly handle
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const openConversation = async (convId: string) => {
    setError('');
    try {
      const res = await apiRequest<{ conversation: Conversation; messages: ChatMessage[] }>(
        `/api/conversations/${convId}/messages`
      );
      setActiveConvId(convId);
      setMessages(res.messages);
      if (res.conversation?.language) {
        setLanguage(res.conversation.language);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation.');
    }
  };

  const handleNewChat = () => {
    setActiveConvId(null);
    setMessages([]);
    setError('');
  };

  const handleDeleteConv = async (e: React.MouseEvent, convId: string) => {
    e.stopPropagation();
    try {
      await apiRequest(`/api/conversations/${convId}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConvId === convId) {
        handleNewChat();
      }
    } catch {
      // Ignore
    }
  };

  const handleSend = async (e?: React.FormEvent, overridePrompt?: string) => {
    e?.preventDefault();
    const text = (overridePrompt ?? input).trim();
    if (!text || sending) return;
    setError('');
    setInput('');
    setSending(true);

    const optimisticId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: optimisticId,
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
        ...prev.filter((m) => m.id !== optimisticId),
        res.userMessage,
        res.assistantMessage,
      ]);
      loadConversations();
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setInput(text);
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  const currentSample =
    SUPPORTED_LANGUAGES.find((l) => l.code === language)?.samplePrompt ||
    SUPPORTED_LANGUAGES[0].samplePrompt;

  return (
    <div className="grid lg:grid-cols-12 gap-5 h-[calc(100vh-148px)] min-h-[560px]">
      {/* Conversations list */}
      <aside className="lg:col-span-3 bg-white border border-[#E3DFD3] rounded-2xl flex flex-col overflow-hidden">
        <div className="p-4 border-b border-[#E3DFD3] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-[#1C241E]">Conversations</h2>
          <button
            type="button"
            onClick={handleNewChat}
            className="px-2.5 py-1.5 rounded-lg bg-[#E8F1E8] hover:bg-[#D5E6D6] text-[#1E4D38] text-xs font-medium flex items-center gap-1 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {conversations.length === 0 ? (
            <p className="text-xs text-[#6B756D] p-4 leading-relaxed">
              Your multilingual cooking chats are saved privately here.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => openConversation(conv.id)}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors ${
                  activeConvId === conv.id ? 'bg-[#E8F1E8] text-[#1E4D38]' : 'hover:bg-[#FAF8F2] text-[#1C241E]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate">{conv.title}</p>
                  <p className="text-[11px] text-[#6B756D]">{conv.language}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteConv(e, conv.id)}
                  aria-label="Delete conversation"
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#FDF2EE] text-[#9B3409] transition-opacity"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main chat pane */}
      <section className="lg:col-span-9 bg-white border border-[#E3DFD3] rounded-2xl flex flex-col overflow-hidden">
        <header className="px-5 py-3.5 border-b border-[#E3DFD3] bg-[#F4F2EA] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-semibold text-[#1C241E]">Multilingual Cooking Assistant</h1>
            <p className="text-xs text-[#4F5A51]">Supports 10 Indian languages with automatic detection</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs text-[#4F5A51] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={useRag}
                onChange={(e) => setUseRag(e.target.checked)}
                className="accent-[#2D6A4F]"
              />
              <BookOpen className="w-3.5 h-3.5 text-[#2D6A4F]" />
              <span>Use knowledge base</span>
            </label>
            <select
              aria-label="Chat language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="px-3 py-1.5 rounded-lg text-xs bg-white border border-[#E3DFD3] text-[#1C241E]"
            >
              {CHAT_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code === 'Auto' ? 'Auto Detect' : `${opt.label} (${opt.native})`}
                </option>
              ))}
            </select>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-lg mx-auto my-auto pt-10 text-center space-y-4">
              <MessageSquareText className="w-9 h-9 text-[#2D6A4F] mx-auto opacity-80" strokeWidth={1.6} />
              <h3 className="font-display text-2xl font-semibold text-[#1C241E]">
                Ask anything about cooking or nutrition
              </h3>
              <p className="text-sm text-[#4F5A51] leading-relaxed">
                Write in English, Kannada, Hindi, Marathi, Tamil, Telugu, Malayalam, Bengali, Gujarati, or Punjabi. SmartChef AI replies in your chosen language and cites uploaded kitchen guides when relevant.
              </p>
              <button
                type="button"
                onClick={() => handleSend(undefined, currentSample)}
                className="inline-block text-left text-xs px-4 py-3 rounded-xl bg-[#FAF8F2] border border-[#E3DFD3] hover:border-[#2D6A4F] text-[#1C241E] transition-colors max-w-md"
              >
                Try: “{currentSample}”
              </button>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#1E4D38] text-white'
                      : 'bg-[#FAF8F2] border border-[#E3DFD3] text-[#1C241E]'
                  }`}
                >
                  {msg.content}
                  {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#E3DFD3] space-y-1.5">
                      <p className="text-[11px] font-medium text-[#1E4D38] flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        <span>Verified sources referenced</span>
                      </p>
                      {msg.citations.map((c, idx) => (
                        <div key={idx} className="text-[11px] text-[#4F5A51]">
                          <span className="font-medium text-[#1C241E]">{c.documentName}</span>
                          <span> · excerpt {c.chunkIndex + 1}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl bg-[#FAF8F2] border border-[#E3DFD3] text-sm text-[#4F5A51] flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#2D6A4F]" />
                <span>Preparing response…</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-5 mb-2 px-4 py-2 rounded-lg bg-[#FDF2EE] border border-[#F0C8B8] text-xs text-[#9B3409]">
            {error}
          </div>
        )}

        <form onSubmit={handleSend} className="p-4 border-t border-[#E3DFD3] bg-[#FAF8F2] flex items-center gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in any of the 10 Indian languages or English…"
            className="flex-1 px-4 py-2.5 text-sm rounded-xl bg-white border border-[#E3DFD3] focus:outline-none focus:border-[#2D6A4F]"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#C85116] hover:bg-[#AE430E] disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
