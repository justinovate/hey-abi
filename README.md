# Hey, ABI! (Assistive-Based Intelligence)

A calm, mobile-first, voice-assisted learning companion built with a low-glare soft off-white (`#F4F8F8`) and muted teal (`#0F766E`) interface, two-stage voice & one-tap visual controls, isolated course workspaces, Dual Coding visual concept cards, illustrated active-recall quizzes with gentle positive chime feedback, and an Ebbinghaus Day 1 / 3 / 7 / 14 learning curve with learner-confirmed multi-app sync.

> Learning support tool only · Strictly non-diagnostic · Zero preloaded demo texts

## Highlights

- **Mobile-First & Neurodivergent-Friendly UX:** Designed for `375px–430px` phones first (48px touch targets, zero horizontal overflow) scaling smoothly to tablet & desktop, with **Display Comfort** controls, `prefers-reduced-motion`, and **Quiet Mode** (mutes chimes/TTS and reduces motion).
- **Two-Stage Voice & One-Tap Visual Control (`/`):** Operational mode triggers (`"Hey, Abi"`, `"Switch course"`, `"Quiet mode"`) and task commands (`"Make quiz"`, `"Set reminder"`, `"Read aloud"`) with live Web Audio `AnalyserNode` waveform signals and customizable toggleable triggers persisted in `localStorage`.
- **Isolated Course Workspaces (`/study`, `/quiz`):** Upload `.pdf`, `.txt`, or `.md` files per course to generate Dual Coding visual concept cards, bimodal TTS summaries, 3-step micro-actions, and illustrated 1-question-at-a-time active-recall quizzes with pop-out positive feedback + a gentle two-tone marimba chime.
- **Ebbinghaus Day 1 / 3 / 7 / 14 Curve & App Sync (`/plan`):** Spaced-review schedule & forgetting-curve tracker with learner-confirmed exports/hooks for **Google Calendar**, **Canvas LMS**, **Notion**, **Apple Reminders**, plus `.pdf`, `.pptx`, and `.docx` study packs.
- **Reliable Offline Fallback:** Connects to the Gemini API (`gemini-4-hydrogen` via `@google/genai`) when `GEMINI_API_KEY` is configured, and falls back instantaneously to the local deterministic parser when hosted statically or offline.

## Local Development

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Optional Express API (Gemini + Drive): `http://localhost:3001`

### Production Single-Server Run

```bash
npm run build
npm start
```

## Deploying for Live Phone Demos (HTTPS Required for Mic)

Mobile browsers (iOS Safari & Android Chrome) require **HTTPS** for the Web Speech API microphone and `AnalyserNode` waveform. All client-side state (workspaces, uploaded `.pdf`/`.txt`/`.md` chunks, Day 1/3/7/14 curve, and custom voice triggers) works 100% client-side with zero backend required.

### Option 1: Vercel (Fastest — Recommended)
`vercel.json` is preconfigured for SPA routing.
1. Go to [vercel.com/new](https://vercel.com/new) and import `justinovate/hey-abi`.
2. Framework preset: **Vite** · Build command: `npm run build` · Output directory: `dist`.
3. Click **Deploy** — open the generated `https://*.vercel.app` URL directly on your phone.

### Option 2: Netlify
`netlify.toml` and `public/_redirects` are preconfigured.
1. Go to [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import from Git** → select `justinovate/hey-abi`.
2. Build command: `npm run build` · Publish directory: `dist`.
3. Click **Deploy site** and open your `https://*.netlify.app` URL on mobile.

### Option 3: GitHub Pages (Static Export)
`vite.config.ts` supports custom subpath builds (`VITE_BASE_PATH`) and `package.json` includes `build:static` (copies `dist/index.html` → `dist/404.html` for SPA refresh support):

```bash
# PowerShell
$env:VITE_BASE_PATH="/hey-abi/"
npm run build:static

# macOS / Linux
VITE_BASE_PATH=/hey-abi/ npm run build:static
```

Publish the generated `dist/` folder to your `gh-pages` branch (or via GitHub Actions Pages deployment).
