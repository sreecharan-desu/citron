export default function DocumentLoading() {
  return (
    <div className="min-h-screen bg-canvas">
      <div className="border-b border-border/60 bg-background/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="space-y-2">
            <div className="h-4 w-40 animate-pulse rounded bg-muted" />
            <div className="h-3 w-28 animate-pulse rounded bg-muted" />
          </div>
          <div className="h-8 w-24 animate-pulse rounded-lg bg-muted" />
        </div>
      </div>
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-8">
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-10 animate-pulse rounded-xl bg-muted/80" />
        <div className="min-h-[60vh] animate-pulse rounded-xl border border-border/70 bg-paper" />
        <p className="text-sm text-muted-foreground">Opening document…</p>
      </main>
    </div>
  );
}
