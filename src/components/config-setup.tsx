import { ThemeToggle } from "@/components/theme-toggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { RuntimeConfigKey } from "@/lib/env";

const explanations: Record<RuntimeConfigKey, string> = {
  DATABASE_URL:
    "Postgres connection string. Create a database, then set this to its URL.",
  AUTH_SECRET:
    "Secret used to sign session cookies. Use at least 32 characters.",
};

export function ConfigSetup({ missing }: { missing: RuntimeConfigKey[] }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="flex items-center justify-between px-4 py-4 sm:px-6">
        <p className="text-sm font-semibold tracking-tight">Collab Docs</p>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <Card className="w-full max-w-lg border-border/80 shadow-lg">
          <CardHeader>
            <CardTitle>Finish configuring this deployment</CardTitle>
            <CardDescription>
              The app is running, but required environment variables are
              missing. Add them in Vercel or in a local .env file, then restart
              or redeploy. Do not commit real secrets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3">
              {missing.map((key) => (
                <li
                  key={key}
                  className="rounded-lg border border-border bg-muted/40 px-4 py-3"
                >
                  <p className="font-mono text-sm font-medium">{key}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {explanations[key]}
                  </p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-muted-foreground">
              After DATABASE_URL is set, apply the schema with{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                npx prisma migrate deploy
              </code>
              . Local setup steps are in the README.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
