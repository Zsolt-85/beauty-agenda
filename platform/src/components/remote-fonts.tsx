"use client";

import { useEffect } from "react";

/**
 * Fraunces (display) and DM Sans (UI) are loaded after hydration so an
 * unreachable font CDN cannot block page rendering or e2e navigation. Until
 * the stylesheet arrives, the token font stacks fall back to Georgia and the
 * system UI font, so layout and tests stay stable offline.
 */
const FONT_STYLESHEET =
  "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&display=swap";

export default function RemoteFonts() {
  useEffect(() => {
    if (document.querySelector('link[data-remote-fonts="true"]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_STYLESHEET;
    link.setAttribute("data-remote-fonts", "true");
    document.head.appendChild(link);
  }, []);
  return null;
}
