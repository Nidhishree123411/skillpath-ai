
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BriefcaseBusiness, BookOpen, Plus, CheckCircle2 } from 'lucide-react'
import { api } from '../services/api'

export default function MyCareers() {
  const [careers, setCareers] = useState([])
  const [available, setAvailable] = useState([])
  const [selectedCareer, setSelectedCareer] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function loadCareers() {
    setLoading(true)
    setError('')

    try {
      const [myData, availableData] = await Promise.all([
        api('/my-careers'),
        api('/careers/available')
      ])

      const details = await Promise.all(
        (myData.careers || []).map(async (career) => {
          const data = await api(`/careers/${career.career_id}`)
          return { ...career, courses: data.career.courses || [] }
        })
      )

      setCareers(details)
      setAvailable(availableData.careers || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCareers()
  }, [])

  async function addCareer() {
    if (!selectedCareer) {
      setError('Please select a career first.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const result = await api('/my-careers', {
        method: 'POST',
        body: { career_id: Number(selectedCareer) }
      })

      setMessage(result.message)
      setSelectedCareer('')
      await loadCareers()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    )
  }

  return (
    <div className="page">
      <div className="container">

        <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
          <div>
            <h2 className="fw-bold">My Careers</h2>
            <p className="text-muted mb-0">
              View your selected careers, courses and saved skill levels.
            </p>
          </div>
          <Link to="/dashboard" className="btn-sp-outline sm">
            Dashboard
          </Link>
        </div>

        {error && <div className="alert-sp err mb-3">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        <div className="card-sp mb-4">
          <h5 className="fw-bold">
            <Plus size={19} /> Add Another Career
          </h5>

          {available.length > 0 ? (
            <div className="d-flex flex-wrap gap-2 mt-3">
              <select
                className="form-select"
                style={{ maxWidth: 350 }}
                value={selectedCareer}
                onChange={(e) => setSelectedCareer(e.target.value)}
              >
                <option value="">Choose a career</option>
                {available.map((career) => (
                  <option key={career.id} value={career.id}>
                    {career.name}
                  </option>
                ))}
              </select>

              <button
                className="btn-sp sm"
                onClick={addCareer}
                disabled={saving}
              >
                {saving ? 'Adding...' : 'Add Career'}
              </button>
            </div>
          ) : (
            <p className="text-muted mt-2 mb-0">
              You have selected all available careers.
            </p>
          )}
        </div>

        {careers.length === 0 ? (
          <div className="card-sp text-center">
            <BriefcaseBusiness size={35} />
            <h5 className="mt-3">No careers selected yet</h5>
            <p className="text-muted">
              Choose a career to start your learning journey.
            </p>
          </div>
        ) : (
          <div className="row g-4">
            {careers.map((career) => (
              <div className="col-12" key={career.user_career_id}>
                <div className="card-sp">

                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div>
                      <h4 className="fw-bold mb-1">
                        <BriefcaseBusiness
                          size={21}
                          className="me-2"
                        />
                        {career.name}
                      </h4>

                      {career.active === 1 && (
                        <span className="pill completed">
                          <CheckCircle2 size={13} /> Active Career
                        </span>
                      )}
                    </div>

                    <span className="text-muted small">
                      {career.courses.length} courses
                    </span>
                  </div>

                  <hr />

                  <h6 className="fw-bold">Saved Skill Levels</h6>

                  {career.levels.length > 0 ? (
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {career.levels.map((skill) => (
                        <span className="pill known" key={skill.skill_id}>
                          {skill.name}: {
                            ['Beginner', 'Intermediate', 'Advanced'][
                              Math.max(0, Math.min(2, Number(skill.level) - 1))
                            ]
                          }
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted small">
                      No skill levels saved for this career yet.
                    </p>
                  )}

                  <h6 className="fw-bold mt-3">
                    <BookOpen size={17} className="me-2" />
                    Courses
                  </h6>

                  {career.courses.length > 0 ? (
                    <div className="row g-3">
                      {career.courses.map((course, index) => (
                        <div className="col-md-6 col-lg-4" key={course.id}>
                          <div className="border rounded-3 p-3 h-100">
                            <h6 className="fw-semibold">
                              {index + 1}. {course.title}
                            </h6>

                            <p className="text-muted small">
                              {course.description || 'Career learning course'}
                            </p>

                            <Link
                              to={`/learn/${course.id}`}
                              className="btn-sp sm"
                            >
                              View Course
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted">
                      No courses are currently linked to this career.
                    </p>
                  )}

                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
