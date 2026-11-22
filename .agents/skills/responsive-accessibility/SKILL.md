---
name: responsive-accessibility
description: Audits and improves frontend responsiveness, semantic HTML, keyboard navigation, focus states, color contrast, accessible forms, and WCAG-oriented interaction patterns. Use when checking responsive or accessible UI.
---

# Responsive Design and Accessibility

## Responsive behavior
1. Inspect the existing breakpoints and layout utilities; extend rather than conflict with them.
2. Check narrow mobile (~320–375px), standard mobile (~390px), tablet (~768px), and desktop (~1280px or wider).
3. Prevent horizontal overflow, clipped controls, unreadable text, and touch targets that are too small.
4. Use flexible grids, wrapping, responsive spacing, and content-aware sizing. Avoid fixed widths for main content.

## Accessibility
1. Use semantic elements (`button`, `nav`, `main`, `form`, headings) correctly.
2. Ensure every input has a programmatic label and validation/error messages are associated with it.
3. Ensure all interactive elements work with keyboard and have visible focus indicators.
4. Maintain sufficient text contrast and do not communicate status through color alone.
5. Add useful alt text to meaningful images; use empty alt for decorative images.
6. Respect reduced-motion preferences when adding animation.
7. Use ARIA only when native HTML semantics are insufficient; do not add redundant or incorrect ARIA.

## Validation
- Test keyboard tab order and focus visibility.
- Inspect responsive behavior at multiple widths.
- Fix actual issues rather than merely listing them.
