# UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Comprehensive UI refresh with theme toggle (dark/light), visual refinements, and component improvements

**Architecture:** CSS custom properties for theming, toggle button in sidebar header, localStorage for persistence. Visual refinements applied as CSS improvements to existing components.

**Tech Stack:** Plain CSS (no preprocessor), vanilla JavaScript, localStorage for persistence

---

## File Structure

- **Modify:** `frontend/shared.css` - All CSS changes (theme variables, animations, component styles)
- **Modify:** `frontend/voter.html` - Add theme toggle JavaScript
- **Modify:** `frontend/admin.html` - Add theme toggle JavaScript
- **Modify:** `frontend/auditor.html` - Add theme toggle JavaScript

---

## Tasks

### Task 1: Add Light Theme CSS Variables

**Files:**
- Modify: `frontend/shared.css:1-20`

- [ ] **Step 1: Add light theme CSS variables to shared.css**

Add after existing `:root` block (around line 3-20):

```css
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

- [ ] **Step 2: Add global transition for theme switching**

Add at the top of the file (after line 19, before `* {`):

```css
*, *::before, *::after {
  transition: background-color 300ms ease, border-color 300ms ease, color 200ms ease, box-shadow 200ms ease;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): add light theme CSS variables"
```

---

### Task 2: Add Theme Toggle Button to Sidebar

**Files:**
- Modify: `frontend/shared.css:114-155` (brand section)

- [ ] **Step 1: Add theme toggle button styles**

Add after `.brand-title` styles (around line 155):

```css
.theme-toggle {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 6px 8px;
  cursor: pointer;
  color: var(--muted);
  font-size: 14px;
  line-height: 1;
  transition: all 150ms ease;
}

.theme-toggle:hover {
  background: var(--surface);
  color: var(--text);
  border-color: var(--accent);
}
```

- [ ] **Step 2: Position the brand section relative**

Update `.brand` (around line 114):

```css
.brand {
  padding: 0 6px 10px;
  border-bottom: 1px solid #1f2330;
  position: relative;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): add theme toggle button styles"
```

---

### Task 3: Add Theme Toggle JavaScript to Voter Page

**Files:**
- Modify: `frontend/voter.html:365-395` (script section, after state declaration)

- [ ] **Step 1: Add theme toggle function and initialization**

Add after line 393 (after `let lastToastAt = 0;`):

```javascript
// Theme toggle
const themeKey = 'ev_theme';
function getStoredTheme() {
  return localStorage.getItem(themeKey);
}
function applyTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}
function initTheme() {
  const stored = getStoredTheme();
  applyTheme(stored || 'dark');
}
function toggleTheme() {
  const current = getStoredTheme();
  const next = current === 'light' ? 'dark' : 'light';
  localStorage.setItem(themeKey, next);
  applyTheme(next);
}
initTheme();
```

- [ ] **Step 2: Add theme toggle button to sidebar HTML**

Add in voter.html after line 26 (after sidebar-toggle button), insert:

```html
<button id="themeToggle" class="theme-toggle" type="button" aria-label="Toggle theme">☀</button>
```

- [ ] **Step 3: Add click handler for theme toggle**

Add after the theme functions (before `const els = {`):

```javascript
document.getElementById('themeToggle').addEventListener('click', function() {
  toggleTheme();
  this.textContent = getStoredTheme() === 'light' ? '☀' : '🌙';
});
```

- [ ] **Step 4: Commit**

```bash
git add frontend/voter.html
git commit -m "feat(ui): add theme toggle to voter page"
```

---

### Task 4: Add Theme Toggle JavaScript to Admin Page

**Files:**
- Modify: `frontend/admin.html:346-376` (script section)

- [ ] **Step 1: Add same theme functions after state declaration**

Add after line 375 (after `const REQUIRED_ROLE = 'admin';`):

```javascript
// Theme toggle
const themeKey = 'ev_theme';
function getStoredTheme() {
  return localStorage.getItem(themeKey);
}
function applyTheme(theme) {
  if (theme === 'light') {
    document.documentElement.setAttribute('data-theme', 'light');
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
}
function toggleTheme() {
  const current = getStoredTheme();
  const next = current === 'light' ? 'dark' : 'light';
  localStorage.setItem(themeKey, next);
  applyTheme(next);
}
initTheme();
function initTheme() {
  const stored = getStoredTheme();
  applyTheme(stored || 'dark');
}
```

- [ ] **Step 2: Add theme toggle button to admin sidebar**

Add in admin.html after line 26:

```html
<button id="themeToggle" class="theme-toggle" type="button" aria-label="Toggle theme">☀</button>
```

- [ ] **Step 3: Add click handler**

Add after the theme functions:

```javascript
document.getElementById('themeToggle').addEventListener('click', function() {
  toggleTheme();
  this.textContent = getStoredTheme() === 'light' ? '☀' : '🌙';
});
```

- [ ] **Step 4: Commit**

```bash
git add frontend/admin.html
git commit -m "feat(ui): add theme toggle to admin page"
```

---

### Task 5: Add Theme Toggle JavaScript to Auditor Page

**Files:**
- Modify: `frontend/auditor.html` (read file first to find script location)

- [ ] **Step 1: Read auditor.html to find script section**

```bash
head -100 frontend/auditor.html
```

- [ ] **Step 2: Add theme toggle functions and button (same pattern as other pages)**

Add after state declaration and add button to sidebar (similar to Tasks 3-4)

- [ ] **Step 3: Commit**

```bash
git add frontend/auditor.html
git commit -m "feat(ui): add theme toggle to auditor page"
```

---

### Task 6: Enhance Animations

**Files:**
- Modify: `frontend/shared.css:352-364` (reveal animation)

- [ ] **Step 1: Enhance fade-up animation with scale**

Replace `.reveal` styles (lines 352-357):

```css
.reveal {
  opacity: 0;
  transform: translateY(10px) scale(0.98);
  animation: fade-up 250ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  animation-delay: var(--delay, 0ms);
}

@keyframes fade-up {
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
```

- [ ] **Step 2: Add card hover scale**

Add after `.candidate-card` (around line 927):

```css
.candidate-card {
  border: 1px solid #1f2330;
  border-radius: var(--radius);
  background: #10131a;
  padding: 10px;
  transition: transform 150ms ease, box-shadow 150ms ease;
}

.candidate-card:hover {
  transform: scale(1.02);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
```

- [ ] **Step 3: Add button press effect**

Add after `.btn` styles (around line 490):

```css
.btn:active {
  transform: scale(0.97);
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): enhance animations with scale effects"
```

---

### Task 7: Typography Improvements

**Files:**
- Modify: `frontend/shared.css:36-58` (base styles)

- [ ] **Step 1: Improve body line-height**

Update line 38:

```css
body {
  position: relative;
  line-height: 1.6;
}
```

- [ ] **Step 2: Add heading letter-spacing**

Update `.page-title` (around line 276):

```css
.page-title {
  font-family: 'Syne', sans-serif;
  font-weight: 800;
  font-size: 32px;
  letter-spacing: 0.01em;
  color: #fff;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): improve typography spacing"
```

---

### Task 8: Spacing Improvements

**Files:**
- Modify: `frontend/shared.css:340-350` (panel styles)

- [ ] **Step 1: Increase panel padding**

Update `.panel` (lines 340-345):

```css
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
}
```

- [ ] **Step 2: Improve main content gap**

Update `.main-inner` (around line 263):

```css
.main-inner {
  width: min(1260px, 100%);
  display: grid;
  gap: 20px;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): improve spacing and padding"
```

---

### Task 9: Micro-interactions

**Files:**
- Modify: `frontend/shared.css:437-456` (focus styles)

- [ ] **Step 1: Add input focus glow**

Update focus styles (around line 437):

```css
input:focus,
select:focus,
textarea:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent);
  outline: none;
}
```

- [ ] **Step 2: Add button hover transition**

Update `.btn-primary` (around line 492):

```css
.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #0c0e11;
  transition: all 150ms ease;
}

.btn-primary:hover {
  opacity: 0.85;
}
```

- [ ] **Step 3: Add table row hover**

Update tbody hover (around line 620):

```css
tbody tr:hover {
  background: var(--surface-2);
  transition: background 150ms ease;
}
```

- [ ] **Step 4: Add sidebar nav highlight animation**

Update `.nav-item` (around line 199):

```css
.nav-item:hover {
  background: var(--surface);
  color: #9aa0b4;
  transition: all 150ms ease;
}

.nav-item.active {
  border-left-color: var(--accent);
  background: rgb(var(--accent-rgb) / 0.06);
  color: #e8eaf0;
  transition: border-color 200ms ease;
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): add micro-interactions and hover effects"
```

---

### Task 10: Button Component Improvements

**Files:**
- Modify: `frontend/shared.css:473-545` (button styles)

- [ ] **Step 1: Improve button border-radius**

Update `.btn` (around line 473):

```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: fit-content;
  min-width: 120px;
  min-height: 34px;
  padding: 9px 20px;
  border: 1px solid transparent;
  border-radius: 4px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 12px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  white-space: nowrap;
  background: transparent;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}
```

- [ ] **Step 2: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): improve button styling"
```

---

### Task 11: Card/Panel Improvements

**Files:**
- Modify: `frontend/shared.css:927-958` (candidate-card)

- [ ] **Step 1: Add light theme shadow for cards**

After existing candidate-card styles, add:

```css
:root[data-theme="light"] .candidate-card,
:root[data-theme="light"] .panel {
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}
```

- [ ] **Step 2: Make accent border more prominent in light theme**

Add:

```css
:root[data-theme="light"] .accent-card {
  border-left-width: 4px;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): enhance card styling for light theme"
```

---

### Task 12: Table Improvements

**Files:**
- Modify: `frontend/shared.css:575-627` (table styles)

- [ ] **Step 1: Add subtle zebra striping**

After `tbody tr:hover` styles, add:

```css
tbody tr:nth-child(even) {
  background: rgba(255, 255, 255, 0.02);
}

:root[data-theme="light"] tbody tr:nth-child(even) {
  background: rgba(0, 0, 0, 0.02);
}
```

- [ ] **Step 2: Improve table header**

Update `th` styles (around line 596):

```css
th {
  color: var(--muted);
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  background: var(--surface-2);
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): improve table styling"
```

---

### Task 13: Form Improvements

**Files:**
- Modify: `frontend/shared.css:421-470` (input/form styles)

- [ ] **Step 1: Improve label styling**

Update `label` (around line 411):

```css
label {
  display: inline-block;
  margin-bottom: 6px;
  font-family: 'IBM Plex Mono', monospace;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--label);
  font-weight: 500;
}
```

- [ ] **Step 2: Improve error state**

Update/add error field hint (around line 465):

```css
.field-hint.error {
  color: var(--danger);
  font-weight: 500;
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/shared.css
git commit -m "feat(ui): improve form styling"
```

---

### Task 14: Testing and Verification

**Files:**
- Manual testing on all three pages

- [ ] **Step 1: Test dark theme (default)**

Open each page and verify:
- Page loads with dark theme
- All colors render correctly
- No visual regressions

- [ ] **Step 2: Test light theme toggle**

Click theme toggle on each page:
- Toggle switches to light theme
- All colors update correctly
- No visual glitches

- [ ] **Step 3: Test theme persistence**

Refresh page after toggling:
- Theme persists after refresh
- localStorage contains correct value

- [ ] **Step 4: Test all animations**

Verify animations work on:
- Page load fade-in
- Card hover effects
- Button press effects

- [ ] **Step 5: Test mobile responsiveness**

Verify layout works on smaller screens (under 900px)

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "test: verify UI refresh across all pages"
```

---

## Plan Complete

**Plan saved to:** `docs/superpowers/plans/2026-04-27-ui-refresh.md`

---

## Execution Choice

**Two execution options:**

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

**Which approach?**