# 10704-group7-project (Project Pennsylvania)

CEN3031 Software Engineering, Fall 2026, University of Florida.

Authors: Brady O'Connor, Vincent Schifano, Daniel Tiagi

A web app that turns recorded audio into a MIDI file. Upload a WAV or MP3 or record from the mic, and the app detects the notes and returns a .mid file you can open in any DAW or notation software.

Daniel is Scrum Master and QA lead, Brady leads the backend, Vincent leads the frontend. Everyone works across the whole project.

backend/ holds the Python transcription pipeline. frontend/ holds the React web interface.

Live site: https://project-pennsylvania.vercel.app

Server: https://project-pennsylvania-api.onrender.com/health (free plan, so it takes about 20 seconds to wake up)

## What it does

- Upload a voice memo (M4A, MP3, WAV, WebM, or OGG, up to 3 minutes and 25 MB) or record straight from the mic
- A real progress bar while the server finds the notes, chords included
- Download the .mid, named after your recording, with the detected tempo written in
- A Synthesia style piano tutorial: notes fall onto a keyboard with a real piano sound, with half speed and mute
- Play the MIDI in the browser and save songs to My Songs
- Admins get a dashboard to search accounts, remove songs, and delete accounts

## How it's built

- frontend/: React and Vite, hosted on Vercel
- backend/: Python 3.10 FastAPI server using basic-pitch and librosa, in Docker on Render. The endpoints are in backend/README.md
- supabase/: admin.sql has the admin functions and policies. Supabase handles accounts, the songs table, and MIDI storage

## Run it locally

Make frontend/.env with the Supabase URL and publishable key (they're in our project report, section 3.2) and the server address:

```
VITE_SUPABASE_URL=...
VITE_SUPABASE_PUBLISHABLE_KEY=...
VITE_API_BASE_URL=https://project-pennsylvania-api.onrender.com
```

Then from frontend/: `npm install`, then `npm run dev`, and open http://localhost:5173

To run the server yourself (optional), from the repo root: `py -3.10 -m venv backend/.venv`, activate it, `pip install -r backend/requirements.txt`, then `uvicorn backend.main:app --port 8000`

Tests: `pytest backend/tests` from the repo root
