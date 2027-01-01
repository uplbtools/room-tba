import { expect } from "vitest";

export function expectSingleLineButton(el: HTMLElement) {
  const style = getComputedStyle(el);
  const lineHeight = parseFloat(style.lineHeight) || 16;
  expect(el.scrollHeight).toBeLessThanOrEqual(lineHeight * 1.35);
}

export function expectNoHorizontalOverflow(container: HTMLElement) {
  expect(container.scrollWidth).toBeLessThanOrEqual(container.clientWidth + 1);
}

export function expectMinTouchTarget(el: HTMLElement, minPx = 44) {
  const rect = el.getBoundingClientRect();
  expect(Math.min(rect.width, rect.height)).toBeGreaterThanOrEqual(minPx - 1);
}

export function mountAtWidth(widthPx: number) {
  document.body.style.width = `${widthPx}px`;
  document.body.style.margin = "0";
}

/** `MediaQuery`s for phones match until the returned function runs. */
export function onPhone() {
  const original = window.matchMedia;
  window.matchMedia = (query) => ({
    ...original(query),
    matches: query.includes("max-width: 47.99rem"),
  });
  return () => {
    window.matchMedia = original;
  };
}
