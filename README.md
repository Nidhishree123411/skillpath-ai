# SkillPath AI – AI Skill Gap Analysis and Career Roadmap (MCA Project)

React (Vite) + Flask REST API + SQLite + scikit-learn / pandas / NumPy + Recharts + ReportLab.

## ▶ HOW TO RUN (one click in PyCharm)

**Install once:** Python 3.9+ and **Node.js 18+ LTS** (https://nodejs.org).

1. Extract the ZIP.
2. PyCharm → *File → Open* → select the `skillpath-ai` folder.
3. Open **`run.py`** → click the green **Run ▶** button.

`run.py` installs the Python packages, creates the database, installs/builds the React app and starts the server.
The first run takes a few minutes; later runs take seconds. When it is ready the PyCharm console prints a link –
**click it** (it is also opened automatically):

**http://127.0.0.1:5000**

Stop with the red **Stop ■** button.

## Login (one page for everybody)
* **Student:** Sign Up (all fields are validated) → Login.
* **Admin:** use the **same Login page** with `admin@skillpath.com` / `Admin@123` – you are taken to the Admin Dashboard.

## Database
All users, progress, scores and certificates are stored in `backend/skillpath.db` (SQLite) and are kept between runs.
If you replace an older project folder, the old database is backed up automatically (`skillpath_backup_….db`) and rebuilt.
To start fresh, delete `backend/skillpath.db` and Run again.

## Features
* 6 IT career paths (Data Analyst, Web Developer, Python Developer, Software Developer, Cyber Security Analyst, AI/ML Engineer) and 23 IT courses.
* Career goal chosen at sign-up is shown on the dashboard and used for the skill-gap analysis (change it in Profile).
* **Videos:** every lesson has its own video (under 1 minute) with **spoken audio narration** (your browser's voice reads the lesson
  while the video plays). No skipping or speed-up; the next video starts automatically.
* **Notes:** detailed notes per topic with a memory tip and a "Listen" button that reads everything aloud.
* **Assessment:** 15 questions, 5 minutes, pass mark 60%. Copy / paste / right-click / PrintScreen / Win+Shift+S / Ctrl+P show a floating
  warning; after 3 violations the quiz is submitted automatically. (A website can detect these keys but cannot technically block
  screenshots taken outside the browser.)
* **Adaptive Learning Path:** appears **only after a failed assessment**. AI ranks your weak topics, shows exactly where you went wrong,
  gives a new memory tip per topic and a checkpoint. Passing the checkpoint (70%) unlocks the retake – you do not repeat the same videos/notes.
* Skill-gap analysis, sequential roadmap, automatic progress tracking, PDF certificate, admin panel (users, careers, skills, courses,
  videos + narration script, notes, questions, progress, results).

## Replacing a video
Put an MP4 in `backend/static/videos/` and in **Admin → Video Lessons** set URL `/static/videos/yourfile.mp4` and the narration script.

## Troubleshooting
* *"Node.js / npm was not found"* → install Node.js LTS, restart PyCharm, press Run again.
* No sound in videos → turn up the volume and use Chrome or Edge (they include built-in voices).
