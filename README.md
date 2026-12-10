# Wanjaaro — Schedule Builder

A fast, zero-signup, 100% client-side **Schedule Builder** for creating, styling, and exporting weekly schedules, class timetables, work shifts, meal plans, study planners, workout routines, and content calendars.

## Features

- **11 Realistic Templates**: Blank, Weekly, Student Class, Study Timetable, Work Shifts, Daily Routine, Meal Plan, Workout, Cleaning, Kids Chores, Content Calendar.
- **Interactive Pointer Canvas**: Click-and-drag to create blocks, click to edit, drag to move, drag top/bottom edges to resize across mouse and touch.
- **Smart Productivity Tools**: Natural-language Quick Add (`"Math Mon Wed 9-10:30"`), Shift Mode rotation & staffing coverage checks, Study Mode exam escalation, Free-Time Finder, and Category Balance Bar.
- **Full Customization**: 12 themes, 6 fonts, corner/border/grid styles, paper sizes (A4, Letter, Phone Wallpaper), and Month / Week / Day / List views.
- **Exports & Local Persistence**: Lazy-loaded PDF (`jspdf`) and 2x PNG (`html-to-image`), dedicated print view, CSV, recurring `.ics` calendar export, compressed URL share links (`lz-string`), JSON backup, and automatic IndexedDB saving (`idb-keyval`).

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Building for Production

```bash
npm run build
```

This generates a static production bundle in `dist/` containing root HTML entry points (`index.html`, `about.html`, `contact.html`, `privacy-policy.html`), `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`, and `CNAME`.

## Deploying to GitHub Pages

1. Push this repository to GitHub with `main` as your default branch.
2. Open **Settings → Pages** in your GitHub repository and set **Source** to **GitHub Actions**.
3. Every push to `main` automatically runs `.github/workflows/deploy.yml`, detects your GitHub Pages base path and URL (project subpath or custom domain), rewrites `sitemap.xml`, `robots.txt`, and canonical metadata for your live domain, and deploys `dist/`.
4. *(Optional)* To use a custom domain, add your domain name inside `public/CNAME` (e.g., `wanjaaro.com`).
