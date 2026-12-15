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
    default: "Forma — fitness, workouts & nutrition",
    template: "%s · Forma",
  },
  description:
    "Forma is your personal fitness hub: body profile, weekly workout scheduling, exercise library, meal planning and progress tracking.",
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
