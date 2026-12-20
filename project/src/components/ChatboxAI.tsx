"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChatBubbleLeftRightIcon,
  XMarkIcon,
  PaperAirplaneIcon,
  UserIcon,
  RocketLaunchIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/solid";
import { useTranslation } from "react-i18next";
import { useAnyOverlayOpen } from "@/lib/ui-overlay";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import type { Route } from "@/routers/types";
import {
  MAX_CHAT_HISTORY,
  MAX_CHAT_MESSAGE_LENGTH,
  sanitizeInternalHref,
  type ChatAction,
  type ChatLocale,
} from "@/lib/chat-types";

interface Message {
  role: "user" | "assistant";
  text: string;
  actions?: ChatAction[];
}

const STAFF_ROUTE_PREFIXES = [
  "/admin",
  "/checkin",
  "/housekeeping",
  "/orders",
  "/car-orders",
  "/experience-orders",
  "/laundry-orders",
  "/dashboard/admin",
  "/dashboard/receptionist",
  "/dashboard/reception",
  "/dashboard/housekeeping",
  "/dashboard/kitchen",
];

export default function ChatboxAI() {
  const { t, i18n } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const pathname = usePathname();
  const { currency } = useCurrency();
  const isOverlayOpen = useAnyOverlayOpen();
  const locale: ChatLocale = i18n.resolvedLanguage === "en" ? "en" : "vn";
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      text: t("chatGreeting"),
    },
  ]);
  const [inputVal, setInputVal] = useState("");
  const [loading, setLoading] = useState(false);
  const [showForm, setShowForm] = useState(false);

  // Support form fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [requestDesc, setRequestDesc] = useState("");
  const [formSubmitted, setFormSubmitted] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen, loading, showForm]);

  useEffect(() => {
    setMessages((currentMessages) =>
      currentMessages.length === 1 && currentMessages[0].role === "assistant"
        ? [{ role: "assistant", text: t("chatGreeting") }]
        : currentMessages
    );
  }, [locale, t]);

  const sendMessageText = async (rawText: string) => {
    const userText = rawText.trim().slice(0, MAX_CHAT_MESSAGE_LENGTH);
    if (!userText || loading || showForm) return;

    const nextMessages: Message[] = [
      ...messages,
      { role: "user", text: userText },
    ];
    setInputVal("");
    setMessages(nextMessages);
    setLoading(true);

    try {
      // Send only { messages, locale, currency } (excluding the initial greeting)
      const apiMessages = nextMessages
        .slice(1)
        .slice(-MAX_CHAT_HISTORY)
        .map((m) => ({
          role: m.role,
          text: m.text.slice(0, MAX_CHAT_MESSAGE_LENGTH),
        }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: apiMessages,
          locale,
          currency,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok && !data?.reply) {
        throw new Error(`API failed with status ${res.status}`);
      }

      const replyText =
        typeof data?.reply === "string" && data.reply.trim()
          ? data.reply
          : t("chatConnectionError");

      const safeActions: ChatAction[] = Array.isArray(data?.actions)
        ? data.actions.filter(
            (action: unknown): action is ChatAction =>
              Boolean(
                action &&
                  typeof action === "object" &&
                  typeof (action as ChatAction).label === "string" &&
                  sanitizeInternalHref((action as ChatAction).href)
              )
          )
        : [];

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: replyText,
          actions: safeActions.length > 0 ? safeActions : undefined,
        },
      ]);

      if (data?.triggerForm) {
        setShowForm(true);
      }
    } catch (err) {
      console.error("Chat error:", err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: t("chatConnectionError"),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessageText(inputVal);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !phone) {
      alert(t("chatRequiredContact"));
      return;
    }
    setFormSubmitted(true);

    try {
      const res = await fetch("/api/chat/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          requestDetails: requestDesc,
          language: locale,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to send request");
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: t("chatRequestSuccess", { name, phone }),
        },
      ]);
      setShowForm(false);
      setName("");
      setPhone("");
      setRequestDesc("");
    } catch (err) {
      console.error("Form submit error:", err);
      alert(t("chatRequestError"));
    } finally {
      setFormSubmitted(false);
    }
  };

  const quickPrompts = [
    t("chatQuickAvailability"),
    t("chatQuickGuide"),
    t("chatQuickMyBookings"),
    t("chatQuickPolicies"),
  ];

  const renderActions = (actions: ChatAction[]) => (
    <div className="mt-2.5 space-y-2">
      {actions.map((action, idx) => {
        const safeHref = sanitizeInternalHref(action.href);
        if (!safeHref) return null;

        const hasCardMeta = Boolean(
          action.meta?.roomName ||
            action.meta?.priceText ||
            action.meta?.dateRange ||
            action.meta?.badge
        );

        if (hasCardMeta) {
          return (
            <Link
              key={`${safeHref}-${idx}`}
              href={safeHref as Route}
              onClick={() => setIsOpen(false)}
              className="block rounded-2xl border border-blue-200 dark:border-blue-800/70 bg-blue-50/70 dark:bg-blue-950/30 p-3 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-all group"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {action.meta?.roomName && (
                    <p className="text-xs font-bold text-neutral-900 dark:text-white truncate">
                      {action.meta.roomName}
                    </p>
                  )}
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                    {action.meta?.priceText && (
                      <span className="font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                        {action.meta.priceText}
                      </span>
                    )}
                    {action.meta?.dateRange && (
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {action.meta.dateRange}
                      </span>
                    )}
                  </div>
                </div>
                {action.meta?.badge && (
                  <span className="shrink-0 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                    {action.meta.badge}
                  </span>
                )}
              </div>
              <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                <span>{action.label}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </div>
            </Link>
          );
        }

        const isPrimary = action.variant !== "secondary";
        return (
          <Link
            key={`${safeHref}-${idx}`}
            href={safeHref as Route}
            onClick={() => setIsOpen(false)}
            className={`inline-flex items-center gap-1.5 mr-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              isPrimary
                ? "bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                : "bg-neutral-100 hover:bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:hover:bg-neutral-600 dark:text-neutral-100 border border-neutral-200 dark:border-neutral-600"
            }`}
          >
            <span>{action.label}</span>
            <ArrowRightIcon className="w-3 h-3 shrink-0" />
          </Link>
        );
      })}
    </div>
  );

  const isStaffRoute = Boolean(
    pathname &&
      STAFF_ROUTE_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      )
  );
  const isStaffUser = Boolean(user && user.role !== "CUSTOMER");

  if (authLoading || isStaffRoute || isStaffUser) {
    return null;
  }

  return (
    <div
      className={`fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-4 md:bottom-6 md:right-6 flex flex-col items-end ${
        isOpen ? "z-40" : "z-[25]"
      } ${isOverlayOpen ? "hidden" : ""}`}
    >
      {/* Chat Window */}
      {isOpen && (
        <div className="mb-3 w-[calc(100vw-2rem)] sm:w-[400px] h-[min(65dvh,480px)] sm:h-[550px] bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-800 shadow-2xl flex flex-col overflow-hidden transition-all duration-300 transform scale-100 origin-bottom-right">
          {/* Header */}
          <div className="p-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                  <RocketLaunchIcon className="w-5 h-5 text-white" />
                </div>
                <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-neutral-900 rounded-full"></span>
              </div>
              <div>
                <h4 className="font-bold text-sm leading-tight">
                  {t("chatBrandName")}
                </h4>
                <span className="text-xs text-white/80">
                  {t("chatAssistantSubtitle")}
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-label={t("listingClose")}
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-full hover:bg-white/20 transition-all text-white/90 hover:text-white"
            >
              <XMarkIcon className="w-6 h-6" />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-neutral-50 dark:bg-neutral-950/20">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${
                  msg.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`flex items-start space-x-2 max-w-[88%] ${
                    msg.role === "user"
                      ? "flex-row-reverse space-x-reverse"
                      : "flex-row"
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      msg.role === "user"
                        ? "bg-blue-500 text-white"
                        : "bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <UserIcon className="w-4 h-4" />
                    ) : (
                      <RocketLaunchIcon className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`p-3 rounded-2xl text-sm leading-relaxed break-words ${
                        msg.role === "user"
                          ? "bg-blue-600 text-white rounded-tr-none"
                          : "bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 border border-neutral-100 dark:border-neutral-700/30 rounded-tl-none shadow-sm"
                      }`}
                    >
                      {String(msg.text || "")
                        .split("\n")
                        .map((line, lIdx) => (
                          <p key={lIdx} className={lIdx > 0 ? "mt-1" : undefined}>
                            {line.split(/(\*\*[^*]+\*\*)/g).map((part, pIdx) =>
                              part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
                                <strong key={pIdx} className="font-semibold">
                                  {part.slice(2, -2)}
                                </strong>
                              ) : (
                                <React.Fragment key={pIdx}>{part}</React.Fragment>
                              )
                            )}
                          </p>
                        ))}
                    </div>
                    {msg.role === "assistant" &&
                      msg.actions &&
                      msg.actions.length > 0 &&
                      renderActions(msg.actions)}
                  </div>
                </div>
              </div>
            ))}

            {/* Quick-start chips shown on initial greeting */}
            {messages.length === 1 && !loading && !showForm && (
              <div className="flex flex-wrap gap-1.5 pl-10">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessageText(prompt)}
                    className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Loading Indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="flex items-start space-x-2">
                  <div className="w-8 h-8 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 flex items-center justify-center">
                    <RocketLaunchIcon className="w-4 h-4" />
                  </div>
                  <div className="bg-white dark:bg-neutral-800 p-3 rounded-2xl rounded-tl-none border border-neutral-100 dark:border-neutral-700/30 shadow-sm flex items-center space-x-1">
                    <span className="w-2 h-2 bg-neutral-400 dark:bg-neutral-500 rounded-full animate-bounce"></span>
                    <span className="w-2 h-2 bg-neutral-400 dark:bg-neutral-500 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-2 h-2 bg-neutral-400 dark:bg-neutral-500 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                  </div>
                </div>
              </div>
            )}

            {/* Inline CSKH Form */}
            {showForm && (
              <div className="p-4 bg-white dark:bg-neutral-800 rounded-2xl border border-blue-100 dark:border-blue-900/30 shadow-md space-y-3">
                <h5 className="font-bold text-xs uppercase text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse"></span>
                  {t("chatSupportRequest")}
                </h5>
                <form onSubmit={handleFormSubmit} className="space-y-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase mb-1">
                      {t("chatFullName")}
                    </label>
                    <input
                      type="text"
                      required
                      placeholder={t("chatFullNamePlaceholder")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-xl focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase mb-1">
                      {t("chatPhone")}
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="0901234567"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full text-xs px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-xl focus:outline-none focus:border-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-neutral-400 dark:text-neutral-500 uppercase mb-1">
                      {t("chatYourRequest")}
                    </label>
                    <textarea
                      placeholder={t("chatRequestPlaceholder")}
                      value={requestDesc}
                      onChange={(e) => setRequestDesc(e.target.value)}
                      rows={2}
                      className="w-full text-xs px-3 py-2 border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 rounded-xl focus:outline-none focus:border-primary-500 resize-none"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={formSubmitted}
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
                    >
                      {formSubmitted ? t("chatSubmitting") : t("chatSubmit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowForm(false)}
                      className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-700 dark:hover:bg-neutral-600 text-neutral-700 dark:text-neutral-300 rounded-xl text-xs font-semibold transition-all"
                    >
                      {t("chatSkip")}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center space-x-2 bg-white dark:bg-neutral-900"
          >
            <input
              type="text"
              value={inputVal}
              maxLength={MAX_CHAT_MESSAGE_LENGTH}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={
                showForm ? t("chatCompleteForm") : t("chatInputPlaceholder")
              }
              disabled={loading || showForm}
              className="flex-1 text-sm px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-2xl bg-neutral-50 dark:bg-neutral-950/20 focus:outline-none focus:border-blue-500 text-neutral-800 dark:text-neutral-100 placeholder-neutral-400"
            />
            <button
              type="submit"
              aria-label={t("chatSendButton")}
              disabled={loading || showForm || !inputVal.trim()}
              className="w-10 h-10 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-all disabled:opacity-50 disabled:hover:bg-blue-600 shrink-0"
            >
              <PaperAirplaneIcon className="w-5 h-5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        type="button"
        aria-label={isOpen ? t("listingClose") : t("chatOnlineHelp")}
        onClick={() => setIsOpen(!isOpen)}
        className="w-11 h-11 sm:w-14 sm:h-14 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 group relative"
      >
        {isOpen ? (
          <XMarkIcon className="w-5 h-5 sm:w-7 sm:h-7" />
        ) : (
          <ChatBubbleLeftRightIcon className="w-5 h-5 sm:w-7 sm:h-7" />
        )}

        {/* Tooltip on hover (desktop only) */}
        {!isOpen && (
          <span className="hidden sm:block absolute right-16 bg-neutral-900 text-white text-xs px-2.5 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-all duration-200 whitespace-nowrap shadow-md pointer-events-none">
            {t("chatOnlineHelp")}
          </span>
        )}
      </button>
    </div>
  );
}
