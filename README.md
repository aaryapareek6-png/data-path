# 🌱 Data Path

**A bite-sized learning app for Python, SQL, Pandas and Machine Learning. Every line of code runs inside the browser: no server, no account, no install.**

I'm studying Applied Data Science & AI. I wanted one place to practise the whole data workflow, from a first `print()` to training and evaluating a model, in short daily lessons I could do on my laptop or phone. So I designed and built this app.

<p align="center">
  <a href="https://pysqlmlclasses.netlify.app"><b>▶ Try it live: pysqlmlclasses.netlify.app</b></a>
  <br />
  <sub>Works on laptop and phone. No sign-up needed.</sub>
  <br /><br />
  <a href="https://github.com/aaryapareek6-png/data-path/actions/workflows/ci.yml"><img src="https://github.com/aaryapareek6-png/data-path/actions/workflows/ci.yml/badge.svg" alt="Lessons checked & build" /></a>
</p>

<p align="center">
  <img src="docs/screenshots/01-learning-path.png" width="24%" alt="Learning path with four tracks" />
  <img src="docs/screenshots/02-pandas-live-table.png" width="24%" alt="Pandas lesson with a live DataFrame table" />
  <img src="docs/screenshots/03-forgiving-answer-check.png" width="24%" alt="Boss challenge: a code answer with an extra full stop is accepted" />
  <img src="docs/screenshots/04-stats.png" width="24%" alt="Stats page with progress per track" />
</p>

<p align="center">
  <img src="docs/screenshots/05-ml-lesson-desktop.png" width="70%" alt="Machine learning lesson with a linear regression chart" />
</p>

---

## At a glance

| | |
|---|---|
| **Tracks** | Python → SQL → Pandas → Machine Learning |
| **Content** | 72 lessons, 13 boss challenges, 598 exercises, 1 practice exam (ML) |
| **Exercise types** | 11: multiple choice, predict the output, fill the gap, arrange the lines, find the bug, matching, write code, write SQL, number answer, calculate by hand (step by step), explain in your own words |
| **Runs** | 100% in the browser: real Python (Pyodide/WebAssembly) and real SQLite (sql.js) |
| **Data** | Progress stays in `localStorage`, with JSON backup and restore |
| **Languages** | English and Hinglish |

## What makes it interesting

### 1. Real Python and pandas / scikit-learn in the browser
User code runs in **Pyodide** (CPython compiled to WebAssembly) inside a **Web Worker**, so the page never freezes:
- A watchdog **timeout** kills and restarts the worker if code loops forever.
- **pandas** and **scikit-learn** are only downloaded when a lesson actually imports them.
- A small Python harness ([`harness.py`](src/lib/harness.py)) captures `stdout`, fakes `input()`, runs hidden `assert` tests and turns printed DataFrames into **real HTML tables** instead of plain text.

### 2. Forgiving answer checking
Exact string matching is frustrating: a missing full stop shouldn't make a right answer wrong. [`answerMatch.js`](src/lib/answerMatch.js) splits output into words and numbers and compares those:

| Accepted ✅ | Why |
|---|---|
| `Total: 10.5 euros.` for `Total: 10.5 euros` | punctuation and spacing are ignored |
| `850` for `850.0`, `2.7777` for `2.78` | numbers are compared as numbers |
| `avg = 13.4` for `13.4` | a label in front is fine |
| `total: 10.5 Euros` | accepted, with a tip about capital letters |

Wrong values are still rejected, but with a **specific hint** (for example `Close! Your output is missing "euros"`). SQL answers are compared as result tables, not as query text. Small slips like a stray full stop or curly phone quotes are fixed automatically.

### 3. Content as data, checked automatically
Every unit is a JSON file in [`src/content/units`](src/content/units). [`scripts/verify.mjs`](scripts/verify.mjs) checks the whole course in one command. It:
- checks the structure of every lesson and exercise (2–4 learn cards, 5–8 exercises, max 3 sentences per card, hints, translations)
- **runs every reference solution in real Python and SQLite** (604 Python runs) and checks that it passes its own hidden tests
- checks that the **starter code does *not* already pass**, and that every "predict the output" answer is what Python really prints

So a typo in a lesson is caught before anyone sees it.

### 4. Learning science, not just quizzes
- **Spaced repetition:** wrong answers go to a Mistakes pile and come back at growing intervals.
- **Three-level hints** and an **"Explain it simpler"** button on every wrong answer.
- **Never tested on anything not taught yet:** lessons go Hook → Learn → Try it (easy → hard) → Apply → Recap.
- **Everyday examples** (cafés, shops, phones, students), plus interactive charts for ML concepts such as regression lines, kNN and confusion matrices.

### 5. A practice exam for the ML track
- 17 questions, 46 points: explain, calculate by hand and choose, without code.
- Numbers and choices are checked automatically. Written answers are **self-marked** against a model answer and a checklist, so no AI service or server is needed.
- At the end: a grade, points per topic and which lessons to repeat. Unfinished exams are saved on the device.

### 6. Works well on a phone
- A custom keyboard-inset hook keeps the code editor and the Check button visible above the on-screen keyboard.
- Respects `prefers-reduced-motion`.
- Hosting-agnostic: it is a static site, so it deploys to Netlify or GitHub Pages, at the root or in a sub-folder.

## Architecture

```mermaid
flowchart LR
    UI["React UI<br/>(lessons, exercises, stats)"] -->|"code + hidden tests"| PY["python.js"]
    PY -->|postMessage| W["Web Worker<br/>Pyodide + harness.py"]
    W -->|"stdout, errors, assert results, tables"| PY
    PY --> M["answerMatch.js<br/>forgiving output check"]
    UI -->|query| SQL["sqlEngine.js<br/>sql.js (SQLite in WASM)"]
    C[("Unit JSON files")] --> UI
    UI <--> LS[("localStorage<br/>progress + mistakes")]
```

## Tech stack
**React 19** · **Vite** · **Tailwind CSS v4** · **Pyodide** (Python, pandas, scikit-learn in WebAssembly) · **sql.js** (SQLite in WebAssembly) · **CodeMirror 6** · plain SVG charts · Netlify / GitHub Pages

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run verify     # check every lesson and run every solution
npm run build      # static site in dist/
```

`npm run verify` needs Python 3 with pandas and scikit-learn installed. See [HOSTING.md](HOSTING.md) for deployment.

## Project structure

```
src/
  components/     React screens: lesson flow, exercise types, stats, editor
  lib/
    pyWorker.js   Web Worker that loads Pyodide
    harness.py    runs user code: captures output, fakes input(), hidden asserts
    python.js     talks to the worker, grades code exercises
    answerMatch.js  forgiving output comparison
    sqlEngine.js  SQLite in the browser, compares result tables
    progress.js   XP, mistakes pile (spaced repetition), backup / restore
  content/
    course.json   tracks and units
    units/*.json  one file per unit (lessons + boss challenge)
    exams/*.json  practice exams
    db/shop.sql   practice database for the SQL track
scripts/verify.mjs  content checker (runs every solution)
```

## How it was built
I designed the app (curriculum, teaching style, features, look and feel) and built it with **Claude Code** as an AI pair-programmer. I tested every phase on my own laptop and phone. Working this way taught me a lot about writing clear specs, reviewing generated code and testing it properly.

## What I learned
- How Python can run client-side through WebAssembly, and why it belongs in a Web Worker
- Designing data-driven content and validating it automatically
- How small UX details (forgiving checks, specific hints, phone keyboards) change whether people keep learning
- Turning a course book into short, testable lessons
