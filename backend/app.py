
"""SkillPath AI - Flask application entry point. Run: python app.py"""

import os
from flask import Flask, jsonify, send_from_directory
from werkzeug.exceptions import HTTPException
import database


def create_app():
    # Initialize database tables and starter data on startup
    database.init_db()

    app = Flask(__name__, static_folder="static", static_url_path="/static")

    # Demo password-reset signing key.
    # Set SKILLPATH_SECRET_KEY in the environment before production use.
    app.config["SECRET_KEY"] = os.environ.get(
        "SKILLPATH_SECRET_KEY",
        "skillpath-ai-demo-reset-key-change-before-production"
    )

    app.teardown_appcontext(database.close_db)

    from routes.auth_routes import bp as auth_bp
    from routes.career_routes import bp as career_bp
    from routes.learning_routes import bp as learning_bp
    from routes.admin_routes import bp as admin_bp

    for bp in (auth_bp, career_bp, learning_bp, admin_bp):
        app.register_blueprint(bp)

    @app.after_request
    def cors(resp):
        resp.headers["Access-Control-Allow-Origin"] = "*"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        return resp

    @app.errorhandler(HTTPException)
    def http_error(e):
        return jsonify(error=e.description), e.code

    @app.get("/api/health")
    def health():
        return jsonify(status="ok")

    # Serve the built React app.
    dist = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "frontend",
        "dist"
    )

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def spa(path):
        if path.startswith("api/"):
            return jsonify(error="Not found"), 404

        if path and os.path.isfile(os.path.join(dist, path)):
            return send_from_directory(dist, path)

        if os.path.isfile(os.path.join(dist, "index.html")):
            return send_from_directory(dist, "index.html")

        return "Frontend not built yet. Run run.py from the project root.", 503

    return app


if __name__ == "__main__":
    import sys
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    import run
    run.main()
