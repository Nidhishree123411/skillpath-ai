"""SkillPath AI - ONE-CLICK LAUNCHER.
In PyCharm: right-click this file -> Run 'run'   (or press the green Run button).

What it does automatically:
  1. installs missing Python packages
  2. creates the SQLite database (first run only)
  3. installs frontend packages and builds the React app (first run, or after you change frontend code)
  4. starts the server and opens your browser at http://127.0.0.1:5000
Requirement: Python 3.9+ and Node.js 18+ (https://nodejs.org) must be installed."""
import importlib
import os
import shutil
import subprocess
import sys
import threading
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.join(ROOT, "backend")
FRONTEND = os.path.join(ROOT, "frontend")
DIST = os.path.join(FRONTEND, "dist", "index.html")
URL = "http://127.0.0.1:5000"


def say(msg):
    print(f"\n=== {msg}", flush=True)


def ensure_python_packages():
    needed = {"flask": "Flask", "jwt": "PyJWT", "sklearn": "scikit-learn", "pandas": "pandas", "numpy": "numpy", "reportlab": "reportlab"}
    missing = []
    for mod, pkg in needed.items():
        try:
            importlib.import_module(mod)
        except ImportError:
            missing.append(pkg)
    if missing:
        say(f"Installing Python packages: {', '.join(missing)} (first run only, may take a few minutes)")
        subprocess.check_call([sys.executable, "-m", "pip", "install", *missing])
        importlib.invalidate_caches()


def newest_mtime(*paths):
    latest = 0
    for p in paths:
        if os.path.isfile(p):
            latest = max(latest, os.path.getmtime(p))
        for base, dirs, files in os.walk(p):
            dirs[:] = [d for d in dirs if d not in ("node_modules", "dist")]
            for f in files:
                latest = max(latest, os.path.getmtime(os.path.join(base, f)))
    return latest


def vite_ready():
    """Check that both Vite and Three.js are installed."""
    bin_dir = os.path.join(FRONTEND, "node_modules", ".bin")

    vite_installed = (
        os.path.exists(os.path.join(bin_dir, "vite.cmd")) or
        os.path.exists(os.path.join(bin_dir, "vite"))
    )

    three_installed = os.path.isdir(
        os.path.join(FRONTEND, "node_modules", "three")
    )

    return vite_installed and three_installed


def npm_install(npm):
    say("Installing frontend packages (first run only, 1-3 minutes)")
    env = dict(os.environ, NODE_ENV="development")          # make sure build tools are installed too
    subprocess.check_call([npm, "install", "--include=dev", "--no-audit", "--no-fund"], cwd=FRONTEND, env=env)


def ensure_frontend_build():
    needs_build = not os.path.exists(DIST) or os.path.getmtime(DIST) < newest_mtime(
        os.path.join(FRONTEND, "src"), os.path.join(FRONTEND, "package.json"), os.path.join(FRONTEND, "index.html"))
    if not needs_build:
        return
    npm = shutil.which("npm")
    if not npm:
        print("\nERROR: Node.js / npm was not found.\nInstall Node.js LTS from https://nodejs.org , restart PyCharm, then press Run again.")
        sys.exit(1)
    try:
        if not vite_ready():
            npm_install(npm)
        say("Building the React frontend")
        subprocess.check_call([npm, "run", "build"], cwd=FRONTEND, env=dict(os.environ, NODE_ENV="development"))
    except subprocess.CalledProcessError:
        print("\nFrontend build failed. Fixing automatically: removing node_modules and reinstalling once...", flush=True)
        shutil.rmtree(os.path.join(FRONTEND, "node_modules"), ignore_errors=True)
        try:
            npm_install(npm)
            subprocess.check_call([npm, "run", "build"], cwd=FRONTEND, env=dict(os.environ, NODE_ENV="development"))
        except subprocess.CalledProcessError:
            print("\nERROR: the frontend could not be built. Check your internet connection (npm must download packages),"
                  "\nthen press Run again. If it still fails, open the PyCharm Terminal and run:"
                  "\n    cd frontend\n    npm install --include=dev\n    npm run build")
            sys.exit(1)


def main():
    ensure_python_packages()
    sys.path.insert(0, BACKEND)
    os.chdir(BACKEND)
    import database
    first_time = not os.path.exists(database.DB_PATH)
    database.init_db()          # creates the database on first run; your data is kept on every later run
    if first_time:
        say("Database created with 6 careers, 23 courses, 69 videos and 345 questions")
    print(f"Database file (all users and progress are stored here): {database.DB_PATH}", flush=True)
    ensure_frontend_build()
    from app import create_app
    say("SkillPath AI is running - click this link to open it:")
    print(f"\n        {URL}\n", flush=True)
    print("Student login: create an account on the Sign Up page.", flush=True)
    print("Admin login:   use the SAME login page ->  admin@skillpath.com  /  Admin@123", flush=True)
    print("Press the red Stop button in PyCharm to quit.\n", flush=True)
    threading.Timer(1.5, lambda: webbrowser.open(URL)).start()
    create_app().run(host="127.0.0.1", port=5000, debug=False, threaded=True)


if __name__ == "__main__":
    main()
