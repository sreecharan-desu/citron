export default function Loading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="border-b border-border/60 bg-background/80">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="space-y-2">
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-9 w-20 animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-muted" />
        <div className="space-y-3">
          <div className="h-20 animate-pulse rounded-xl bg-muted/80" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/80" />
          <div className="h-20 animate-pulse rounded-xl bg-muted/80" />
        </div>
        <p className="text-sm text-muted-foreground">Loading your documents…</p>
      </main>
    </div>
  );
}
