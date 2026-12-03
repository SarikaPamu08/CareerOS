# CareerOS

**A personal AI career companion that turns scattered student prep into verifiable proof of skills, explainable readiness, and clear weekly next actions.**

> [!NOTE]
> **Hackathon Demo Status:** CareerOS currently ships with **DEMO DATA** for **Aarav's** Data Analyst journey. All student profiles, challenges, and opportunities are fictional seed data stored locally in JSON files, and runtime session state is kept in server memory.

---

## 1. Problem Statement

College students trying to land their first internship face two frustrating gaps:

1. **They don't know where to start:** Career advice is generic ("learn Python, SQL, and build projects") without adapting to a student's current skills, weekly hours, or concrete proof gaps.
2. **Opportunities and expectations are scattered:** Internships, hackathons, micro-internships, and skill checklists live in separate places with no transparent way to see *why* a student matches a role or what single piece of proof would improve their readiness most.

---

## 2. Product Overview & The Proof-of-Work Loop

CareerOS replaces passive checklists with a **Proof-of-Work Loop**:

1. **Discover realistic paths** based on deterministic fit scoring (skills, interests, weekly time) and transparent trade-offs.
2. **Follow an adapted 8-week roadmap** scaled to weekly availability, with open viewing across all weeks and prerequisite checks before the Week 5 Proof Challenge.
3. **Build and submit proof** in the **Proof Challenge Studio**, evaluated against a visible 100-mark rubric.
4. **Upgrade skills from `Claimed` → `Artifact-backed` → `Evidence-verified`** only when real submission thresholds are met.
5. **See Readiness Radar, Public Career Passport, Opportunity Matches, Weekly Plan, and Activity Feed update automatically** after every milestone or submission.

---

## 3. Architecture

```mermaid
flowchart LR
  Client["React + TypeScript + Tailwind Client (Vite :5173)"]
  Proxy["Vite /api Proxy"]
  Server["Node + Express + Zod Server (:3000)"]
  Seeds["JSON Seed Data (DEMO DATA)"]
  Pure["Pure Deterministic Services (Fit, Roadmap, Skill Status, Readiness, Matching, Weekly Plan)"]
  Memory["In-Memory Session Store (Roadmap, Submissions, Plan Overrides, Activity Feed, Hash Cache)"]
  Gemini["Google GenAI SDK (@google/genai, server-side only)"]
  Fallback["Deterministic Fallback Logic (Score Factors / Checklist / Template)"]

  Client --> Proxy --> Server
  Server --> Seeds
  Server --> Pure
  Server --> Memory
  Server --> Gemini
  Gemini -- "Timeout, Error, Invalid JSON, or No Key" --> Fallback
```

### Project Layout

- `client/` — React 19 + TypeScript + Tailwind CSS v4 frontend (`App.tsx`, `components/`, `types/`, `utils/`)
- `server/src/index.ts` — Express API server, Zod request validation, rate limiters, and in-memory state
- `server/data/` — Seeded `DEMO DATA` JSON files (`student-aarav.json`, `careers.json`, `skills.json`, `roadmap-templates.json`, `challenges.json`, `opportunities.json`)
- `server/services/` — Pure deterministic domain modules (`recommendation.ts`, `roadmap.ts`, `skillStatus.ts`, `readiness.ts`, `matching.ts`, `weeklyPlan.ts`) + server-side Gemini wrappers (`geminiDiscovery.ts`, `evaluation.ts`, `passport.ts`, `agentChat.ts`) + `node:test` unit tests

---

## 4. Setup

### Prerequisites
- **Node.js** v20+ (verified on Node v24.18.0) and **npm**

### Installation & Startup

1. **Install dependencies** across root, `server/`, and `client/`:
   ```powershell
   npm run install:all
   ```
2. **Create your `.env` file** from `.env.example` (never commit `.env`; it is listed in `.gitignore`):
   ```powershell
   Copy-Item .env.example .env
   ```
   Open `.env` and set your `GEMINI_API_KEY` from Google AI Studio.
3. **Run both backend and frontend with one command**:
   ```powershell
   npm run dev
   ```
   - Backend API: `http://localhost:3000`
   - Frontend App (dev): `http://localhost:5173`
   - Or run as a **single production service** on `http://localhost:3000`:
     ```powershell
     npm run build
     npm start
     ```
4. **Run server unit tests**:
   ```powershell
   npm --prefix server test
   ```
5. **Run production TypeScript & Vite builds**:
   ```powershell
   npm run build
   ```

---

## 5. Environment Variables

All environment variables are loaded on the **server only** from the root `.env` file. Never expose `GEMINI_API_KEY` to `client/`.

| Variable | Required | Default | Purpose |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional for fallback mode; required for live AI | `your_key_here` | Google AI Studio API key used server-side by `@google/genai`. When missing or placeholder, CareerOS uses deterministic fallbacks. |
| `PORT` | No | `3000` | Port for the Express backend server (single-service default is `3000`). |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` | Gemini model ID used for discovery explanations, submission evaluation, passport summary, and scoped chat. |

---

## 6. Feature Walkthrough (Aarav's Journey)

1. **Home & Career Discovery (`POST /api/discovery`, `GET /api/demo/student`)**
   - Clicking **"Try the demo"** loads **Aarav** (19, 2nd-year engineering, India, basic Python & Excel, interests: technology/data/problem-solving, `6–8 hrs/week`, limited budget, goal: Data Analyst internship in 3–4 months).
   - Pure scoring in `server/services/recommendation.ts` ranks **Data Analyst**, **Product Analyst**, and **Frontend Developer** (`0–100`) using skill overlap, interest overlap, and time availability.
   - Gemini writes a short personalized **"Why this fits"** explanation for each path (with a loading skeleton, error/retry UI, and a fallback notice if AI is unavailable).

2. **Personalized 8-Week Roadmap (`POST /api/roadmap`, `PATCH /api/roadmap/tasks/:id`, `PATCH /api/roadmap/availability`, `POST /api/roadmap/week5/start`)**
   - Choosing **Data Analyst** opens an 8-week timeline covering spreadsheets/cleaning (W1), SQL (W2), Python (W3), visualization (W4), Proof Challenge (W5), Career Passport (W6), matching (W7), and interview prep (W8).
   - All 8 weeks stay open and viewable with a **"Jump to week"** control, live progress bar, weekly hours scaler, and simulated current-week selector to flag overdue tasks.
   - Completing tasks in a later week while Week 1–4 tasks remain open displays a **"Skipped ahead"** note naming Week 5.
   - Starting Week 5 runs `findMissingPrerequisites`; if Week 1–4 tasks are open, a focus-trapped dialog offers **"Go to those tasks"** or **"I already know this, continue anyway"** (marking skipped skills as **`Claimed`**, never artifact-backed).

3. **Proof Challenge Studio (`GET /api/challenges`, `POST /api/submissions`)**
   - Features 3 Data Analyst challenges (**Data Cleaning and Insight**, **Dashboard Storytelling**, **SQL Analysis**), each with a dataset type suggestion (no external links), deliverables, checklist, strong/weak examples, and a 100-mark rubric.
   - Submitting a GitHub repo URL, optional live demo URL, and a 100+ character explanation returns a score, rubric breakdown, strengths, gaps, next actions, confidence level, updated skill statuses, and a disabled **"Mentor review (coming later)"** button.

4. **Readiness Radar (`GET /api/readiness`)**
   - Computes readiness (`0–100`) deterministically via:
     $$\text{Readiness} = 0.35 \times \text{EvidenceCoverage} + 0.25 \times \text{EvidenceQuality} + 0.20 \times \text{RoleRelevance} + 0.10 \times \text{InterestAlignment} + 0.10 \times \text{PracticalConstraints}$$
   - Renders a custom SVG pentagon radar chart and 5 explained component cards (supporting evidence, gaps, and single highest-impact action), plus **Before → After** deltas when a submission is evaluated.

5. **Public Career Passport (`/career-passport/:slug`, `GET /api/passport/:slug`)**
   - Publicly viewable at `http://localhost:5173/career-passport/aarav` without login.
   - Shows Aarav's public stage, chosen path, explained readiness score, a **"What I can do"** summary generated strictly from submitted evidence summaries, completed challenges with project links, mismatch flags for unverified claims, and three separate skill groups: **Claimed**, **Artifact-backed**, and **Evidence-verified**.

6. **Opportunity Matcher, Weekly Plan, Activity Feed & Scoped Chat (`GET /api/opportunities`, `GET /api/weekly-plan`, `PATCH /api/weekly-plan/actions/:id`, `GET /api/activity-feed`, `POST /api/agent/chat`)**
   - Ranks 10 fictional opportunities (`Fit = 0.40×SkillMatch + 0.25×EvidenceQuality + 0.15×ProjectRelevance + 0.10×InterestAlignment + 0.10×LocationTimePreference`) counting **only** artifact-backed or evidence-verified skills. Includes type filters and text warnings for deadlines within 7 days.
   - Generates 3–5 prioritized weekly actions that can be **completed**, **deferred**, **dismissed**, or **reopened**, alongside an automatic **Activity Feed** (latest 10 events) and a **scoped companion chat** grounded only in Aarav's profile summary, readiness explanations, weekly plan, and top 3 opportunities.

---

## 7. AI Safety Approach

- **Grounded in seed data & scoped context:** Every Gemini call receives only the relevant fields (e.g., challenge rubric + submission text for evaluation; profile summary + readiness + weekly plan + top 3 opportunities for chat) with strict instructions not to invent facts and to say *"I don't have that information"* outside context.
- **Zod validation of all model output:** Every structured JSON response from Gemini is parsed and validated with Zod schemas (`GeminiExplanationSchema`, `GeminiEvaluationSchema`, `WhatICanDoSchema`, `ChatOutputSchema`). For evaluations, `overallScore` is recomputed in server code from the clamped rubric criterion scores—ignoring the model's total if they disagree.
- **Timeouts, single retry, and deterministic fallbacks:** Discovery, Passport, and Chat calls use `AbortController` timeouts (`10s`) and fall back gracefully; Evaluation calls (`12s` timeout) log timing, retry once on error/timeout/invalid JSON, and fall back to a rule-based checklist score with `confidence: "low"` (capped at `68%`).
- **Clear AI labeling:** Explanations and results display explicit source badges (`"AI-generated explanation"`, `"AI-assessed evidence"`, or clearly labeled fallback badges).
- **Strict verification thresholds (`server/services/skillStatus.ts`):**
  - Skills default to **`claimed`** (skipped or self-reported skills never count as artifact-backed).
  - Skills listed in an accepted submission (`overallScore >= 40` with valid URL or explanation) become **`artifact-backed`**.
  - Skills become **`evidence-verified`** **only** when `overallScore >= 75` **and** every rubric criterion linked to that skill scores `>= 70%` of its max marks.
- **No outcome promises:** CareerOS does not promise internship offers, salaries, or hiring outcomes, and surfaces concrete uncertainties on every career card.

---

## 8. Security Notes

- **Server-side API key:** `GEMINI_API_KEY` stays strictly in Node/Express (`server/`); the React client has zero access to it.
- **Input validation & sanitization:** All API bodies are validated with **Zod**. Submission and chat text inputs strip ASCII control characters (`stripControlChars`) before length validation; URL fields require valid `http://` or `https://` protocols (rejecting `javascript:`, `data:`, `file:`, etc.).
- **Rate limiting:** Per-session sliding-window rate limits (keyed by `x-session-id` header or IP fallback) cap `POST /api/submissions` at **5 requests/minute** and `POST /api/agent/chat` at **10 requests/minute**, returning HTTP `429` with `Retry-After`.
- **Escaped AI output:** All AI-generated strings pass through `escapeAiText` (`client/src/utils/escapeAiText.ts`) and are rendered as React JSX text nodes (never `dangerouslySetInnerHTML`).
- **Public passport minimization:** `GET /api/passport/:slug` strips internal IDs (`submissionId`, `sessionId`, `submissionHash`), raw submission `explanation` text, and private student fields (`age`, `budget`).
- **Resetting demo data:** All runtime state (active roadmap, submissions, weekly plan overrides, activity feed, evaluation cache, and rate-limit windows) is stored in server memory—restart `npm run dev` to reset to a clean baseline.

---

## 9. Accessibility Notes

- **Semantic HTML & landmarks:** Uses `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<ol>`/`<ul>`, `<dl>`/`<dt>`/`<dd>`, `<table>` with `scope`, and `role="progressbar"` with `aria-valuenow` / `aria-valuemin` / `aria-valuemax`.
- **Labeled controls & inline errors:** Every input, `<select>`, `<textarea>`, and checkbox has an explicit `<label htmlFor="...">` plus `aria-invalid` / `aria-describedby` / `role="alert"` inline error feedback.
- **Visible keyboard focus:** Interactive controls use clear `focus-visible` ring styles; **"Jump to week"** moves focus directly to the target week heading.
- **Accessible modal dialog:** `PrerequisiteDialog` uses `role="dialog"` and `aria-modal="true"`, traps `Tab` / `Shift+Tab` focus, closes on `Escape`, and restores focus to the triggering element.
- **Never color alone:** Task statuses, skill proof tiers, and urgent deadlines (`⏰ Deadline within 7 days`) always pair icons and explicit text labels with color.

---

## 10. Testing Instructions

### Automated Unit Tests & Build
Run all 24 unit tests across 5 test files (`roadmap.test.ts`, `skillStatus.test.ts`, `readiness.test.ts`, `matching.test.ts`, `weeklyPlan.test.ts`):

```powershell
npm --prefix server test
```

Verify both TypeScript and Vite production builds:

```powershell
npm run build
```

### Manual End-to-End Walkthrough
1. Start the app with `npm run dev` and open `http://localhost:5173/`.
2. Click **"Try the demo"** to verify Aarav's profile and the 3 scored career cards (check loading skeleton and `"AI-generated explanation"` or fallback badge).
3. Click **"Choose this path"** on **Data Analyst** to launch the 8-week roadmap:
   - Use **Jump to week**, check a Week 3 task to verify the **"Skipped ahead"** note on Weeks 1–2, switch **Current week** to Week 2 to verify overdue flags, and click **"Start Week 5 challenge"** to test the focus-trapped prerequisite dialog (`Tab`, `Escape`, **"Go to those tasks"**, and **"I already know this, continue anyway"**).
4. Open **Proof Challenge Studio**, inspect the 100-mark rubric table, test inline validation errors (`< 100` chars or invalid URL), then submit valid evidence and verify score, skill status updates, **Readiness Updated (Before → After)**, hash caching on repeat submit, and `429` rate limiting after 5 submissions/min.
5. Open **Readiness Radar** to inspect the SVG pentagon chart and all 5 component explanations, then click **Career Passport** (or visit `http://localhost:5173/career-passport/aarav` directly) to inspect the public passport, 3 skill tiers, and mismatch flags.
6. Open **Opportunities** (filter by type, verify claimed skills do not boost `SkillMatch` until proven, and inspect 7-day urgent deadline text) and **Weekly Plan & Chat** (complete/defer/dismiss actions, check the latest 10 **Activity Feed** events, and test scoped questions in **Ask CareerOS Companion**).

---

## 11. Honest Limitations

- **Demo data only:** Student profile (`Aarav`), 3 career paths, 30 skills, 3 Data Analyst challenges, and 10 opportunities are static `DEMO DATA` JSON seeds with fictional organizations and `https://example.com/demo-*` links.
- **No external link fetching:** Gemini evaluates only the written explanation, screenshot descriptions, and URL strings submitted—it does **not** open, clone, or execute code in GitHub repos or live demos.
- **In-memory state only:** Restarting the server clears all roadmap edits, submissions, weekly plan overrides, activity feed history, and evaluation caches.
- **Mentor review is future work:** The **"Mentor review (coming later)"** button in Proof Challenge Studio is intentionally disabled as a placeholder for a future human-review workflow.
- **Riya's journey status:** Only **Aarav's** Data Analyst journey is built right now; **Riya's** persona/journey and interactive roadmap templates for Product Analyst and Frontend Developer are not implemented yet.

---

## 12. Future Roadmap

- **Riya's Journey & Multi-Path Templates:** Add Riya's student profile alongside full 8-week roadmap templates and challenges for Product Analyst and Frontend Developer.
- **Mentor Review Workflow:** Enable human mentors to inspect submitted GitHub repos, leave rubric notes, and sign off on verified badges.
- **Persistent Database & Auth:** Replace in-memory stores with a database (e.g., PostgreSQL / SQLite) and real student authentication while keeping public passports shareable.
- **GitHub / Artifact Helpers & Export:** Optional server-side repo metadata previews (README/commit check with user consent) and printable/PDF Career Passport export.

