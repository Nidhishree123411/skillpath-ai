
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Lock,
  CheckCircle2,
  PlayCircle,
  Rocket,
  Award
} from 'lucide-react'

import { api, downloadCertificate } from '../services/api'
import ProgressBar from '../components/ProgressBar'

export default function Roadmap() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    api('/dashboard')
      .then((data) => {
        const activeCareer =
          data.careers?.find((career) => career.active) ||
          data.careers?.[0]

        if (!activeCareer) {
          setD({
            career_name: '',
            user_career_id: null,
            items: [],
            progress: 0,
            certificate_id: null
          })
          return
        }

        setD({
          career_name: activeCareer.career_name,
          user_career_id: activeCareer.user_career_id,
          items: activeCareer.items || [],
          progress: activeCareer.progress || 0,
          certificate_id:
            activeCareer.certificates?.[0]?.id || null
        })
      })
      .catch((e) => setErr(e.message))
  }, [])

  if (err) {
    return (
      <div className="page container">
        <div className="alert-sp err">{err}</div>
      </div>
    )
  }

  if (!d) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    )
  }

  if (!d.items.length) {
    return (
      <div className="page">
        <div className="container text-center">
          <div
            className="card-sp mx-auto"
            style={{ maxWidth: 520 }}
          >
            <h3>No roadmap yet</h3>

            <p className="text-muted">
              Select a career and complete your skill gap analysis
              to build your personalized roadmap.
            </p>

            <Link to="/skill-gap" className="btn-sp">
              Analyse my skills
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const done = d.items.filter(
    (i) => i.status === 'completed'
  ).length

  const allDone = done === d.items.length

  const getCourseUrl = (courseId) => {
    const base = `/learn/${courseId}`

    return d.user_career_id
      ? `${base}?user_career_id=${encodeURIComponent(d.user_career_id)}`
      : base
  }

  return (
    <div className="page">
      <div
        className="container"
        style={{ maxWidth: 860 }}
      >
        <h2 className="fw-bold">
          My Roadmap – {d.career_name}
        </h2>

        <p className="text-muted">
          Complete each course and pass its assessment
          to unlock the next one.
        </p>

        <div className="card-sp mb-4">
          <ProgressBar
            value={d.progress}
            label={`Overall progress · ${done} of ${d.items.length} courses completed`}
          />
        </div>

        <div className="timeline">
          {d.items.map((i, n) => (
            <div
              key={i.course_id}
              className={`t-item ${i.status}`}
            >
              <div className="t-dot">
                {i.status === 'completed' ? (
                  <CheckCircle2 />
                ) : i.status === 'locked' ? (
                  <Lock size={20} />
                ) : (
                  n + 1
                )}
              </div>

              <div className="card-sp">
                <div className="d-flex flex-wrap justify-content-between gap-2">
                  <h5 className="mb-1">{i.title}</h5>

                  <span className={`pill ${i.status}`}>
                    {i.status === 'current'
                      ? 'Current'
                      : i.status === 'completed'
                      ? 'Completed'
                      : 'Locked'}
                  </span>
                </div>

                <p className="text-muted small mb-2">
                  {i.description}
                </p>

                {i.status !== 'locked' && (
                  <ProgressBar value={i.progress} />
                )}

                <div className="d-flex flex-wrap justify-content-between align-items-center mt-2 gap-2">
                  <span className="small text-muted">
                    {i.lessons_done}/{i.lessons_total} videos
                    {i.best_score != null &&
                      ` · best score ${Math.round(i.best_score)}%`}
                  </span>

                  {i.status === 'locked' ? (
                    <span className="small fw-semibold text-muted">
                      Pass the previous assessment to unlock
                    </span>
                  ) : (
                    <Link
                      to={getCourseUrl(i.course_id)}
                      className="btn-sp sm"
                    >
                      <PlayCircle size={16} />
                      {' '}
                      {i.status === 'completed'
                        ? 'Review'
                        : i.progress > 0
                        ? 'Continue'
                        : 'Start'} course
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}

          <div
            className={`t-item ${
              allDone ? 'completed' : 'locked'
            }`}
          >
            <div className="t-dot">
              {allDone ? <Rocket /> : <Lock size={20} />}
            </div>

            <div className="card-sp">
              <h5>Job Ready 🚀</h5>

              <p className="text-muted small mb-2">
                {allDone
                  ? 'Congratulations! You completed every course in your roadmap.'
                  : 'Finish all courses to become job-ready and earn your certificate.'}
              </p>

              {allDone && d.certificate_id && (
                <button
                  className="btn-sp sm"
                  onClick={() =>
                    downloadCertificate(d.certificate_id)
                  }
                >
                  <Award size={16} />
                  {' '}Download certificate
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
