# UI Refresh Design Specification

**Date:** 2026-04-27  
**Topic:** Frontend UI Improvements & Theme Toggle

---

## 1. Overview

Comprehensive UI refresh for the E-Voting System frontend including visual refinements and theme toggle support (dark/light modes).

---

## 2. Theme Toggle System

### 2.1 Architecture

- CSS custom properties for all color values
- Toggle button placed in sidebar header area
- Theme preference stored in `localStorage` under `ev_theme`
- Default theme: dark (backward compatible)
- On page load: check localStorage → apply theme → fallback to dark

### 2.2 CSS Variables

```css
/* Dark theme (default) */
:root,
:root[data-theme="dark"] {
  --bg: #0c0e11;
  --surface: #141720;
  --surface-2: #10131a;
  --border: #1a1e2b;
  --border-soft: #2a2e3d;
  --text: #e8eaf0;
  --muted: #5a6072;
  --label: #4a5068;
  --placeholder: #2e3444;
  --danger: #e05555;
  --ok: #00c96b;
  --warn: #e09b2d;
  --ended: #5b5b7a;
  --accent: #00c96b;
  --accent-rgb: 0 201 107;
}

/* Light theme */
:root[data-theme="light"] {
  --bg: #f5f6f8;
  --surface: #ffffff;
  --surface-2: #f0f1f4;
  --border: #e2e4e9;
  --border-soft: #d1d3db;
  --text: #1a1d26;
  --muted: #6b7280;
  --label: #4b5563;
  --placeholder: #9ca3af;
  --danger: #dc2626;
  --ok: #059669;
  --warn: #d97706;
  --ended: #6b7280;
  --accent: #00a85a;
  --accent-rgb: 0 168 90;
}
```

### 2.3 Toggle Button

- Position: Sidebar header, right side
- Icon: Sun (☀) for dark → light, Moon (🌙) for light → dark
- Transition: 300ms smooth color transition on all themed elements
- JavaScript: Simple toggle function in each page (~15 lines)

---

## 3. Visual Refinements

### 3.1 Animations

- **Fade-up enhancement:** Add subtle scale (0.98 → 1) for more polished feel
- **Card hover:** Scale 1.02 with subtle shadow increase
- **Button press:** Scale 0.97 on active state
- **Toast animation:** Slide-in from right with fade (already implemented, refine timing)

### 3.2 Typography

- Body line-height: 1.45 → 1.6 for improved readability
- Heading letter-spacing: Add 0.01em for consistency
- Font weights: Normalize usage (700 for headings, 400 for body)

### 3.3 Spacing

- Panel padding: 14px → 18px
- Section gap: 14px → 20px
- Form field gap: Increase for breathing room

### 3.4 Micro-interactions

- Input focus: Add subtle `box-shadow: 0 0 0 2px var(--accent)` glow
- Button hover: Background color shift with 150ms transition
- Table row hover: Background change to `--surface-2`
- Sidebar nav: Left border highlight slides in (transition)

---

## 4. Component Improvements

### 4.1 Buttons

- Border-radius: 2px → 4px
- Add subtle box-shadow: `0 1px 2px rgba(0,0,0,0.1)`
- Improve active/pressed states with darker background
- Ensure consistent min-height (34px) and padding

### 4.2 Cards/Panels

- Border refinement: Subtle color adjustment for light theme
- Light theme: Add soft shadow `box-shadow: 0 1px 3px rgba(0,0,0,0.08)`
- Accent border: More prominent in light theme

### 4.3 Tables

- Header: Darker background in dark theme, lighter in light theme
- Rows: Alternating subtle background (subtle zebra striping)
- Action buttons: Better alignment with consistent sizing

### 4.4 Forms

- Labels: Improve positioning and spacing
- Error states: More prominent with border color + icon
- Focus states: Consistent accent glow across all inputs

---

## 5. Implementation Notes

### 5.1 Files Modified

- `frontend/shared.css` — All CSS changes
- `frontend/voter.html` — Add theme toggle JS (~15 lines)
- `frontend/admin.html` — Add theme toggle JS (~15 lines)
- `frontend/auditor.html` — Add theme toggle JS (~15 lines)

### 5.2 Backward Compatibility

- Default remains dark theme
- No breaking changes to existing functionality
- All existing HTML classes and IDs preserved

### 5.3 Testing Checklist

- [ ] Theme toggle works on all three pages
- [ ] Theme persists after page refresh
- [ ] All animations smooth in both themes
- [ ] Light theme has sufficient contrast (WCAG AA)
- [ ] Mobile responsive behavior unchanged

---

## 6. Timeline Estimate

- CSS refinements: 1-2 hours
- Theme toggle implementation: 1 hour
- Testing and polish: 30 minutes
- **Total: 2.5-3.5 hours**

---

## 7. Acceptance Criteria

1. Dark theme remains unchanged (default)
2. Light theme toggle works and persists
3. All visual refinements applied without breaking existing functionality
4. Smooth transitions between themes
5. All three dashboards (voter, admin, auditor) have consistent updates