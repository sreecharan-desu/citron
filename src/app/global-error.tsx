"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="bg-white text-slate-900">
        <div className="flex min-h-screen flex-col items-center justify-center px-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 p-6 text-center">
            <p className="text-sm font-semibold">Collab Docs</p>
            <h1 className="mt-3 text-xl font-semibold">The app failed to load</h1>
            <p className="mt-2 text-sm text-slate-600">
              Reload the page. If this continues, check that DATABASE_URL and
              AUTH_SECRET are set for this deployment.
            </p>
            <button
              type="button"
              onClick={reset}
              className="mt-6 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
