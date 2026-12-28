"""Machine-learning / data-analysis helpers (scikit-learn, pandas, NumPy)."""
import re
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

LEVEL_WORDS = {"basic": 1, "beginner": 1, "elementary": 1, "intermediate": 2, "good": 2,
               "advanced": 3, "expert": 3, "proficient": 3}


def match_skills(text, skill_names, threshold=0.4):
    """Map free text like 'ms excel, basic python' to canonical skills using
    TF-IDF character n-grams + cosine similarity. Returns {skill_name: level}."""
    tokens = []
    for raw in re.split(r"[,;\n]+", text or ""):
        tok, level = raw.strip().lower(), 2
        for word, lv in LEVEL_WORDS.items():
            if re.search(rf"\b{word}\b", tok):
                level = lv
                tok = re.sub(rf"\b{word}\b", "", tok)
        tok = re.sub(r"\s+", " ", tok).strip()
        if tok:
            tokens.append((tok, level))
    if not tokens or not skill_names:
        return {}
    names = [s.lower() for s in skill_names]
    vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 4)).fit(names + [t for t, _ in tokens])
    sim = cosine_similarity(vec.transform([t for t, _ in tokens]), vec.transform(names))
    found = {}
    for i, (_, level) in enumerate(tokens):
        j = int(sim[i].argmax())
        if sim[i, j] >= threshold:
            found[skill_names[j]] = max(level, found.get(skill_names[j], 0))
    return found


def analyze(requirements, user_levels):
    """Skill-gap analysis from real input.
    requirements: [{skill_id, name, required_level, position}], user_levels: {skill_id: 0-3}"""
    df = pd.DataFrame(requirements)
    if df.empty:
        return {"skills": [], "known": [], "improve": [], "missing": [], "gap_percentage": 0,
                "readiness_percentage": 100, "recommended": []}
    df["level"] = df["skill_id"].map(user_levels).fillna(0).astype(int)
    df["score"] = np.minimum(df["level"] / df["required_level"], 1.0)
    df["status"] = np.where(df["level"] >= df["required_level"], "known",
                            np.where(df["level"] > 0, "improve", "missing"))
    readiness = round(float(df["score"].mean() * 100), 1)
    df["score"] = (df["score"] * 100).round(0).astype(int)
    df = df.sort_values("position")
    order = {"missing": 0, "improve": 1}
    rec = df[df["status"] != "known"].assign(o=lambda d: d["status"].map(order)).sort_values(["o", "position"])
    return {
        "skills": df.to_dict("records"),
        "known": df[df.status == "known"]["name"].tolist(),
        "improve": df[df.status == "improve"]["name"].tolist(),
        "missing": df[df.status == "missing"]["name"].tolist(),
        "gap_percentage": round(100 - readiness, 1),
        "readiness_percentage": readiness,
        "recommended": rec["name"].tolist(),
    }


def recommend_careers(careers, requirements, levels, interest=""):
    """Rank careers: 70% cosine similarity of skill vectors + 30% TF-IDF similarity to interests."""
    if not careers:
        return []
    skill_ids = sorted({r["skill_id"] for r in requirements})
    idx = {s: i for i, s in enumerate(skill_ids)}
    M = np.zeros((len(careers), max(len(skill_ids), 1)))
    for ci, c in enumerate(careers):
        for r in requirements:
            if r["career_id"] == c["id"]:
                M[ci, idx[r["skill_id"]]] = r["required_level"]
    u = np.zeros((1, M.shape[1]))
    for sid, lv in levels.items():
        if sid in idx:
            u[0, idx[sid]] = lv
    skill_sim = cosine_similarity(u, M)[0] if u.any() else np.zeros(len(careers))
    text_sim = np.zeros(len(careers))
    if (interest or "").strip():
        try:
            docs = [f"{c['name']} {c.get('description') or ''}" for c in careers]
            vec = TfidfVectorizer(stop_words="english").fit(docs + [interest])
            text_sim = cosine_similarity(vec.transform([interest]), vec.transform(docs))[0]
        except ValueError:
            pass
    score = 0.7 * skill_sim + 0.3 * text_sim
    out = [{"id": c["id"], "name": c["name"], "slug": c["slug"], "match": int(round(score[i] * 100))}
           for i, c in enumerate(careers)]
    return sorted(out, key=lambda x: -x["match"])
