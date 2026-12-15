"use client";

import { Toaster as SonnerToaster } from "sonner";

/** App-wide toast notifications (dark theme to match Forma). */
export function Toaster() {
  return <SonnerToaster theme="dark" position="bottom-center" richColors closeButton />;
}
