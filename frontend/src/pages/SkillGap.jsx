
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Legend } from 'recharts'
import { Brain, ArrowRight, Sparkles, Target } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import ProgressBar from '../components/ProgressBar'

const LEVELS = ['Not known', 'Beginner', 'Intermediate', 'Advanced']

export default function SkillGap() {
  const { refresh } = useAuth()
  const [career, setCareer] = useState(null)
  const [req, setReq] = useState([])
  const [levels, setLevels] = useState({})
  const [result, setResult] = useState(null)
  const [recs, setRecs] = useState([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    api('/analysis').then((a) => {
      setCareer(a.career)
      setLevels(a.levels)
      setRecs(a.recommendations)
      if (a.analysis) setResult(a.analysis)

      if (a.career.id) {
        return api(`/careers/${a.career.id}`).then((d) => {
          setReq(d.career.skills)
        })
      }
    }).catch((e) => setErr(e.message))
  }, [])

  const analyse = async () => {
    setBusy(true)
    setErr('')

    try {
      const d = await api('/analysis', {
        method: 'POST',
        body: {
          career_id: career.id,
          skills: req.map((s) => ({
            skill_id: s.skill_id,
            level: levels[s.skill_id] || 0
          }))
        }
      })

      setResult(d.analysis)
      setRecs(d.recommendations)
      refresh()

      setTimeout(() => {
        document.getElementById('result')?.scrollIntoView({
          behavior: 'smooth'
        })
      }, 100)
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <div className="container">
        <h2 className="fw-bold">
          <Brain color="#7c3aed" /> AI Skill Gap Analysis
        </h2>

        <p className="text-muted">
          Rate your current level in each required skill and we will calculate your real gap.
        </p>

        {err && <div className="alert-sp err mb-3">{err}</div>}

        <div className="card-sp mb-4">
          {career && career.id ? (
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div className="d-flex align-items-center gap-3">
                <div className="icon-box mb-0" style={{ margin: 0 }}>
                  <Target size={24} />
                </div>

                <div>
                  <div className="small text-muted fw-semibold">
                    Your career goal
                  </div>
                  <h4 className="mb-0">{career.name}</h4>
                </div>
              </div>

              <Link to="/profile" className="small fw-bold">
                Change career goal
              </Link>
            </div>
          ) : (
            <div className="alert-sp info mb-3">
              Select a career goal in your <Link to="/profile">profile</Link> first.
            </div>
          )}

          {req.map((s) => (
            <div
              key={s.skill_id}
              className="d-flex flex-wrap justify-content-between align-items-center gap-2 py-3 border-top"
            >
              <div>
                <b>{s.name}</b>
                <div className="small text-muted">
                  Required: {LEVELS[s.required_level]}
                </div>
              </div>

              <div className="level-btns">
                {LEVELS.map((l, i) => (
                  <button
                    key={l}
                    type="button"
                    className={(levels[s.skill_id] || 0) === i ? 'on' : ''}
                    onClick={() => setLevels({ ...levels, [s.skill_id]: i })}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
          ))}

          {career && career.id && (
            <button
              className="btn-sp mt-3"
              disabled={busy}
              onClick={analyse}
            >
              <Sparkles size={18} />
              {busy ? 'Analysing…' : 'Analyse Skill Gap & Build Roadmap'}
            </button>
          )}
        </div>

        {result && (
          <div id="result">
            <div className="row g-3 mb-4">
              {[
                ['Skill gap', `${result.gap_percentage}%`],
                ['Readiness', `${result.readiness_percentage}%`],
                ['Skills known', result.known.length],
                ['To learn', result.missing.length + result.improve.length]
              ].map(([l, n]) => (
                <div className="col-6 col-lg-3" key={l}>
                  <div className="card-sp text-center">
                    <div
                      className="display-6 fw-bold"
                      style={{ color: 'var(--p)' }}
                    >
                      {n}
                    </div>
                    <div className="text-muted fw-semibold small">{l}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="row g-4">
              <div className="col-lg-6">
                <div className="card-sp">
                  <h5 className="mb-3">Skill comparison</h5>

                  <div style={{ height: 300 }}>
                    <ResponsiveContainer>
                      <RadarChart
                        data={result.skills.map((s) => ({
                          skill: s.name,
                          You: s.level,
                          Required: s.required_level
                        }))}
                      >
                        <PolarGrid />
                        <PolarAngleAxis
                          dataKey="skill"
                          tick={{ fontSize: 11 }}
                        />
                        <PolarRadiusAxis domain={[0, 3]} tickCount={4} />
                        <Radar
                          name="Required"
                          dataKey="Required"
                          stroke="#c4b5fd"
                          fill="#c4b5fd"
                          fillOpacity={0.35}
                        />
                        <Radar
                          name="You"
                          dataKey="You"
                          stroke="#7c3aed"
                          fill="#7c3aed"
                          fillOpacity={0.5}
                        />
                        <Legend />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="col-lg-6">
                <div className="card-sp">
                  <h5 className="mb-3">Skill progress</h5>

                  {result.skills.map((s) => (
                    <div key={s.skill_id} className="mb-3">
                      <div className="d-flex justify-content-between mb-1">
                        <b className="small">{s.name}</b>
                        <span className={`pill ${s.status}`}>
                          {s.status === 'known'
                            ? 'Known'
                            : s.status === 'improve'
                              ? 'Needs improvement'
                              : 'Missing'}
                        </span>
                      </div>

                      <ProgressBar value={s.score} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="col-lg-6">
                <div className="card-sp">
                  <h5>Recommended skills to learn (in order)</h5>

                  {result.recommended.length ? (
                    result.recommended.map((s, i) => (
                      <div key={s} className="py-1">
                        <span className="pill current me-2">{i + 1}</span>
                        {s}
                      </div>
                    ))
                  ) : (
                    <p className="text-muted mb-0">
                      🎉 You already meet every required skill! Complete the capstone project.
                    </p>
                  )}
                </div>
              </div>

              <div className="col-lg-6">
                <div className="card-sp">
                  <h5>AI career recommendations</h5>

                  {recs.map((r) => (
                    <div key={r.id} className="mb-2">
                      <div className="d-flex justify-content-between small fw-semibold">
                        <span>{r.name}</span>
                        <span>{r.match}% match</span>
                      </div>
                      <ProgressBar value={r.match} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="text-center mt-4">
              <Link to="/roadmap" className="btn-sp">
                View my personalized roadmap <ArrowRight size={18} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
