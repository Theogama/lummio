import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";

import { PostHogProvider } from "@/features/analytics/posthog-provider";
import { ThemeProvider } from "@/features/theme/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lummio AI",
  description:
    "Send one prompt to three models at once, watch them answer side by side, and vote for the best.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased font-sans"
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col font-sans">
        <ThemeProvider>
          <ClerkProvider>
            <PostHogProvider>{children}</PostHogProvider>
          </ClerkProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
