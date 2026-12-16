import type { Metadata } from "next";
import { Inter } from "next/font/google";

import { Toaster } from "@/components/feedback/toaster";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FORMA — workouts, programs, progress & reminders",
    template: "%s · Forma",
  },
  description:
    "FORMA is your personal gym planner: weekly workout calendar, custom training programs, session tracking, progress charts and reminders.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
