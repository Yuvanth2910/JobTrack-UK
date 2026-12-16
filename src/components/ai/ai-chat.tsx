"use client";

import {
  useRef,
  useState,
  useEffect,
  type FormEvent,
} from "react";

import {
  Sparkles,
  Bot,
  User,
  Send,
  Square,
  Plus,
  BriefcaseBusiness,
  Code2,
  GraduationCap,
  FileText,
  LoaderCircle,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

import { buildAIHistory } from "@/lib/ai/history";
import { AIMarkdown } from "./ai-markdown";
import { readAIStream } from "@/lib/ai/read-stream";
import { z } from "zod";

import {
  ConversationHistory,
  type SavedConversation,
} from "./conversation-history";

const savedConversationSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

const conversationListSchema = z.object({
  success: z.literal(true),
  conversations: z.array(savedConversationSchema).max(50),
});

const conversationDetailSchema = z.object({
  success: z.literal(true),
  conversation: savedConversationSchema,
  messages: z.array(z.object({
    id: z.string().uuid(),
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(24000),
  })).max(100),
});

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const MAX_PROMPT_LENGTH = 12000;

const suggestions = [
  {
    title: "Career guidance",
    description: "Plan your next career move",
    prompt:
      "How can I prepare for a graduate software engineering role in the UK?",
    icon: BriefcaseBusiness,
  },
  {
    title: "Technical interview",
    description: "Prepare for coding interviews",
    prompt:
      "What technical interview topics should a junior software engineer prepare for?",
    icon: Code2,
  },
  {
    title: "Learning roadmap",
    description: "Develop in-demand skills",
    prompt:
      "Create a learning roadmap for becoming a full-stack developer.",
    icon: GraduationCap,
  },
  {
    title: "CV guidance",
    description: "Improve your job applications",
    prompt:
      "What makes a strong graduate software engineering CV in the UK?",
    icon: FileText,
  },
];

const applicationSuggestions = [
  {
    title: "Application follow-ups",
    description:
      "Identify applications that may need a follow-up.",
    prompt:
      "Based on my application context, which applications should I consider following up on? Prioritise them and suggest practical next steps.",
    icon: BriefcaseBusiness,
  },
  {
    title: "Interview preparation",
    description:
      "Prepare for applications at the interview stage.",
    prompt:
      "Review my applications at the interview stage and help me prepare for the relevant roles. Do not assume interview dates or company-specific requirements.",
    icon: Code2,
  },
  {
    title: "Application insights",
    description:
      "Understand your application statistics.",
    prompt:
      "Analyse my application statistics, including my response rate, interview stages and offers. Explain the limitations and recommend practical improvements.",
    icon: GraduationCap,
  },
  {
    title: "Job search priorities",
    description:
      "Identify the most useful next actions.",
    prompt:
      "Based on my current application statuses and recent applications, create a prioritised job search action plan for the next seven days.",
    icon: FileText,
  },
];

async function fetchSavedConversations(
  signal: AbortSignal
): Promise<SavedConversation[]> {
  const response = await fetch(
    "/api/ai/conversations",
    {
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error("Unable to load conversation history.");
  }

  const result = conversationListSchema.parse(
    await response.json()
  );

  return result.conversations;
}

export function AIChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [consent, setConsent] = useState(false);

  const [
    includeApplicationContext,
    setIncludeApplicationContext,
  ] = useState(false);

  const [saveConversation, setSaveConversation] =
    useState(false);

  const [conversationId, setConversationId] =
    useState<string | null>(null);

  const [storageWarning, setStorageWarning] =
    useState("");

  const [storageStatus, setStorageStatus] =
    useState<"idle" | "saved" | "unsaved">("idle");

  const [storageBlocked, setStorageBlocked] =
    useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);

  const [conversations, setConversations] =
    useState<SavedConversation[]>([]);

  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [historyError, setHistoryError] =
    useState("");

  const [openingConversation, setOpeningConversation] =
    useState(false);

  const openingRef = useRef(false);

  const [mutatingConversation, setMutatingConversation] =
    useState(false);

  const mutationRef = useRef(false);

  const mutationRequestRef =
    useRef<AbortController | null>(null);

  const historyRequestRef =
    useRef<AbortController | null>(null);

  const detailRequestRef =
    useRef<AbortController | null>(null);

  const submitting = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const messageContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (messages.length === 0) return;

    const container = messageContainer.current;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, loading]);

  function refreshConversations() {
    historyRequestRef.current?.abort();

    const controller = new AbortController();
    historyRequestRef.current = controller;

    setHistoryLoading(true);
    setHistoryError("");

    void fetchSavedConversations(controller.signal)
      .then((conversations) => {
        if (!controller.signal.aborted) {
          setConversations(conversations);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHistoryError(
            "Unable to load conversation history. Please refresh."
          );
        }
      })
      .finally(() => {
        if (historyRequestRef.current === controller) {
          historyRequestRef.current = null;

          if (!controller.signal.aborted) {
            setHistoryLoading(false);
          }
        }
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    historyRequestRef.current = controller;

    void fetchSavedConversations(controller.signal)
      .then((conversations) => {
        if (!controller.signal.aborted) {
          setConversations(conversations);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setHistoryError(
            "Unable to load conversation history. Please refresh."
          );
        }
      })
      .finally(() => {
        if (historyRequestRef.current === controller) {
          historyRequestRef.current = null;

          if (!controller.signal.aborted) {
            setHistoryLoading(false);
          }
        }
      });

    return () => {
      historyRequestRef.current?.abort();
      detailRequestRef.current?.abort();
      mutationRequestRef.current?.abort();
    };
  }, []);

  async function openConversation(id: string) {
    if (submitting.current || openingRef.current || mutationRef.current) return;

    if (id === conversationId && !storageBlocked) return;

    openingRef.current = true;
    setOpeningConversation(true);
    setHistoryError("");

    const controller = new AbortController();
    detailRequestRef.current = controller;

    try {
      const response = await fetch(
        "/api/ai/conversations/" + encodeURIComponent(id),
        {
          cache: "no-store",
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error("Unable to open conversation.");
      }

      const result = conversationDetailSchema.parse(
        await response.json()
      );

      if (result.conversation.id !== id) {
        throw new Error("Invalid conversation.");
      }

      if (controller.signal.aborted) return;

      setMessages(result.messages);
      setConversationId(result.conversation.id);
      setSaveConversation(true);
      setStorageStatus("saved");
      setStorageBlocked(false);
      setStorageWarning("");
      setPrompt("");
      setError("");

      // Require fresh consent when reopening.
      setConsent(false);
      setIncludeApplicationContext(false);
    } catch {
      if (!controller.signal.aborted) {
        setHistoryError(
          "Unable to open this conversation. Please try again."
        );
      }
    } finally {
      if (detailRequestRef.current === controller) {
        detailRequestRef.current = null;
        openingRef.current = false;

        if (!controller.signal.aborted) {
          setOpeningConversation(false);
        }
      }
    }
  }

  async function manageConversation(
    id: string,
    action: "rename" | "delete",
    title?: string
  ): Promise<boolean> {
    if (
      submitting.current ||
      openingRef.current ||
      mutationRef.current ||
      historyRequestRef.current
    ) {
      return false;
    }

    mutationRef.current = true;
    setMutatingConversation(true);
    setHistoryError("");

    const controller = new AbortController();
    mutationRequestRef.current = controller;

    try {
      const response = await fetch(
        "/api/ai/conversations/" + encodeURIComponent(id),
        {
          method: action === "rename" ? "PATCH" : "DELETE",
          cache: "no-store",
          signal: controller.signal,
          ...(action === "rename"
            ? {
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ title }),
              }
            : {}),
        }
      );

      if (!response.ok) {
        throw new Error("Conversation operation failed.");
      }

      const body: unknown = await response.json();

      if (controller.signal.aborted) return false;

      if (action === "rename") {
        const result = z.object({
          success: z.literal(true),
          conversation: savedConversationSchema,
        }).parse(body);

        if (result.conversation.id !== id) {
          throw new Error("Invalid conversation response.");
        }

        setConversations((previous) =>
          previous.map((conversation) =>
            conversation.id === id
              ? result.conversation
              : conversation
          )
        );
      } else {
        const result = z.object({
          success: z.literal(true),
          conversationId: z.string().uuid(),
        }).parse(body);

        if (result.conversationId !== id) {
          throw new Error("Invalid deletion response.");
        }

        setConversations((previous) =>
          previous.filter(
            (conversation) => conversation.id !== id
          )
        );

        if (conversationId === id) {
          setMessages([]);
          setPrompt("");
          setError("");
          setConversationId(null);
          setSaveConversation(false);
          setStorageWarning("");
          setStorageStatus("idle");
          setStorageBlocked(false);
          setConsent(false);
          setIncludeApplicationContext(false);
        }
      }

      return true;
    } catch {
      if (!controller.signal.aborted) {
        setHistoryError(
          action === "rename"
            ? "Unable to confirm rename. Refresh history and try again."
            : "Unable to confirm deletion. Refresh history and try again."
        );
      }

      return false;
    } finally {
      if (mutationRequestRef.current === controller) {
        mutationRequestRef.current = null;
        mutationRef.current = false;

        if (!controller.signal.aborted) {
          setMutatingConversation(false);
        }
      }
    }
  }

  function stopGeneration() {
    abortRef.current?.abort();
  }

  function selectPrompt(value: string) {
    setPrompt(value);
    setError("");
    inputRef.current?.focus();
  }

  function newConversation() {
    if (submitting.current || openingRef.current || mutationRef.current) return;

    setMessages([]);
    setPrompt("");
    setError("");
    setConversationId(null);
    setSaveConversation(false);
    setStorageWarning("");
    setStorageStatus("idle");
    setStorageBlocked(false);
    setIncludeApplicationContext(false);

    inputRef.current?.focus();
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const text = prompt.trim();

    if (
      submitting.current ||
      openingRef.current ||
      mutationRef.current ||
      !text ||
      !consent ||
      storageBlocked ||
      text.length > MAX_PROMPT_LENGTH
    ) {
      return;
    }

    const history = saveConversation
      ? []
      : buildAIHistory(messages);

    let savedId: string | null = null;
    let saveWarning = "";

    const controller = new AbortController();

    abortRef.current = controller;
    submitting.current = true;

    setLoading(true);
    setError("");
    setStorageWarning("");
    setStorageStatus("idle");

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
    };

    const assistantId = crypto.randomUUID();

    let partialText = "";

    setMessages((previous) => [
      ...previous,
      userMessage,
    ]);

    setPrompt("");

    try {
      const response = await fetch("/api/ai/stream", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
        body: JSON.stringify({
          prompt: text,
          history,
          feature: "career-assistant",
          consent: true,
          includeApplicationContext,
          saveConversation,
          ...(saveConversation
            ? { conversationId }
            : {}),
        }),
      });

      const finalText = await readAIStream(response, {
        onRemaining: setRemaining,

        onSaved: (id) => {
          savedId = id;
        },

        onStorageWarning: (message) => {
          saveWarning = message;
        },

        onDelta: (content) => {
          partialText = content;

          setMessages((previous) => {
            const exists = previous.some(
              (message) => message.id === assistantId
            );

            if (!exists) {
              return [
                ...previous,
                {
                  id: assistantId,
                  role: "assistant",
                  content,
                },
              ];
            }

            return previous.map((message) =>
              message.id === assistantId
                ? { ...message, content }
                : message
            );
          });
        },
      });

      setMessages((previous) =>
        previous.map((message) =>
          message.id === assistantId
            ? { ...message, content: finalText }
            : message
        )
      );

      if (saveConversation) {
        if (savedId && !saveWarning) {
          setConversationId(savedId);
          setStorageStatus("saved");
          void refreshConversations();
        } else {
          setStorageStatus("unsaved");
          setStorageBlocked(true);

          setStorageWarning(
            (saveWarning ||
              "Conversation storage could not be confirmed.") +
              " Start a new conversation to continue."
          );
        }
      }
    } catch (error) {
      if (saveConversation) {
        setStorageStatus("unsaved");
        setStorageBlocked(true);

        setStorageWarning(
          "Storage could not be confirmed. " +
          "Start a new conversation to continue."
        );
      }

      if (controller.signal.aborted && partialText.trim()) {
        setMessages((previous) =>
          previous.map((message) =>
            message.id === assistantId
              ? {
                  ...message,
                  content:
                    partialText.trim() +
                    "\n\n*Generation stopped.*",
                }
              : message
          )
        );
      } else {
        setMessages((previous) =>
          previous.filter(
            (message) =>
              message.id !== userMessage.id &&
              message.id !== assistantId
          )
        );

        setPrompt(text);

        if (!controller.signal.aborted) {
          setError(
            error instanceof Error
              ? error.message
              : "Unable to generate a response."
          );
        }
      }
    } finally {
      abortRef.current = null;
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-medium text-primary">
            <Sparkles size={17} aria-hidden="true" />
            AI-powered career workspace
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            JobTrack AI
          </h1>

          <p className="mt-2 text-sm text-muted">
            Your intelligent assistant for career growth,
            interview preparation and job searching.
          </p>
        </div>

        <button
          type="button"
          onClick={newConversation}
          disabled={loading || openingConversation || mutatingConversation}
          className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary disabled:opacity-50"
        >
          <Plus size={18} aria-hidden="true" />
          New conversation
        </button>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
        <ConversationHistory
          conversations={conversations}
          activeId={conversationId}
          loading={historyLoading}
          disabled={loading || openingConversation || mutatingConversation}
          error={historyError}
          onSelect={(id) => void openConversation(id)}
          onRefresh={() => void refreshConversations()}
          onRename={(id, title) =>
            manageConversation(id, "rename", title)
          }
          onDelete={(id) =>
            manageConversation(id, "delete")
          }
        />

      <section
        aria-label="AI conversation"
        className="flex min-h-[580px] flex-col overflow-hidden rounded-2xl border border-border bg-surface"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Bot size={23} aria-hidden="true" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Career Assistant
              </h2>

              <p className="mt-1 text-xs text-muted">
                Powered by Google Gemini
              </p>

              {includeApplicationContext && consent && (
                <p
                  role="status"
                  className="mt-1 flex items-center gap-1 text-xs font-medium text-primary"
                >
                  <ShieldCheck size={13} aria-hidden="true" />
                  Application context enabled
                </p>
              )}
            </div>
          </div>

          <div
            aria-live="polite"
            className="rounded-full bg-surface-secondary px-3 py-2 text-xs font-medium text-muted"
          >
            {remaining === null
              ? "Daily limit: 20 requests"
              : `${remaining} requests remaining at last check`}
          </div>
        </header>

        <div
          ref={messageContainer}
          className="min-h-[360px] flex-1 overflow-y-auto px-4 py-6 sm:px-6"
        >
          {messages.length === 0 ? (
            <div className="mx-auto max-w-2xl py-5">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-secondary text-primary">
                <Sparkles size={32} aria-hidden="true" />
              </div>

              <h2 className="mt-5 text-center text-xl font-bold text-foreground sm:text-2xl">
                How can I help you today?
              </h2>

              <p className="mx-auto mt-2 max-w-md text-center text-sm leading-6 text-muted">
                {consent && includeApplicationContext
                  ? "Explore your application progress, identify follow-ups and plan your next career steps."
                  : "Explore career opportunities, develop your skills and prepare for your next interview."}
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {(consent && includeApplicationContext
                  ? applicationSuggestions
                  : suggestions
                ).map((suggestion) => {
                  const Icon = suggestion.icon;

                  return (
                    <button
                      key={suggestion.title}
                      type="button"
                      onClick={() =>
                        selectPrompt(suggestion.prompt)
                      }
                      disabled={loading || openingConversation || mutatingConversation}
                      className="flex items-start gap-3 rounded-xl border border-border p-4 text-left transition-colors hover:border-primary hover:bg-surface-secondary"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-primary">
                        <Icon size={20} aria-hidden="true" />
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {suggestion.title}
                        </p>

                        <p className="mt-1 text-xs leading-5 text-muted">
                          {suggestion.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              role="log"
              aria-label="Conversation messages"
              aria-live="polite"
              className="space-y-6"
            >
              {messages.map((message) => {
                const isUser = message.role === "user";

                return (
                  <div
                    key={message.id}
                    className={`flex items-start gap-3 ${
                      isUser ? "flex-row-reverse" : ""
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isUser
                          ? "bg-surface-secondary text-foreground"
                          : "bg-primary text-primary-foreground"
                      }`}
                    >
                      {isUser ? (
                        <User size={18} aria-hidden="true" />
                      ) : (
                        <Bot size={18} aria-hidden="true" />
                      )}
                    </div>

                    <div className={`min-w-0 ${isUser ? "max-w-[85%]" : "w-full max-w-[90%]"}`}>
                      <p
                        className={`mb-2 text-xs font-semibold text-muted ${
                          isUser ? "text-right" : ""
                        }`}
                      >
                        {isUser ? "You" : "JobTrack AI"}
                      </p>

                      <div
                        className={`min-w-0 wrap-break-word rounded-2xl px-4 py-3 text-sm leading-7 ${
                          isUser
                            ? "whitespace-pre-wrap bg-primary text-primary-foreground"
                            : "bg-surface-secondary text-foreground"
                        }`}
                      >
                        {isUser ? (
                          message.content
                        ) : (
                          <AIMarkdown content={message.content} />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {openingConversation && (
            <div
              role="status"
              className="mt-5 flex items-center gap-3 text-sm text-muted"
            >
              <LoaderCircle
                size={19}
                aria-hidden="true"
                className="motion-safe:animate-spin text-primary"
              />
              Opening conversation...
            </div>
          )}

          {loading && (
            <div
              role="status"
              className="mt-5 flex items-center gap-3 text-sm text-muted"
            >
              <LoaderCircle
                size={19}
                aria-hidden="true"
                className="motion-safe:animate-spin text-primary"
              />
              JobTrack AI is thinking...
            </div>
          )}


        </div>

        <div className="border-t border-border p-4 sm:p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
                className="shrink-0"
              />
              {error}
            </div>
          )}

          {storageWarning && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-border bg-surface-secondary p-3 text-sm text-foreground"
            >
              <AlertCircle
                size={18}
                aria-hidden="true"
                className="shrink-0"
              />
              {storageWarning}
            </div>
          )}

          {storageStatus === "saved" && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 text-xs font-medium text-muted"
            >
              <ShieldCheck size={16} aria-hidden="true" />
              Conversation saved
            </div>
          )}

          <form
            onSubmit={sendMessage}
            aria-busy={loading || openingConversation || mutatingConversation}
          >
            <div className="mb-4 rounded-xl bg-surface-secondary p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <ShieldCheck size={16} aria-hidden="true" />
                AI processing consent
              </div>

              <label className="mt-2 flex items-start gap-2 text-xs leading-5 text-muted">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={loading || openingConversation || mutatingConversation}
                  onChange={(event) => {
                    const checked = event.target.checked;

                    setConsent(checked);

                    if (!checked) {
                      setIncludeApplicationContext(false);
                    }
                  }}
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                />

                <span>
                  I agree to send my prompt and recent conversation
                  history to Google Gemini for AI processing.
                  I will not include personal, confidential
                  or sensitive information.
                  Google processes submitted information
                  under its own applicable terms.
                  Avoid sensitive or confidential data.
                  AI-generated content may be inaccurate.
                </span>
              </label>

              <label className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-xs leading-5 text-muted">
                <input
                  type="checkbox"
                  checked={includeApplicationContext}
                  disabled={
                    !consent ||
                    loading ||
                    openingConversation ||
                    mutatingConversation ||
                    storageBlocked
                  }
                  onChange={(event) =>
                    setIncludeApplicationContext(
                      event.target.checked
                    )
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-primary disabled:opacity-50"
                />

                <span>
                  <span className="font-semibold text-foreground">
                    Include my job applications
                  </span>

                  <span className="mt-1 block">
                    Send application statistics and up to 30
                    recent applications to Google Gemini for
                    personalised career guidance.
                  </span>

                  <span className="mt-1 block">
                    Shared fields include company names, job
                    titles, locations, employment types,
                    application dates and statuses.
                  </span>

                  <span className="mt-1 block">
                    Notes, salary, job URLs and account identifiers
                    are excluded from automatic context retrieval.
                    Ensure shared application fields do not contain
                    confidential or sensitive information.
                  </span>
                </span>
              </label>

              <div className="mt-3 flex items-start gap-2 rounded-lg border border-border p-3 text-xs leading-5 text-muted">
                <AlertCircle
                  size={15}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0"
                />

                <p>
                  Disabling application context stops new
                  application data retrieval. Previous messages
                  may still contain application information and
                  be sent as conversation history. Start a new
                  conversation to avoid resending those messages.
                  Previously shared information is not erased.
                </p>
              </div>

              <label className="mt-3 flex items-start gap-2 border-t border-border pt-3 text-xs leading-5 text-muted">
                <input
                  type="checkbox"
                  checked={saveConversation}
                  disabled={
                    loading ||
                    openingConversation ||
                    mutatingConversation ||
                    messages.length > 0 ||
                    conversationId !== null ||
                    storageBlocked
                  }
                  onChange={(event) =>
                    setSaveConversation(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-primary"
                />

                <span>
                  <span className="font-semibold text-foreground">
                    Save this conversation
                  </span>
                  <span className="mt-1 block">
                    Store completed messages in your JobTrack
                    account for future access. Saved AI responses
                    may contain application information. Choose this
                    before sending your first message.
                    Start a new conversation to change
                    this preference.
                  </span>
                </span>
              </label>
            </div>

            <label
              htmlFor="ai-prompt"
              className="sr-only"
            >
              Your message
            </label>

            <textarea
              ref={inputRef}
              id="ai-prompt"
              value={prompt}
              onChange={(event) =>
                setPrompt(event.target.value)
              }
              disabled={loading || openingConversation || mutatingConversation}
              maxLength={MAX_PROMPT_LENGTH}
              rows={3}
              placeholder="Ask anything about your career..."
              className="w-full resize-y rounded-xl border border-border bg-background p-4 text-sm leading-6 text-foreground placeholder:text-muted disabled:opacity-60"
            />

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-muted">
                {prompt.length.toLocaleString("en-GB")} / 12,000
              </span>

              {loading ? (
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-5 text-sm font-semibold text-foreground transition-colors hover:bg-surface-secondary"
                >
                  <Square size={16} aria-hidden="true" />
                  Stop generating
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={
                    !consent ||
                    !prompt.trim() ||
                    openingConversation ||
                    mutatingConversation ||
                    storageBlocked
                  }
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
                >
                  <Send size={17} aria-hidden="true" />
                  Send message
                </button>
              )}
            </div>
          </form>

          <p className="mt-4 text-center text-xs leading-5 text-muted">
            AI responses may contain inaccuracies.
            Verify important information independently.
            Recent messages provide conversation context.
            {saveConversation
              ? " Completed exchanges may be stored in your account."
              : " This conversation is not saved to your account."}
          </p>
        </div>
      </section>
      </div>
    </div>
  );
}
