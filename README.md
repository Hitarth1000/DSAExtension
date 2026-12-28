# DSA Thought Process Tutor

A Chrome extension that watches how you solve LeetCode problems and gives one targeted hint based on your actual process, not just your final code.

Most AI coding tools only see the code you paste. This extension also sees code snapshots, Run and Submit attempts, verdicts, pauses, focused time, and gaps between edits. It uses that evidence to diagnose where you are stuck and suggest one next step without giving away the full solution.

<img src="assets/images/side-panel.png" alt="DSA Thought Process Tutor side panel" width="360">

## Features

- Records code snapshots while you solve a LeetCode problem
- Detects Run and Submit attempts from clicks and keyboard shortcuts
- Pairs each attempt with its verdict, including Accepted, Wrong Answer, Runtime Error, Time Limit Exceeded, Memory Limit Exceeded, and Compile Error
- Shows a session recap with focused time, longest gap, snapshot count, attempt count, and an attempt timeline
- Subtracts paused time from focused time and longest gap
- Lets you pause and resume recording at any time
- Generates one targeted hint with:
  - Diagnosis
  - What I noticed
  - Hint
  - Next step
- Keeps the previous hint visible while a refreshed hint is generating
- Marks a hint as outdated after a new attempt and lets you refresh it manually
- Falls back to a rule based hint if the backend is unavailable
- Keeps hint requests manual, so typing does not repeatedly call the AI provider

## How it works

```text
LeetCode page
  -> content script watches code, attempts, and verdicts
  -> background service worker stores the session trace
  -> React side panel builds the session recap
  -> FastAPI backend receives the problem context and recap
  -> Groq returns a structured tutor hint
  -> side panel displays the diagnosis, hint, and next step
```

The extension is built with Manifest V3, TypeScript, React, and esbuild. The backend is a local FastAPI server. The Groq API key stays in the backend environment and is never included in the extension.

## Setup

### 1. Install extension dependencies

From the project root:

```bash
npm install
npm run build
```

### 2. Set up the backend

Create a Python virtual environment inside `backend`, install the backend packages, and create your local environment file:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and add your Groq API key:

```bash
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-120b
```

Never commit `backend/.env`.

### 3. Start the backend

From the `backend` folder, with the virtual environment active:

```bash
python -m uvicorn main:app --reload --port 8000
```

Check that the backend is running:

```text
http://127.0.0.1:8000/health
```

It should return:

```json
{"status": "ok"}
```

### 4. Load the extension in Chrome

1. Open `chrome://extensions`.
2. Turn on Developer mode.
3. Click Load unpacked.
4. Select the project root folder.
5. Open a LeetCode problem.
6. Open the DSA Thought Process Tutor side panel.

After rebuilding the extension, reload it from `chrome://extensions` and refresh the LeetCode tab.

## Usage

1. Open a LeetCode problem and start solving.
2. Watch the session recap update as you edit, Run, and Submit.
3. Click Get hint when you want help.
4. Read the diagnosis and try the next step before asking for another hint.
5. After another attempt, use the Refresh button if the hint may be outdated.
6. Click Pause Recording whenever you do not want the extension to record your process.

## Privacy

Session traces are stored locally in Chrome extension storage.

A hint request is sent only when you click Get hint or Refresh. That request goes to the local FastAPI backend and includes the problem statement, current code, earlier code, attempts, verdicts, and session timing. The backend sends the information needed for the hint to Groq.

Use Pause Recording for contests, assessments, or any session you do not want recorded.

## Development

Useful commands from the project root:

```bash
npm run typecheck
npm run build
npm run watch
```

Main folders:

```text
src/
  components/   React side panel components
  hooks/        React state and Chrome storage logic
  types/        Shared TypeScript types
  content.ts    LeetCode page watcher
  background.ts Trace storage
  recap.ts      Session recap logic
  tutor.ts      Backend hint request and fallback hint

backend/
  main.py       FastAPI routes, prompt building, and Groq call
  models.py     Request and response models
```

## Current limitations

- LeetCode only
- Requires the local FastAPI backend for AI hints
- Depends on LeetCode page structure for code, problem context, and verdict detection
- Stores one cached backend hint at a time
- Does not yet remember learner patterns across problems
- Not intended for contests or proctored assessments
- Chrome local storage grows over time and should be cleared occasionally

### Clearing stored data

The extension stores traces, cached problem context, pause state, and pause intervals in Chrome local storage. To clear this data, open `chrome://extensions`, open the extension service worker console, and run:

```js
await chrome.storage.local.clear()
await chrome.storage.local.get(null)
```

The second command should return `{}`

## Roadmap

- Learner profile across problems
- Hint history
- More reliable problem and verdict detection
- Additional practice platforms
- Hosted backend and user accounts
- Chrome Web Store release