
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PieChart, Pie, Cell, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid
} from 'recharts'
import {
  Target, CheckCircle2, Clock, Award, PlayCircle,
  Video, FileText, ClipboardCheck, ArrowRight,
  MessageCircle, Lightbulb, LockKeyhole
} from 'lucide-react'
import { api, downloadCertificate } from '../services/api'
import { useAuth } from '../context/AuthContext'
import ProgressBar from '../components/ProgressBar'

// Build a course link using the correct career journey.
const getLearningUrl = (courseId, userCareerId) => {
  if (!courseId) return '/roadmap'

  const base = `/learn/${courseId}`

  return userCareerId
    ? `${base}?user_career_id=${encodeURIComponent(userCareerId)}`
    : base
}

export default function Dashboard() {
  const { user } = useAuth()

  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  const [selectedCareerIds, setSelectedCareerIds] = useState([])

  useEffect(() => {
    api('/dashboard')
      .then((data) => {
        setD(data)

        setSelectedCareerIds(
          (data.careers || []).map((career) =>
            Number(career.user_career_id)
          )
        )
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

  const a = d.analysis
  const careers = d.careers || []

  const firstName = user?.full_name
    ? user.full_name.split(' ')[0]
    : 'Learner'

  const donut = [
    { v: d.progress },
    { v: 100 - d.progress }
  ]

  const bars = (d.items || []).map((i, n) => ({
    name: `${n + 1}`,
    title: i.title,
    score: Math.round(i.best_score || 0)
  }))

  const allCertificates = careers.length
    ? careers.flatMap((career) => career.certificates || [])
    : d.certificates || []

  const launchpadCareers = careers.filter(
    (career) =>
      Number(career.progress) >= 100 &&
      (career.certificates || []).length > 0
  )

  return (
    <div className="page">
      <div className="container">

        {/* Welcome section */}
        <div className="welcome mb-4">
          <div className="row align-items-center g-3">
            <div className="col-md-8">
              <h2 className="fw-bold">
                Welcome back, {firstName}! 👋
              </h2>

              <p className="opacity-75 mb-3">
                {careers.length > 0
                  ? `You have selected ${careers.length} career path${careers.length > 1 ? 's' : ''}. Continue learning and build your skills.`
                  : d.user?.career_name
                    ? <>Career goal: <b>{d.user.career_name}</b></>
                    : 'Choose a career goal to get your personalized roadmap.'
                }
              </p>

              {d.current ? (
                <Link
                  to={getLearningUrl(
                    d.current.course_id,
                    d.active_user_career_id
                  )}
                  className="btn-sp btn-light-sp"
                >
                  <PlayCircle size={18} />
                  Continue: {d.current.title}
                </Link>
              ) : (
                <Link
                  to={d.items?.length ? '/roadmap' : '/skill-gap'}
                  className="btn-sp btn-light-sp"
                >
                  {d.items?.length ? 'View roadmap' : 'Analyse my skills'}
                  <ArrowRight size={17} />
                </Link>
              )}
            </div>

            <div className="col-md-4 text-md-end">
              <div className="display-4 fw-bold">{d.progress}%</div>
              <div className="opacity-75">overall roadmap progress</div>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div className="row g-3 mb-4">
          {[
            [Target, a ? `${a.gap_percentage}%` : '–', 'Skill gap'],
            [CheckCircle2, d.completed, 'Completed courses'],
            [Clock, d.pending, 'Pending courses'],
            [Award, allCertificates.length, 'Certificates']
          ].map(([I, n, l]) => (
            <div className="col-6 col-lg-3" key={l}>
              <div className="card-sp stat-card">
                <div className="icon-box">
                  <I size={22} />
                </div>
                <div>
                  <div className="num">{n}</div>
                  <div className="lbl">{l}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="row g-4">

          {/* Roadmap progress */}
          <div className="col-lg-4">
            <div className="card-sp text-center">
              <h5>Roadmap progress</h5>

              <div style={{ height: 200, position: 'relative' }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={donut}
                      dataKey="v"
                      innerRadius={62}
                      outerRadius={85}
                      startAngle={90}
                      endAngle={-270}
                      stroke="none"
                    >
                      <Cell fill="#7c3aed" />
                      <Cell fill="#ede9fe" />
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>

                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '2rem',
                    fontWeight: 800
                  }}
                >
                  {d.progress}%
                </div>
              </div>

              <div className="d-flex justify-content-center gap-4 small text-muted fw-semibold">
                <span><Video size={14} /> {d.stats.videos} videos</span>
                <span><FileText size={14} /> {d.stats.notes} notes</span>
                <span><ClipboardCheck size={14} /> {d.stats.assessments} tests</span>
              </div>
            </div>
          </div>

          {/* Skill gap summary */}
          <div className="col-lg-8">
            <div className="card-sp">
              <div className="d-flex justify-content-between">
                <h5>Skill gap summary</h5>
                <Link to="/skill-gap" className="small fw-bold">
                  Re-analyse
                </Link>
              </div>

              {a ? (
                <>
                  <ProgressBar
                    value={a.readiness_percentage}
                    label={`Career readiness for ${a.career_name}`}
                  />

                  <div className="mt-3">
                    <b className="small">Known: </b>
                    {a.known.map((s) => (
                      <span key={s} className="pill known me-1">{s}</span>
                    ))}
                    {!a.known.length && (
                      <span className="text-muted small">none yet</span>
                    )}
                  </div>

                  <div className="mt-2">
                    <b className="small">Improve: </b>
                    {a.improve.map((s) => (
                      <span key={s} className="pill improve me-1">{s}</span>
                    ))}
                    {!a.improve.length && (
                      <span className="text-muted small">none</span>
                    )}
                  </div>

                  <div className="mt-2">
                    <b className="small">Missing: </b>
                    {a.missing.map((s) => (
                      <span key={s} className="pill missing me-1">{s}</span>
                    ))}
                    {!a.missing.length && (
                      <span className="text-muted small">none</span>
                    )}
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-muted">
                    You have not analysed your skills yet.
                  </p>
                  <Link to="/skill-gap" className="btn-sp sm">
                    Start skill gap analysis
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* All selected career paths */}
          <div className="col-12">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">My Selected Career Paths</h5>

              <Link to="/career-paths" className="small fw-bold">
                Explore careers →
              </Link>
            </div>

            {careers.length === 0 ? (
              <div className="card-sp">
                <p className="text-muted mb-0">
                  No career paths selected yet. Choose a career to get started.
                </p>
              </div>
            ) : (
              <div className="row g-4">
                {careers.map((career) => (
                  <div className="col-12" key={career.user_career_id}>
                    <div className="card-sp">

                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
                        <div>
                          <h5 className="mb-1">
                            {career.career_name}

                            {career.active && (
                              <span className="pill completed ms-2">
                                Active
                              </span>
                            )}
                          </h5>

                          <div className="small text-muted">
                            {career.completed} completed · {career.pending} pending
                          </div>
                        </div>

                        <div className="text-end">
                          <div className="fw-bold fs-4">
                            {career.progress}%
                          </div>
                          <div className="small text-muted">
                            Career progress
                          </div>
                        </div>
                      </div>

                      <ProgressBar
                        value={career.progress}
                        label="Learning progress"
                      />

                      <div className="d-flex justify-content-between align-items-center mt-4 mb-2">
                        <b>Courses in this career</b>

                        {career.current && (
                          <Link
                            to={getLearningUrl(
                              career.current.course_id,
                              career.user_career_id
                            )}
                            className="btn-sp sm"
                          >
                            <PlayCircle size={16} />
                            Continue learning
                          </Link>
                        )}
                      </div>

                      {career.items.length === 0 ? (
                        <p className="text-muted">
                          No courses added to this roadmap yet.
                        </p>
                      ) : (
                        career.items.map((item, index) => (
                          <div
                            key={item.course_id}
                            className="d-flex flex-wrap align-items-center justify-content-between gap-2 py-2 border-bottom"
                          >
                            <span className="fw-semibold">
                              {index + 1}. {item.title}
                            </span>

                            <span className={`pill ${item.status}`}>
                              {item.status}
                            </span>
                          </div>
                        ))
                      )}

                      {career.certificates?.length > 0 && (
                        <div className="mt-3">
                          <b className="small">Certificates</b>

                          {career.certificates.map((certificate) => (
                            <div
                              key={certificate.id}
                              className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-2"
                            >
                              <span className="small">
                                {certificate.career_name} – {certificate.cert_code}
                              </span>

                              <button
                                className="btn-sp sm"
                                onClick={() =>
                                  downloadCertificate(
                                    certificate.id,
                                    certificate.cert_code
                                  )
                                }
                              >
                                Download PDF
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Career Launchpad */}
          <div className="col-12">
            <div className="card-sp">
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                  <h5 className="mb-1">Career Launchpad</h5>
                  <p className="text-muted small mb-0">
                    Take the next step after completing your learning roadmap.
                  </p>
                </div>

                <span className="pill completed">Post-certificate features</span>
              </div>

              {launchpadCareers.length > 0 ? (
                <div className="row g-3">
                  {launchpadCareers.map((career) => (
                    <div className="col-12" key={career.user_career_id}>
                      <div className="border rounded-3 p-3">
                        <div className="fw-bold mb-1">
                          {career.career_name}
                        </div>

                        <div className="small text-muted mb-3">
                          Roadmap completed and certificate earned. Your career
                          preparation features are now available.
                        </div>

                        <div className="row g-3">
                          <div className="col-md-6">
                            <div className="h-100 rounded-3 p-3 bg-light">
                              <div className="d-flex align-items-center gap-2 mb-2">
                                <MessageCircle size={20} />
                                <b>Interview Preparation</b>
                              </div>

                              <p className="small text-muted">
                                Practise technical and HR questions related to
                                {` ${career.career_name}`} and prepare for interviews.
                              </p>

                              <Link
                                to={`/interview-preparation/${career.user_career_id}`}
                                className="btn-sp sm"
                              >
                                Start preparation <ArrowRight size={15} />
                              </Link>
                            </div>
                          </div>

                          <div className="col-md-6">
                            <div className="h-100 rounded-3 p-3 bg-light">
                              <div className="d-flex align-items-center gap-2 mb-2">
                                <Lightbulb size={20} />
                                <b>Real-World Project Suggestions</b>
                              </div>

                              <p className="small text-muted">
                                Explore practical project ideas, required tools,
                                objectives and implementation steps for
                                {` ${career.career_name}`}.
                              </p>

                              <Link
                                to={`/project-suggestions/${career.user_career_id}`}
                                className="btn-sp sm"
                              >
                                Explore projects <ArrowRight size={15} />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-3 p-3 bg-light">
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <LockKeyhole size={19} />
                    <b>Career Launchpad is locked</b>
                  </div>

                  <p className="small text-muted mb-0">
                    Complete all courses in a career roadmap and earn its
                    certificate to unlock Interview Preparation and Real-World
                    Project Suggestions.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Assessment results for active career */}
          <div className="col-lg-5">
            <div className="card-sp">
              <h5>Assessment results</h5>

              {bars.some((b) => b.score) ? (
                <div style={{ height: 180 }}>
                  <ResponsiveContainer>
                    <BarChart data={bars}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis dataKey="name" />
                      <YAxis domain={[0, 100]} />
                      <Tooltip
                        formatter={(v) => `${v}%`}
                        labelFormatter={(l, p) => p[0]?.payload.title}
                      />
                      <Bar
                        dataKey="score"
                        fill="#7c3aed"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-muted">
                  No assessments taken yet.
                </p>
              )}

              {(d.results || []).slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  className="d-flex justify-content-between small py-1"
                >
                  <span>{r.course_title}</span>
                  <span className={`pill ${r.passed ? 'completed' : 'missing'}`}>
                    {r.score}/{r.total} · {r.passed ? 'Passed' : 'Failed'}
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}
