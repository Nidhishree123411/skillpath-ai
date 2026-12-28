
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BriefcaseBusiness, ArrowRight, Search } from 'lucide-react'
import { api } from '../services/api'

export default function Careers() {
  const [careers, setCareers] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    api('/careers')
      .then((data) => {
        if (mounted) {
          setCareers(Array.isArray(data.careers) ? data.careers : [])
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || 'Unable to load careers.')
        }
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    return () => {
      mounted = false
    }
  }, [])

  const filteredCareers = careers.filter((career) =>
    career.name?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="page">
      <div className="container py-4">

        <div className="text-center mb-5">
          <span className="badge bg-primary-subtle text-primary mb-3">
            Explore Opportunities
          </span>

          <h1 className="fw-bold">Explore Careers</h1>

          <p className="text-muted">
            Discover career paths and choose the skills you want to develop.
          </p>
        </div>

        <div className="row justify-content-center mb-4">
          <div className="col-md-6">
            <div className="input-group">
              <span className="input-group-text bg-white">
                <Search size={18} />
              </span>

              <input
                type="text"
                className="form-control"
                placeholder="Search careers..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {loading && (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="text-muted mt-3">Loading careers...</p>
          </div>
        )}

        {!loading && error && (
          <div className="alert alert-danger text-center">
            {error}
          </div>
        )}

        {!loading && !error && filteredCareers.length === 0 && (
          <div className="text-center py-5">
            <BriefcaseBusiness size={42} className="text-muted mb-3" />
            <h5>No careers found</h5>
            <p className="text-muted">
              Try another search.
            </p>
          </div>
        )}

        {!loading && !error && filteredCareers.length > 0 && (
          <div className="row g-4">
            {filteredCareers.map((career) => (
              <div className="col-md-6 col-lg-4" key={career.id}>
                <div className="card h-100 shadow-sm border-0">
                  <div className="card-body p-4 d-flex flex-column">

                    <div className="mb-3">
                      <div
                        className="rounded-3 bg-primary-subtle text-primary d-inline-flex align-items-center justify-content-center"
                        style={{ width: 52, height: 52 }}
                      >
                        <BriefcaseBusiness size={25} />
                      </div>
                    </div>

                    <h5 className="fw-bold">
                      {career.name}
                    </h5>

                    <p className="text-muted small flex-grow-1">
                      Explore the skills, learning roadmap and opportunities
                      available in this career.
                    </p>

                    <Link
                      to={career.slug ? `/careers/${career.slug}` : '/register'}
                      className="btn btn-outline-primary w-100"
                    >
                      Explore Career <ArrowRight size={17} className="ms-2" />
                    </Link>

                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}
