---
name: mobile-native
description: Emil Kowalski (aiforui.dev) mobile-native web polish skill. Eliminates sticky hover states, tap highlight flashes, 100vh viewport jumps, iOS Safari input auto-zoom, and safe-area clipping.
---

# Mobile-Native Web Polish (aiforui.dev)

Eliminate the subtle browser "tells" that separate a cheap mobile web page from a native iOS/Android application.

## Mandatory Mobile-Native Rules

1. **No Sticky Hover States on Touch Screens**
   - Enable `future: { hoverOnlyWhenSupported: true }` in `tailwind.config.ts` so all `hover:*` utilities are automatically scoped to `@media (hover: hover) and (pointer: fine)`.
   - Touch users only see immediate `:active` tactile states, never stuck hover highlights.

2. **Prevent iOS Safari Input Auto-Zoom**
   - iOS Safari automatically zooms the viewport if a focused `<input>`, `<select>`, or `<textarea>` has a computed `font-size` below `16px`.
   - Always render form inputs at `16px` on mobile viewports (`text-[16px] sm:text-sm`), scaling down to `14px` only on tablet/desktop viewports (`sm:` and up).

3. **Zero Tap Highlight Flash & Fast Touch Dispatch**
   - Set `-webkit-tap-highlight-color: transparent` globally on `body`.
   - Apply `touch-manipulation` (`touch-action: manipulation`) on interactive controls to eliminate the 300ms tap delay and double-tap zoom.

4. **Dynamic Viewport & Safe Areas (`viewport-fit=cover`)**
   - Always pair `min-h-screen` with `min-h-[100dvh]` to prevent layout jumps when the iOS Safari address bar collapses.
   - Respect notch and home indicator safe areas via `env(safe-area-inset-top)` (`pt-safe`) and `env(safe-area-inset-bottom)` (`pb-safe`).
