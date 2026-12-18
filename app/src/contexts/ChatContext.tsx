import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { ChatMessage, ToolResult } from '../types';

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
}

interface ChatContextValue {
  messages: ChatMessage[];
  isLoading: boolean;
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => ChatMessage;
  updateMessage: (id: string, updates: Partial<Pick<ChatMessage, 'content' | 'toolResults' | 'suggestions' | 'action' | 'combos'>>) => void;
  setLoading: (v: boolean) => void;
  clearMessages: () => void;
  // Session management
  sessions: ChatSession[];
  activeSessionId: string;
  newChat: () => void;
  switchSession: (id: string) => void;
  deleteSession: (id: string) => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

const STORAGE_KEY = import.meta.env.MODE + '-kapri-chat-sessions';
const ACTIVE_KEY = import.meta.env.MODE + '-kapri-active-session';

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function createEmptySession(): ChatSession {
  const now = Date.now();
  return { id: uid(), title: 'New chat', messages: [], createdAt: now, updatedAt: now };
}

function deriveTitle(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return 'New chat';
  return clean.length > 42 ? clean.slice(0, 42) + '…' : clean;
}

function loadSessions(): ChatSession[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatSession[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && Array.isArray(s.messages))
      .map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({ ...m, timestamp: new Date(m.timestamp) })),
      }));
  } catch {
    return [];
  }
}

// Memoized once so both state initializers agree on the same starting data.
let INIT: { sessions: ChatSession[]; activeId: string } | null = null;
function getInit() {
  if (INIT) return INIT;
  const loaded = loadSessions();
  const sessions = loaded.length ? loaded : [createEmptySession()];
  let activeId = sessions[0].id;
  try {
    const saved = localStorage.getItem(ACTIVE_KEY);
    if (saved && sessions.some((s) => s.id === saved)) activeId = saved;
  } catch { /* ignore */ }
  INIT = { sessions, activeId };
  return INIT;
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [sessions, setSessions] = useState<ChatSession[]>(() => getInit().sessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(() => getInit().activeId);
  const [isLoading, setIsLoading] = useState(false);

  // Persist to localStorage (only sessions that actually have messages)
  useEffect(() => {
    try {
      const toSave = sessions.filter((s) => s.messages.length > 0);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      localStorage.setItem(ACTIVE_KEY, activeSessionId);
    } catch { /* ignore */ }
  }, [sessions, activeSessionId]);

  const addMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage => {
      const full: ChatMessage = { ...msg, id: uid(), timestamp: new Date() };
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeSessionId) return s;
          const isFirstUser = s.messages.length === 0 && msg.role === 'user';
          return {
            ...s,
            messages: [...s.messages, full],
            title: isFirstUser ? deriveTitle(msg.content) : s.title,
            updatedAt: Date.now(),
          };
        }),
      );
      return full;
    },
    [activeSessionId],
  );

  const updateMessage = useCallback(
    (id: string, updates: Partial<Pick<ChatMessage, 'content' | 'toolResults' | 'suggestions' | 'action' | 'combos'>>) => {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeSessionId) return s;
          return {
            ...s,
            messages: s.messages.map((m) => {
              if (m.id !== id) return m;
              const next = { ...m };
              if (updates.content !== undefined) next.content = updates.content;
              if (updates.toolResults !== undefined) next.toolResults = updates.toolResults;
              if (updates.suggestions !== undefined) next.suggestions = updates.suggestions;
              if (updates.action !== undefined) next.action = updates.action;
              if (updates.combos !== undefined) next.combos = updates.combos;
              return next;
            }),
            updatedAt: Date.now(),
          };
        }),
      );
    },
    [activeSessionId],
  );

  const setLoading = useCallback((v: boolean) => setIsLoading(v), []);

  const newChat = useCallback(() => {
    const s = createEmptySession();
    // Drop any other empty sessions so we don't accumulate blank chats
    setSessions((prev) => [s, ...prev.filter((p) => p.messages.length > 0)]);
    setActiveSessionId(s.id);
  }, []);

  const switchSession = useCallback((id: string) => {
    setActiveSessionId(id);
    // Reap stray empty sessions except the one we're switching to
    setSessions((prev) => prev.filter((s) => s.messages.length > 0 || s.id === id));
  }, []);

  const deleteSession = useCallback(
    (id: string) => {
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== id);
        if (remaining.length === 0) {
          const fresh = createEmptySession();
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (id === activeSessionId) setActiveSessionId(remaining[0].id);
        return remaining;
      });
    },
    [activeSessionId],
  );

  // Kept for backwards compatibility — behaves like starting a new chat.
  const clearMessages = useCallback(() => newChat(), [newChat]);

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const messages = activeSession?.messages ?? [];

  return (
    <ChatContext.Provider
      value={{
        messages,
        isLoading,
        addMessage,
        updateMessage,
        setLoading,
        clearMessages,
        sessions,
        activeSessionId,
        newChat,
        switchSession,
        deleteSession,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}

export type { ToolResult };
