---
name: frontend-performance
description: Finds and fixes frontend performance issues including unnecessary renders, oversized bundles, inefficient asset loading, layout shifts, and slow interactions. Use when optimizing frontend speed or reviewing performance.
---

# Frontend Performance

Optimize based on evidence and preserve behavior.

## Workflow
1. Inspect build tooling, dependencies, routes, image usage, and existing performance practices.
2. Identify likely bottlenecks before changing code. Prefer simple high-impact improvements.
3. Avoid adding dependencies unless their benefit is clear.
4. Use lazy loading/code splitting for appropriate route-level or heavy components when supported by the project.
5. Optimize images using existing assets and tooling; avoid loading huge images for small UI elements.
6. Prevent layout shifts by reserving image/media dimensions and keeping stable layouts.
7. Avoid premature `memo`, `useMemo`, and `useCallback`; use them when they address measured or clearly repeated expensive work.
8. Keep network requests deduplicated and handle loading/error states.

## Validation
- Run the project's production build or equivalent.
- Report performance changes honestly; do not claim benchmark improvements without measurements.
