---
name: frontend-code-review
description: Reviews frontend changes for correctness, regressions, maintainability, accessibility, security-sensitive UI issues, and consistency with project conventions. Use before finalizing frontend work or reviewing a diff.
---

# Frontend Code Review

Review changes critically and prioritize actionable findings.

## Checklist
1. Correctness: does the UI match the requested behavior?
2. Regression: were existing flows, routes, API contracts, or permissions changed unintentionally?
3. State: are loading, error, empty, and success states handled?
4. Security: no secrets in frontend code; user-controlled content is rendered safely; auth checks are not treated as frontend-only security.
5. Accessibility: semantics, labels, keyboard use, focus, and contrast.
6. Responsive behavior: no overflow or broken layouts on mobile.
7. Maintainability: duplication, oversized components, unclear names, dead code, unnecessary dependencies.
8. Performance: unnecessary heavy assets, renders, or bundle growth.
9. Tests/build: checks are run and failures are reported.

## Output
- List findings by severity (critical/high/medium/low).
- Include file and line references when available.
- Do not report speculative issues as confirmed bugs.
- If no issues are found, state what was checked and what remains unverified.
