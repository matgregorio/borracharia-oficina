---
name: frontend-testing
description: Adds or runs frontend tests for UI components, forms, routes, and user flows using the testing tools already configured in the repository. Use when validating frontend changes or fixing frontend bugs.
---

# Frontend Testing

## Workflow
1. Inspect existing test framework, scripts, and conventions before writing tests.
2. Prefer testing user-visible behavior over implementation details.
3. Cover the main success path, important validation/error states, and a relevant edge case.
4. Use existing test utilities and mock boundaries; do not mock everything.
5. Keep tests deterministic and avoid real external services unless the project explicitly uses integration tests.
6. Do not introduce a new testing framework without asking or explaining why the current one cannot meet the need.

## Validation
- Run the most relevant tests first, then broader checks if practical.
- Fix failures caused by your changes.
- Distinguish pre-existing failures from new failures and report them clearly.
