# Hey, Abi (Assistive-Based Intelligence)

> **Support Tool Only • Non-Diagnostic • Learner-Confirmed Automation • Ephemeral Session**  
> Track 01: Learning Support — NeuroBuild AI Challenge

**Hey, Abi** is a voice-first, dyslexia-friendly learning assistant built with a calm **teal & generous whitespace** visual design, integrated with the **Gemini API** (`@google/genai` Interactions API using `gemini-4-hydrogen` with `store: false`), a built-in **Deterministic Local Parser** for reliable offline demos, and **learner-confirmed Google Calendar & Google Docs automation**.

## Key Features

- **Dyslexia-Comfort & Neurodivergent Accessibility Toolbar:**
  - Font preset toggles: **Clean Sans** (`Lexend` / `Atkinson Hyperlegible`), **Readable Mono** (`JetBrains Mono`), and **Wide-Spaced**
  - Live **Text Size slider** (`15px`–`24px`), **Line-Height** (`1.6×` / `1.9×` / `2.2×`), and **Letter-Spacing** controls
  - **Calm Reading Mode** that softly dims secondary panels while keeping active study cards focused
- **Voice & Text Command Bar ("Hey, Abi"):**
  - Web Speech API microphone trigger (`"Hey Abi..."`) + spoken TTS Read-Aloud (`window.speechSynthesis`) with pace & voice controls
  - Instant clickable command chips and typed command input for noisy demo rooms
  - **Customizable Toggleable Command Panel** (enable/disable commands and edit custom trigger phrases, persisted in `localStorage`)
- **Multimodal Input & Bilingual Taglish/English Support:**
  - Paste dense lectures, syllabi, or Taglish class chats, load **2 one-click demo presets**, and optionally attach slide/note images
  - Breaks text into bite-sized reading cards, decodes idioms & implicit professor subtext, and builds a low-anxiety 3-question active-recall quiz
- **Learner-Confirmed Google Calendar & Google Docs Automation:**
  - Explicit review & checkbox confirmation before opening pre-filled Google Calendar templates, downloading `.ics` event/plan bundles, copying formatted HTML to Google Docs, exporting `.doc`/`.md` study guides, or triggering optional connector webhooks
- **Gemini API + Deterministic Fallback Engine:**
  - Server-side `@google/genai` (`ai.interactions.create` with structured JSON `response_format` and `store: false`)
  - Seamless local fallback so every feature works instantly even offline or without `GEMINI_API_KEY`

## Quick Start

```bash
npm install
npm run dev
```

- Frontend runs on `http://localhost:5173`
- Backend API runs on `http://localhost:3001`

### Production Build & Single-Server Run

```bash
npm run build
npm start
```

Open `http://localhost:3001` to run the compiled app from a single server.

### Enabling Live Gemini API (Optional)

Copy `.env.example` to `.env` and add your key:

```env
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
```

Or click the engine status pill in the top header to enter an **ephemeral, memory-only** `GEMINI_API_KEY` or toggle **Force Offline Deterministic Mode**.
