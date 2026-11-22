---
name: react-architecture
description: Implements and refactors React frontend code using the project's existing architecture, component conventions, state management, routing, and TypeScript patterns. Use for React feature work or frontend refactoring.
---

# React Architecture

Follow the existing project's architecture first. Do not migrate frameworks or replace libraries unless explicitly requested and justified.

## Workflow
1. Inspect package.json, source folders, router, shared components, hooks, API layer, and state management.
2. Determine whether the feature belongs in an existing component, page, hook, service, or shared UI component.
3. Keep components focused; extract repeated logic into hooks or utilities only when it improves clarity.
4. Prefer TypeScript types that describe domain data. Avoid `any`; use `unknown` and narrow when appropriate.
5. Keep side effects in the appropriate hooks/services. Avoid unnecessary effects and derived state.
6. Respect existing API contracts, auth flows, error handling, and route conventions.
7. Do not duplicate existing components or add dependencies for trivial functionality.
8. Keep changes scoped and avoid unrelated refactors.

## Before finishing
- Remove unused imports, variables, and dead code introduced by the change.
- Confirm keys are stable for rendered lists.
- Check React warnings and obvious state/update bugs.
- Explain notable architectural decisions briefly.
