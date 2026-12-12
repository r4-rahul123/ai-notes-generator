"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { prepareMarkdown } from "@/lib/prepareMarkdown";
import { BrandMark } from "@/components/BrandLogo";
import {
  GripVertical,
  Loader2,
  MessageCircle,
  Send,
  User,
  X,
  Database,
  CheckCircle2,
} from "lucide-react";

interface RagSource {
  chunkIndex: number;
  similarity: number;
  snippet: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: RagSource[];
}

interface NoteContext {
  title: string;
  topic: string;
  classLevel: string;
  summary: string;
  content: string;
  shortNotes: string;
  importantQuestions: string[];
}

interface NoteChatProps {
  noteId: string;
  noteContext: NoteContext;
}

const DEFAULT_WIDTH = 440;
const DEFAULT_HEIGHT = 590;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 400;
const MAX_WIDTH = 750;
const MAX_HEIGHT = 850;

export default function NoteChat({ noteId, noteContext }: NoteChatProps) {
  const STORAGE_KEY = `chat_history_${noteId}`;
  const SIZE_KEY = `chat_size_${noteId}`;

  const getInitialMessages = (): Message[] => {
    const welcomeMsg: Message = {
      role: "assistant",
      content: `Hi! Ask any question on **"${noteContext.title}"** — answers stay grounded in the chapters and formulas of this study note.`,
    };
    if (typeof window === "undefined") return [welcomeMsg];
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: Message[] = JSON.parse(saved);
        return parsed.length > 0 ? parsed : [welcomeMsg];
      }
    } catch {}
    return [welcomeMsg];
  };

  const getInitialSize = () => {
    if (typeof window === "undefined") return { w: DEFAULT_WIDTH, h: DEFAULT_HEIGHT };
    try {
      const saved = localStorage.getItem(SIZE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    return { w: DEFAULT_WIDTH, h: DEFAULT_HEIGHT };
  };

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>(getInitialMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number }>(getInitialSize);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isResizing = useRef(false);
  const resizeStart = useRef({ x: 0, y: 0, w: 0, h: 0 });

  useEffect(() => {
    try {
      const toSave = messages.slice(-7);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {}
  }, [messages, STORAGE_KEY]);

  useEffect(() => {
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(size));
    } catch {}
  }, [size, SIZE_KEY]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 100);
  }, [isOpen]);

  const startResize = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      isResizing.current = true;
      resizeStart.current = { x: e.clientX, y: e.clientY, w: size.w, h: size.h };

      const onMouseMove = (ev: MouseEvent) => {
        if (!isResizing.current) return;
        const dx = resizeStart.current.x - ev.clientX;
        const dy = resizeStart.current.y - ev.clientY;
        setSize({
          w: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, resizeStart.current.w + dx)),
          h: Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, resizeStart.current.h + dy)),
        });
      };

      const onMouseUp = () => {
        isResizing.current = false;
        window.removeEventListener("mousemove", onMouseMove);
        window.removeEventListener("mouseup", onMouseUp);
      };

      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
    },
    [size]
  );

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMessage: Message = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, noteContext, noteId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.reply,
          sources: data.ragSources || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I ran into an issue getting an answer. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const clearHistory = () => {
    const welcome: Message = {
      role: "assistant",
      content: `Hi! I'm your **Study Tutor** for **"${noteContext.title}"**. Ask me anything!`,
    };
    setMessages([welcome]);
  };

  return (
    <>
      {/* Floating Action Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="no-print fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 text-white px-4 py-2.5 sm:px-5 sm:py-3 rounded-full shadow-xl transition-all hover:scale-105 font-semibold text-sm border border-zinc-700/60 dark:border-teal-400/50 cursor-pointer"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Ask Tutor</span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div
          className="no-print fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-50 flex flex-col bg-white dark:bg-[#13151C] rounded-2xl shadow-2xl border border-stone-200 dark:border-[#252836] overflow-hidden"
          style={{
            width: `min(${size.w}px, calc(100vw - 1.5rem))`,
            height: `min(${size.h}px, calc(100dvh - 2rem))`,
          }}
        >
          {/* Resize Handle (top-left corner) */}
          <div
            onMouseDown={startResize}
            className="hidden sm:flex absolute top-0 left-0 w-5 h-5 cursor-nw-resize z-10 items-center justify-center opacity-40 hover:opacity-100 transition-opacity select-none"
            title="Drag to resize chat window"
          >
            <GripVertical className="h-3 w-3 text-white rotate-90" />
          </div>

          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-zinc-900 dark:bg-[#0E1016] border-b border-zinc-800 dark:border-[#252836] shrink-0 text-white select-none">
            <div className="flex items-center gap-2.5 min-w-0">
              <BrandMark size={28} />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-sm text-zinc-100">Note Tutor</p>
                  <span className="text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30">
                    Q&amp;A
                  </span>
                </div>
                <p className="text-xs text-zinc-400 truncate max-w-[190px]">
                  {noteContext.topic}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={clearHistory}
                title="Clear chat history"
                className="text-xs text-zinc-300 hover:text-white px-2 py-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
              >
                Clear
              </button>
              <button
                onClick={() => setIsOpen(false)}
                aria-label="Close tutor"
                className="hover:bg-white/10 rounded-full p-1.5 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4 text-zinc-300" />
              </button>
            </div>
          </div>

          {/* History Notice */}
          {messages.length > 1 && (
            <div className="text-center text-xs text-zinc-500 dark:text-zinc-400 py-1.5 bg-stone-50 dark:bg-[#0E1016] border-b border-stone-100 dark:border-[#252836] shrink-0 flex items-center justify-center gap-1.5 select-none">
              <Database className="h-3 w-3 text-teal-600 dark:text-teal-400" />
              Grounded in Your Study Note · History Saved
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAF9F6] dark:bg-[#0B0C10]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                {msg.role === "user" ? (
                  <div className="shrink-0 w-7 h-7 rounded-full bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 flex items-center justify-center">
                    <User className="h-3.5 w-3.5" />
                  </div>
                ) : (
                  <BrandMark size={26} className="mt-0.5" />
                )}

                <div className="max-w-[85%] space-y-1.5">
                  <div
                    className={`px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-teal-700 dark:bg-teal-500 text-white dark:text-zinc-950 rounded-tr-sm font-medium"
                        : "bg-white dark:bg-[#13151C] border border-stone-200/90 dark:border-[#252836] text-zinc-900 dark:text-zinc-100 rounded-tl-sm shadow-2xs"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <div className="space-y-2 [&_p]:leading-relaxed [&_ul]:space-y-1 [&_ul]:my-1.5 [&_ul]:pl-4 [&_ul]:list-disc [&_ol]:space-y-1 [&_ol]:my-1.5 [&_ol]:pl-4 [&_ol]:list-decimal [&_li]:leading-normal [&_strong]:font-bold [&_strong]:text-zinc-950 dark:[&_strong]:text-white [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded-md [&_code]:bg-stone-100 dark:[&_code]:bg-[#1A1D27] [&_code]:text-teal-700 dark:[&_code]:text-teal-300 [&_code]:font-mono [&_code]:text-xs [&_code]:box-decoration-clone [&_pre]:my-2 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:bg-zinc-900 [&_pre]:text-zinc-100 [&_pre]:text-xs [&_pre]:overflow-x-auto [&_h1]:text-sm [&_h2]:text-xs [&_h3]:text-xs [&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold [&_blockquote]:border-l-2 [&_blockquote]:border-teal-500 [&_blockquote]:pl-2.5 [&_blockquote]:my-1.5 [&_blockquote]:italic [&_table]:w-full [&_table]:text-xs [&_th]:border [&_th]:p-1 [&_td]:border [&_td]:p-1">
                        <ReactMarkdown
                          remarkPlugins={[remarkMath, remarkGfm]}
                          rehypePlugins={[[rehypeKatex, { strict: false, throwOnError: false, output: "html" }]]}
                        >
                          {prepareMarkdown(msg.content)}
                        </ReactMarkdown>
                      </div>
                    )}
                  </div>

                  {/* RAG Citation Sources Badge */}
                  {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pt-0.5 pl-1">
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Matched {msg.sources.length} section(s) from your notes
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5 items-center">
                <BrandMark size={26} />
                <div className="bg-white dark:bg-[#13151C] border border-stone-200 dark:border-[#252836] rounded-2xl rounded-tl-sm px-4 py-3 shadow-2xs">
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400 animate-spin" />
                    Finding relevant sections...
                  </span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggested Questions */}
          {messages.length === 1 && (
            <div className="px-4 py-2.5 bg-stone-50 dark:bg-[#0E1016] border-t border-stone-100 dark:border-[#252836] shrink-0">
              <p className="text-xs text-zinc-400 mb-1.5 font-medium">Try asking:</p>
              <div className="flex flex-wrap gap-2">
                {[
                  "Summarize key formulas/points",
                  "Explain this with a real example",
                  "What questions might come in exams?",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => {
                      setInput(q);
                      inputRef.current?.focus();
                    }}
                    className="text-xs bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 px-3 py-1 rounded-full hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors font-medium cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="px-4 py-3 bg-white dark:bg-[#13151C] border-t border-stone-200 dark:border-[#252836] flex gap-2 items-center shrink-0">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything from your notes..."
              disabled={loading}
              className="flex-1 text-xs sm:text-sm px-4 py-2.5 rounded-full border border-stone-200 dark:border-[#252836] focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 disabled:opacity-50 bg-stone-50 dark:bg-[#1A1D27] dark:text-zinc-100 dark:placeholder-zinc-500"
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-teal-700 hover:bg-teal-800 dark:bg-teal-500 dark:hover:bg-teal-400 dark:text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors shrink-0 shadow-xs cursor-pointer"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
