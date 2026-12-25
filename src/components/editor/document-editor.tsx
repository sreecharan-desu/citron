"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Heading from "@tiptap/extension-heading";
import type { JSONContent } from "@tiptap/core";
import { EditorToolbar } from "@/components/editor/editor-toolbar";
import { cn } from "@/lib/utils";
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type SaveStatus = "idle" | "saving" | "saved" | "error" | "conflict";

type Snapshot = {
  title: string;
  content: JSONContent;
  updatedAt: string;
};

type Props = {
  documentId: string;
  initialContent: JSONContent;
  initialTitle: string;
  initialUpdatedAt: string;
  readOnly?: boolean;
  onTitleChange?: (title: string) => void;
};

const POLL_MS = 2500;

export function DocumentEditor({
  documentId,
  initialContent,
  initialTitle,
  initialUpdatedAt,
  readOnly = false,
  onTitleChange,
}: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [remoteSnapshot, setRemoteSnapshot] = useState<Snapshot | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef<string>(JSON.stringify(initialContent));
  const titleRef = useRef(initialTitle);
  const updatedAtRef = useRef(initialUpdatedAt);
  const pendingPayload = useRef<{ content: JSONContent; title: string } | null>(
    null,
  );
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);

  const applyRemote = useCallback((snapshot: Snapshot) => {
    updatedAtRef.current = snapshot.updatedAt;
    titleRef.current = snapshot.title;
    setTitle(snapshot.title);
    lastSaved.current = JSON.stringify(snapshot.content);
    dirtyRef.current = false;
    pendingPayload.current = null;
    setRemoteSnapshot(null);
    setSaveStatus("saved");
  }, []);

  const persist = useCallback(
    async (flush = false) => {
      if (readOnly || !pendingPayload.current || savingRef.current) return;
      const payload = pendingPayload.current;
      pendingPayload.current = null;
      savingRef.current = true;
      setSaveStatus("saving");

      try {
        const requestBody = JSON.stringify({
          content: payload.content,
          title: payload.title,
          expectedUpdatedAt: updatedAtRef.current,
        });
        const res = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: requestBody,
          // keepalive lets a flush on page close finish; browsers cap it at 64 KB.
          keepalive: flush && requestBody.length < 60_000,
        });

        if (res.status === 409) {
          const body = (await res.json()) as { document?: Snapshot };
          // Keep anything typed while this request was in flight.
          pendingPayload.current = pendingPayload.current ?? payload;
          dirtyRef.current = true;
          if (body.document) setRemoteSnapshot(body.document);
          setSaveStatus("conflict");
          return;
        }

        if (!res.ok) {
          throw new Error(await res.text());
        }

        const body = (await res.json()) as {
          document?: { title: string; updatedAt: string };
        };
        lastSaved.current = JSON.stringify(payload.content);
        if (body.document?.updatedAt) {
          updatedAtRef.current = body.document.updatedAt;
        }
        dirtyRef.current = Boolean(pendingPayload.current);
        setSaveStatus(pendingPayload.current ? "idle" : "saved");
        if (pendingPayload.current) {
          saveTimer.current = setTimeout(() => {
            void persist();
          }, 1000);
        }
      } catch {
        // Keep anything typed while this request was in flight.
        pendingPayload.current = pendingPayload.current ?? payload;
        dirtyRef.current = true;
        setSaveStatus("error");
      } finally {
        savingRef.current = false;
      }
    },
    [documentId, readOnly],
  );

  const scheduleSave = useCallback(
    (content: JSONContent, nextTitle: string) => {
      if (readOnly) return;
      pendingPayload.current = { content, title: nextTitle };
      dirtyRef.current = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        void persist();
      }, 1000);
    },
    [persist, readOnly],
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable: !readOnly,
    extensions: [
      StarterKit.configure({
        heading: false,
        underline: false,
      }),
      Heading.configure({ levels: [1, 2, 3] }),
      Underline,
      Placeholder.configure({
        placeholder: readOnly
          ? "This document is empty."
          : "Start writing. Changes save automatically.",
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: cn(
          "max-w-none min-h-[60vh] focus:outline-none text-[15px] leading-relaxed",
          readOnly && "",
        ),
      },
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      if (JSON.stringify(json) === lastSaved.current) return;
      setSaveStatus("idle");
      scheduleSave(json, titleRef.current);
    },
  });

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      void persist(true);
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || savingRef.current) event.preventDefault();
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("beforeunload", warn);
      // Navigating inside the app unmounts the editor: save what is pending.
      flush();
    };
  }, [persist]);

  useEffect(() => {
    let cancelled = false;

    const pull = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/documents/${documentId}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const body = (await res.json()) as { document?: Snapshot };
        const snapshot = body.document;
        if (!snapshot || snapshot.updatedAt === updatedAtRef.current) return;

        const localBusy =
          dirtyRef.current ||
          savingRef.current ||
          Boolean(pendingPayload.current);
        if (!readOnly && localBusy) {
          setRemoteSnapshot(snapshot);
          setSaveStatus("conflict");
          return;
        }

        if (editor) {
          editor.commands.setContent(snapshot.content, { emitUpdate: false });
        }
        applyRemote(snapshot);
      } catch {
        // Keep the current editor state if a poll fails.
      }
    };

    const timer = window.setInterval(() => {
      void pull();
    }, POLL_MS);

    const onVisible = () => {
      if (document.visibilityState === "visible") void pull();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [applyRemote, documentId, editor, readOnly]);

  const handleTitleBlur = () => {
    const trimmed = title.trim() || "Untitled document";
    setTitle(trimmed);
    titleRef.current = trimmed;
    onTitleChange?.(trimmed);
    if (readOnly || !editor) return;
    scheduleSave(editor.getJSON(), trimmed);
  };

  const reloadRemote = () => {
    if (!remoteSnapshot) return;
    if (editor) {
      editor.commands.setContent(remoteSnapshot.content, { emitUpdate: false });
    }
    applyRemote(remoteSnapshot);
  };

  if (!editor) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded-xl bg-muted/80" />
        <div className="min-h-[60vh] animate-pulse rounded-xl border border-border/70 bg-paper" />
        <p className="text-sm text-muted-foreground">Preparing the editor…</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            const next = e.target.value.trim();
            if (next && !readOnly && editor) {
              titleRef.current = next;
              scheduleSave(editor.getJSON(), next);
            }
          }}
          onBlur={handleTitleBlur}
          readOnly={readOnly}
          aria-label="Document title"
          className={cn(
            "w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground",
            readOnly && "cursor-default",
          )}
          placeholder="Untitled document"
        />
        <SaveIndicator
          status={saveStatus}
          onRetry={() => void persist()}
          onReload={reloadRemote}
          readOnly={readOnly}
        />
      </div>

      {saveStatus === "conflict" ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          This document changed in another session. Reload the latest version
          before you save again.
        </div>
      ) : null}

      <EditorToolbar editor={editor} disabled={readOnly} />

      <div
        className={cn(
          "rounded-xl border border-border/70 bg-paper px-6 py-8 shadow-paper transition-shadow sm:px-10 sm:py-10",
          readOnly && "opacity-95",
        )}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function SaveIndicator({
  status,
  onRetry,
  onReload,
  readOnly,
}: {
  status: SaveStatus;
  onRetry: () => void;
  onReload: () => void;
  readOnly?: boolean;
}) {
  if (readOnly) {
    return (
      <span className="whitespace-nowrap text-xs text-muted-foreground">
        View only
      </span>
    );
  }

  switch (status) {
    case "saving":
      return (
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Saving…
        </span>
      );
    case "error":
      return (
        <div className="flex items-center gap-2 text-xs text-destructive">
          Could not save
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2"
            onClick={onRetry}
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </Button>
        </div>
      );
    case "conflict":
      return (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 px-2"
          onClick={onReload}
        >
          Reload latest
        </Button>
      );
    case "saved":
      return <span className="text-xs text-muted-foreground">Saved</span>;
    case "idle":
      return (
        <span className="text-xs text-muted-foreground">Unsaved changes</span>
      );
    default: {
      const exhaustive: never = status;
      return exhaustive;
    }
  }
}
