import { useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { CheckCircle2, ArrowRight, Wallet, TrendingUp } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'

const LEVEL = ['', 'Beginner', 'Intermediate', 'Advanced']

export default function CareerDetail() {
  const { slug } = useParams()
  const { user } = useAuth()
  const nav = useNavigate()
  const [c, setC] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api(`/careers/${slug}`).then((d) => setC(d.career)).catch((e) => setErr(e.message)) }, [slug])
  if (err) return <div className="page container"><div className="alert-sp err">{err}</div></div>
  if (!c) return <div className="page-loader"><div className="spinner" /></div>
  const start = () => nav(user ? '/skill-gap' : '/register')
  return (
    <div className="page"><div className="container">
      <Link to="/#careers" className="small fw-bold">← All careers</Link>
      <div className="welcome mt-3 mb-4"><h1 className="fw-bold">{c.name}</h1><p className="opacity-75 mb-3">{c.description}</p>
        <button className="btn-sp btn-light-sp" onClick={start}>Analyse my skills for this career <ArrowRight size={17} /></button></div>
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card-sp mb-4"><h4>Career overview</h4><p className="text-muted mb-0">{c.overview}</p></div>
          <div className="card-sp"><h4 className="mb-3">Learning path</h4>
            {c.courses.map((co, i) => (<div key={co.id} className="d-flex gap-3 mb-3"><div className="step n" style={{ all: 'unset' }}><span className="pill current">{i + 1}</span></div>
              <div><div className="fw-bold">{co.title}</div><div className="small text-muted">{co.description}</div></div></div>))}
          </div></div>
        <div className="col-lg-4">
          <div className="card-sp mb-4"><div className="d-flex gap-2 mb-2"><Wallet size={20} color="#7c3aed" /><b>{c.salary}</b></div><div className="d-flex gap-2"><TrendingUp size={20} color="#7c3aed" /><b>Demand: {c.demand}</b></div></div>
          <div className="card-sp"><h5 className="mb-3">Required skills</h5>
            {c.skills.map((s) => (<div key={s.skill_id} className="d-flex justify-content-between align-items-center mb-2"><span><CheckCircle2 size={16} color="#7c3aed" /> {s.name}</span><span className="tag m-0">{LEVEL[s.required_level]}</span></div>))}
          </div></div>
      </div>
    </div></div>
  )
}
