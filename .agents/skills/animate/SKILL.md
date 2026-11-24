---
name: animate
description: Emil Kowalski (aiforui.dev) animation mechanics skill for building interruptible, GPU-accelerated 60/120fps transitions, sheets, and micro-interactions.
---

# Animate & Performance (aiforui.dev)

Build fluid, natural, GPU-composited animations that run at 60/120fps on mobile and desktop without layout thrashing.

## Animation Rules

1. **GPU-Safe Properties Only**
   - Animate only `transform` and `opacity`. Never animate layout properties (`width`, `height`, `top`, `left`, `margin`, `padding`) that trigger main-thread reflows.
   - Use `will-change: transform` sparingly on primary tactile controls.

2. **Easing & Timing Vocabulary**
   - **Micro-feedback (Buttons, Tabs, Toggles):** `150ms–180ms` with `cubic-bezier(0.2, 0.8, 0.2, 1)`.
   - **Sheet / Modal / Panel Entrance:** `260ms–340ms` with `cubic-bezier(0.16, 1, 0.3, 1)` from `translateY(20px) scale(0.97)` to `translateY(0) scale(1)`.
   - **Interruptibility:** Prefer CSS transitions over keyframes for interactive state changes so rapid user taps retarget smoothly mid-flight.

3. **Reduced Motion Compliance**
   - Collapse all animation and transition durations in `@media (prefers-reduced-motion: reduce)` so users sensitive to motion experience instant state changes.
