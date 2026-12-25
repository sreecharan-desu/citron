import { ThemeToggle } from "@/components/theme-toggle";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <div>
          <p className="text-sm font-semibold tracking-tight">Collab Docs</p>
          <p className="text-xs text-muted-foreground">
            Shared documents with clear access roles
          </p>
        </div>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        {children}
      </main>
    </div>
  );
}
