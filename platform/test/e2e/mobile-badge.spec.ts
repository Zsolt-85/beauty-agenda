import { expect, test, type Page } from "./fixtures";

/**
 * Netlify's free-plan badge is injected as a fixed bottom-right iframe
 * (`#nl-badge-frame`, 197x64 at a 375px viewport) with the maximum z-index.
 * It must never sit on top of a link, button or text. The local harness has no
 * Netlify injection, so each case adds a stand-in with the real geometry.
 */
const PROFILE_ID = "a0000000-0000-4000-8000-000000000001";

async function addBadge(page: Page) {
  await page.evaluate(() => {
    document.querySelector("#nl-badge-frame")?.remove();
    const badge = document.createElement("div");
    badge.id = "nl-badge-frame";
    Object.assign(badge.style, {
      position: "fixed",
      right: "0px",
      bottom: "0px",
      width: "197px",
      height: "64px",
      zIndex: "2147483645",
      background: "rgba(0,0,0,0.75)",
    });
    document.body.appendChild(badge);
  });
}

async function overlaps(page: Page) {
  return page.evaluate(() => {
    const badge = document.querySelector<HTMLElement>("#nl-badge-frame")!;
    const r = badge.getBoundingClientRect();

    // Elements inside a scroll container are clipped to it. Only the clipped,
    // actually visible part can collide with the badge.
    const visibleRect = (el: HTMLElement) => {
      const q = el.getBoundingClientRect();
      let x = q.x;
      let y = q.y;
      let right = q.right;
      let bottom = q.bottom;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (!/auto|scroll|hidden|clip/.test(style.overflowY + style.overflowX)) continue;
        const c = p.getBoundingClientRect();
        x = Math.max(x, c.x);
        y = Math.max(y, c.y);
        right = Math.min(right, c.right);
        bottom = Math.min(bottom, c.bottom);
      }
      return { x, y, width: right - x, height: bottom - y };
    };

    const hits: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      "a, button, input, select, textarea, summary, [role=button], h1, h2, h3, p, li",
    )) {
      const q = visibleRect(el);
      if (q.width <= 0 || q.height <= 0) continue;
      const hit =
        q.x + q.width > r.x &&
        r.x + r.width > q.x &&
        q.y + q.height > r.y &&
        r.y + r.height > q.y;
      if (hit) {
        const label = (el.innerText || el.getAttribute("aria-label") || el.tagName)
          .trim()
          .slice(0, 60);
        hits.push(`${el.tagName}: ${label}`);
      }
    }
    return { hits: [...new Set(hits)], scrollY: Math.round(scrollY) };
  });
}

for (const [name, path] of [
  ["catalog", "/"],
  ["profile", `/p/restore-by-maya`],
  ["booking", `/book/${PROFILE_ID}`],
  ["register", "/register"],
  ["admin", "/admin"],
] as const) {
  test(`mobile badge never covers content on ${name}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await addBadge(page);

    for (const fraction of [0, 0.5, 1]) {
      await page.evaluate((f) => {
        const scroller = document.documentElement.scrollHeight > innerHeight
          ? document.documentElement
          : document.body;
        const max = scroller.scrollHeight - scroller.clientHeight;
        scroller.scrollTop = max * f;
      }, fraction);
      await page.waitForTimeout(120);
      const result = await overlaps(page);
      expect(result.hits, `at scroll ${fraction}`).toEqual([]);
    }
  });
}
