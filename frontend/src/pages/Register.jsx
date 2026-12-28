
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const EDU = [
  'BCA', 'MCA', 'B.Tech', 'M.Tech',
  'B.Sc', 'M.Sc', 'BBA', 'MBA', 'Other'
]

const STATUS = [
  'Student',
  'Fresher',
  'Working Professional'
]

export default function Register() {
  const { register } = useAuth()
  const nav = useNavigate()

  const [careers, setCareers] = useState([])

  const [f, setF] = useState({
    full_name: '',
    email: '',
    password: '',
    education: '',
    status: '',
    career_id: ''
  })

  const [errors, setErrors] = useState({})
  const [serverErr, setServerErr] = useState('')
  const [showRules, setShowRules] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/careers')
      .then((d) => setCareers(d.careers))
      .catch(() =>
        setServerErr('Cannot reach the server. Make sure it is running.')
      )
  }, [])

  const rules = [
    ['At least 8 characters', f.password.length >= 8],
    ['One uppercase letter', /[A-Z]/.test(f.password)],
    ['One lowercase letter', /[a-z]/.test(f.password)],
    ['One number', /\d/.test(f.password)]
  ]

  const validate = (v) => {
    const e = {}

    if (!v.full_name.trim()) {
      e.full_name = 'Full name is required'
    } else if (!/^[A-Za-z][A-Za-z .'-]*$/.test(v.full_name.trim())) {
      e.full_name = 'Enter a valid name (letters only)'
    }

    if (!v.email.trim()) {
      e.email = 'Email is required'
    } else if (!/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/.test(v.email.trim())) {
      e.email = 'Enter a valid email address'
    }

    if (!v.password) {
      e.password = 'Password is required'
    } else if (rules.some((r) => !r[1])) {
      e.password = 'Password does not meet all the requirements'
    }

    if (!v.education) {
      e.education = 'Please select your education'
    }

    if (!v.status) {
      e.status = 'Please select your current status'
    }

    if (!v.career_id) {
      e.career_id = 'Please select your career goal'
    }

    return e
  }

  const set = (k) => (e) => {
    const nf = {
      ...f,
      [k]: e.target.value
    }

    setF(nf)

    if (errors[k]) {
      setErrors(validate(nf))
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setServerErr('')

    const v = validate(f)
    setErrors(v)

    if (Object.keys(v).length) return

    setBusy(true)

    try {
      await register({
        ...f,
        experience: 'Beginner',
        career_id: Number(f.career_id)
      })

      nav('/skill-gap')
    } catch (x) {
      setServerErr(x.message)
    } finally {
      setBusy(false)
    }
  }

  const Err = ({ k }) =>
    errors[k] ? (
      <div className="field-err">{errors[k]}</div>
    ) : null

  return (
    <div className="auth-wrap">
      <div className="auth-card">

        <h2 className="fw-bold">Create your account</h2>

        <p className="text-muted">
          Choose your career goal and we will personalise your roadmap.
        </p>

        {serverErr && (
          <div className="alert-sp err mb-3">
            {serverErr}
          </div>
        )}

        <form
          onSubmit={submit}
          className="row g-3"
          noValidate
          autoComplete="off"
        >

          <div className="col-12">
            <label className="form-label">Full name</label>
            <input
              className={`form-control ${errors.full_name ? 'is-invalid' : ''}`}
              value={f.full_name}
              onChange={set('full_name')}
            />
            <Err k="full_name" />
          </div>

          <div className="col-12">
            <label className="form-label">Email</label>
            <input
              className={`form-control ${errors.email ? 'is-invalid' : ''}`}
              type="email"
              value={f.email}
              onChange={set('email')}
            />
            <Err k="email" />
          </div>

          <div className="col-12 position-relative">
            <label className="form-label">Password</label>

            <input
              className={`form-control ${errors.password ? 'is-invalid' : ''}`}
              type="password"
              autoComplete="new-password"
              value={f.password}
              onChange={set('password')}
              onFocus={() => setShowRules(true)}
              onBlur={() => setShowRules(false)}
            />

            {showRules && (
              <div className="pw-pop">
                <b className="small">Password must have:</b>

                {rules.map(([t, ok]) => (
                  <div
                    key={t}
                    className={`pw-rule ${ok ? 'ok' : ''}`}
                  >
                    {ok ? '✓' : '•'} {t}
                  </div>
                ))}
              </div>
            )}

            <Err k="password" />
          </div>

          <div className="col-md-6">
            <label className="form-label">Education</label>

            <select
              className={`form-select ${errors.education ? 'is-invalid' : ''}`}
              value={f.education}
              onChange={set('education')}
            >
              <option value="">Select education</option>

              {EDU.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>

            <Err k="education" />
          </div>

          <div className="col-md-6">
            <label className="form-label">Current status</label>

            <select
              className={`form-select ${errors.status ? 'is-invalid' : ''}`}
              value={f.status}
              onChange={set('status')}
            >
              <option value="">Select status</option>

              {STATUS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>

            <Err k="status" />
          </div>

          <div className="col-12">
            <label className="form-label">Desired career goal</label>

            <select
              className={`form-select ${errors.career_id ? 'is-invalid' : ''}`}
              value={f.career_id}
              onChange={set('career_id')}
            >
              <option value="">Select career</option>

              {careers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <Err k="career_id" />
          </div>

          <div className="col-12">
            <button
              className="btn-sp w-100"
              disabled={busy}
            >
              <UserPlus size={18} />
              {busy ? 'Creating…' : 'Sign Up'}
            </button>
          </div>

        </form>

        <p className="text-center mt-4 mb-0">
          Already registered?{' '}
          <Link to="/login" className="fw-bold">
            Login
          </Link>
        </p>

      </div>
    </div>
  )
}
