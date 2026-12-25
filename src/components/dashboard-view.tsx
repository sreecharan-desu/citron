"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import {
  createDocumentAction,
  deleteDocumentAction,
  uploadDocumentAction,
} from "@/app/actions/documents";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/theme-toggle";
import { formatRelativeTime } from "@/lib/utils";
import { FilePlus2, FileUp, LogOut, Plus, Trash2 } from "lucide-react";

function isNextRedirect(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
  );
}

type DocRow = {
  id: string;
  title: string;
  updatedAt: Date | string;
  owner: { name: string; email: string };
  accessRole?: "owner" | "editor" | "viewer";
};

type Props = {
  user: { name: string; email: string };
  owned: DocRow[];
  shared: DocRow[];
};

export function DashboardView({ user, owned, shared }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const createDoc = () => {
    setActionError(null);
    startTransition(async () => {
      try {
        await createDocumentAction();
      } catch (error) {
        if (isNextRedirect(error)) throw error;
        setActionError("The document could not be created. Try again.");
      }
    });
  };

  const onUpload = (file: File | null) => {
    if (!file) return;
    setUploadError(null);
    const formData = new FormData();
    formData.set("file", file);
    startTransition(async () => {
      try {
        const result = await uploadDocumentAction(formData);
        if (result?.error) {
          setUploadError(result.error);
        }
      } catch (error) {
        if (isNextRedirect(error)) throw error;
        setUploadError("The file could not be imported. Try again.");
      }
    });
  };

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight">Collab Docs</p>
            <p className="truncate text-xs text-muted-foreground">
              Signed in as {user.name}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                className="gap-2 px-2 sm:px-3"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
                <span className="sr-only sm:hidden">Sign out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Your workspace
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a document, import Markdown or plain text, and share it
              with people who already have an account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.markdown,text/plain,text/markdown"
              className="hidden"
              onChange={(e) => {
                onUpload(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              className="gap-2"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp className="h-4 w-4" />
              Upload .txt or .md
            </Button>
            <Button
              type="button"
              disabled={pending}
              className="gap-2"
              onClick={createDoc}
            >
              <Plus className="h-4 w-4" />
              {pending ? "Working…" : "New document"}
            </Button>
          </div>
        </div>

        {uploadError || actionError ? (
          <div
            className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
            role="alert"
          >
            {uploadError ?? actionError}
          </div>
        ) : null}

        <section className="space-y-4">
          <SectionHeader title="My documents" count={owned.length} />
          <DocumentList
            docs={owned}
            emptyTitle="No documents yet"
            emptyMessage="Create a blank document or upload a .txt or .md file to start writing."
            showOwnerBadge
            onDelete={(id) => {
              setActionError(null);
              startTransition(async () => {
                try {
                  await deleteDocumentAction(id);
                } catch (error) {
                  if (isNextRedirect(error)) throw error;
                  setActionError(
                    "The document could not be deleted. Try again.",
                  );
                }
              });
            }}
            pending={pending}
          />
        </section>

        <section className="mt-10 space-y-4">
          <SectionHeader title="Shared with me" count={shared.length} />
          <DocumentList
            docs={shared}
            emptyTitle="Nothing shared yet"
            emptyMessage="When someone shares a document with this account, it appears here."
            pending={pending}
          />
        </section>
      </main>
    </div>
  );
}

function SectionHeader({ title, count }: { title: string; count: number }) {
  return (
    <div className="flex items-center gap-2">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h2>
      <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
        {count}
      </span>
    </div>
  );
}

function DocumentList({
  docs,
  emptyTitle,
  emptyMessage,
  showOwnerBadge,
  onDelete,
  pending,
}: {
  docs: DocRow[];
  emptyTitle: string;
  emptyMessage: string;
  showOwnerBadge?: boolean;
  onDelete?: (id: string) => void;
  pending?: boolean;
}) {
  if (!docs.length) {
    return (
      <Card className="border-dashed bg-background/50">
        <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
          <FilePlus2 className="h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm font-medium">{emptyTitle}</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="grid gap-3">
      {docs.map((doc) => (
        <li key={doc.id}>
          <Card className="group transition-all hover:-translate-y-0.5 hover:shadow-md">
            <CardContent className="flex items-center gap-3 p-4">
              <Link href={`/documents/${doc.id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-medium">{doc.title}</p>
                  {showOwnerBadge ? <Badge>Owner</Badge> : null}
                  {!showOwnerBadge && doc.accessRole ? (
                    <Badge variant="secondary">
                      {doc.accessRole === "editor" ? "Editor" : "Viewer"}
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {showOwnerBadge
                    ? "Updated"
                    : `Shared by ${doc.owner.name} · Updated`}{" "}
                  {formatRelativeTime(new Date(doc.updatedAt))}
                </p>
              </Link>
              {onDelete ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100"
                  disabled={pending}
                  aria-label={`Delete ${doc.title}`}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete “${doc.title}”? This cannot be undone.`,
                      )
                    ) {
                      onDelete(doc.id);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              ) : null}
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
