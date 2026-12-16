"use client";

import { useState } from "react";

import {
  History,
  MessageSquare,
  RefreshCw,
  LoaderCircle,
  Pencil,
  Trash2,
} from "lucide-react";

export interface SavedConversation {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

interface ConversationHistoryProps {
  conversations: SavedConversation[];
  activeId: string | null;
  loading: boolean;
  disabled: boolean;
  error: string;
  onSelect: (id: string) => void;
  onRefresh: () => void;
  onRename: (id: string, title: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

export function ConversationHistory({
  conversations,
  activeId,
  loading,
  disabled,
  error,
  onSelect,
  onRefresh,
  onRename,
  onDelete,
}: ConversationHistoryProps) {
  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [title, setTitle] = useState("");

  const busy = disabled || loading;

  function cancelEditing() {
    setEditingId(null);
    setDeletingId(null);
    setTitle("");
  }

  async function saveTitle(id: string) {
    const value = title.trim();

    if (busy || !value || value.length > 150) return;

    if (await onRename(id, value)) {
      cancelEditing();
    }
  }

  async function confirmDelete(id: string) {
    if (busy) return;

    if (await onDelete(id)) {
      cancelEditing();
    }
  }

  return (
    <aside
      aria-label="Saved conversations"
      className="rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History
            size={18}
            aria-hidden="true"
            className="text-primary"
          />

          <h2 className="text-sm font-semibold text-foreground">
            Chat history
          </h2>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading || disabled}
          aria-label="Refresh conversation history"
          title="Refresh conversation history"
          className="rounded-lg p-2 text-muted transition-colors hover:bg-surface-secondary disabled:opacity-50"
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>

      <p className="mt-1 text-xs text-muted">
        Your saved conversations
      </p>

      {error && (
        <p
          role="alert"
          className="mt-4 text-xs text-danger"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div
          role="status"
          className="flex items-center gap-2 py-6 text-xs text-muted"
        >
          <LoaderCircle
            size={16}
            aria-hidden="true"
            className="motion-safe:animate-spin"
          />
          Loading conversations...
        </div>
      ) : conversations.length === 0 ? (
        <div className="py-8 text-center">
          <MessageSquare
            size={25}
            aria-hidden="true"
            className="mx-auto text-muted"
          />

          <p className="mt-3 text-xs font-medium text-foreground">
            No saved conversations
          </p>

          <p className="mt-1 text-xs leading-5 text-muted">
            Enable conversation saving to access
            your chats later.
          </p>
        </div>
      ) : (
        <div className="mt-4 max-h-[480px] space-y-2 overflow-y-auto">
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`rounded-xl border p-2 transition-colors ${
                activeId === conversation.id
                  ? "border-primary bg-surface-secondary"
                  : "border-transparent hover:bg-surface-secondary"
              }`}
            >
              {editingId === conversation.id ? (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-foreground">
                    Conversation title
                    <input
                      type="text"
                      value={title}
                      maxLength={150}
                      disabled={busy}
                      onChange={(event) =>
                        setTitle(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void saveTitle(conversation.id);
                        }

                        if (event.key === "Escape" && !busy) {
                          cancelEditing();
                        }
                      }}
                      className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-xs text-foreground"
                    />
                  </label>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={cancelEditing}
                      className="rounded-lg px-2 py-2 text-xs text-muted disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      disabled={
                        busy ||
                        !title.trim() ||
                        title.trim().length > 150
                      }
                      onClick={() =>
                        void saveTitle(conversation.id)
                      }
                      className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : deletingId === conversation.id ? (
                <div className="space-y-2 p-1">
                  <p className="text-xs font-semibold text-foreground">
                    Delete conversation?
                  </p>

                  <p className="text-xs leading-5 text-muted">
                    This conversation and its messages
                    will be permanently deleted.
                  </p>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={cancelEditing}
                      className="rounded-lg px-2 py-2 text-xs text-muted disabled:opacity-50"
                    >
                      Cancel
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void confirmDelete(conversation.id)
                      }
                      className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-1">
                  <button
                    type="button"
                    disabled={busy}
                    aria-current={
                      activeId === conversation.id
                        ? "true"
                        : undefined
                    }
                    onClick={() => onSelect(conversation.id)}
                    className="flex min-w-0 flex-1 items-start gap-2 rounded-lg p-1 text-left disabled:opacity-50"
                  >
                    <MessageSquare
                      size={16}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-muted"
                    />

                    <div className="min-w-0 flex-1">
                      <p
                        title={conversation.title}
                        className="truncate text-xs font-medium text-foreground"
                      >
                        {conversation.title}
                      </p>

                      <p className="mt-1 text-xs text-muted">
                        {new Date(
                          conversation.updated_at
                        ).toLocaleDateString("en-GB", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Rename ${conversation.title}`}
                    title="Rename conversation"
                    onClick={() => {
                      setDeletingId(null);
                      setEditingId(conversation.id);
                      setTitle(conversation.title);
                    }}
                    className="shrink-0 rounded-lg p-2 text-muted hover:bg-surface-secondary hover:text-foreground disabled:opacity-50"
                  >
                    <Pencil size={14} aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete ${conversation.title}`}
                    title="Delete conversation"
                    onClick={() => {
                      setEditingId(null);
                      setDeletingId(conversation.id);
                    }}
                    className="shrink-0 rounded-lg p-2 text-muted hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
