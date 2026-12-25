import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { ConfigSetup } from "@/components/config-setup";
import { getMissingRuntimeConfig } from "@/lib/env";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Collab Docs",
    template: "%s · Collab Docs",
  },
  description:
    "Write, share, and keep shared documents in sync with owner, editor, and viewer access.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const missing = getMissingRuntimeConfig();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {missing.length ? <ConfigSetup missing={missing} /> : children}
        </ThemeProvider>
      </body>
    </html>
  );
}
