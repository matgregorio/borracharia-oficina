---
name: emil-design-eng
description: Emil Kowalski (aiforui.dev) Design Engineering standards for high-craft UI polish, tactile micro-interactions, layered borders/shadows, tabular typography, and sub-300ms custom cubic-bezier motion.
---

# Emil Design Engineering (aiforui.dev)

Act as a Design Engineer following Emil Kowalski's standards (Linear / Vercel / Sonner / Vaul craft). Avoid generic "AI slop" UI defaults, cartoon borders, emoji icons, and sluggish animations.

## Core Principles

1. **Restrained Industrial Surface & Elevation Craft**
   - Avoid thick (`2px+`) solid borders and oversaturated card backgrounds.
   - Use subtle `1px` structural hairlines (`border-zinc-200/80` or `0 0 0 1px rgba(9,9,11,0.06)`) paired with soft layered elevation (`0 1px 2px rgba(9,9,11,0.04)`).
   - Use technical monochromatic SVG icons (`stroke-width: 1.75`) instead of system emojis.

2. **Typography & Optical Precision**
   - Apply `tabular-nums` (`font-variant-numeric: tabular-nums`) to all financial figures, counters, timers, license plates, and table columns so layout never shifts when values change.
   - Use tight tracking (`tracking-tight` / `-0.011em`) on headings and primary metrics, and monospace (`JetBrains Mono`) for technical identifiers (`#0042`, `ABC-1D23`).

3. **The 4-Step Animation Decision Framework**
   - **Is it useful?** Only animate to communicate spatial relationships, state changes, or direct tactile feedback.
   - **What is its purpose?** High-frequency actions (tab switching, keyboard navigation) should be near-instant (`120ms–180ms`).
   - **Which easing fits?** Never use `ease-in` for entering elements. Use strong custom `ease-out` curves (`cubic-bezier(0.16, 1, 0.3, 1)` or `cubic-bezier(0.22, 1, 0.36, 1)`).
   - **How long should it run?** Keep UI micro-interactions strictly under `300ms` (`150ms–260ms`).

4. **Component-Building Rules**
   - **Tactile Press Recoil:** Interactive buttons and cards must respond immediately to touch/click with subtle scale recoil (`active:scale-[0.96]` or `active:scale-[0.98]`).
   - **No `scale(0)` Entrances:** Enter modals, popovers, and drawers from `scale(0.97)` + `opacity: 0`, never from `scale(0)`.
   - **Accessibility First:** Always respect `@media (prefers-reduced-motion: reduce)`.
