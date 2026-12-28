import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { Target, CheckCircle2, Clock, Award, PlayCircle, Video, FileText, ClipboardCheck, ArrowRight } from 'lucide-react'
import { api, downloadCertificate } from '../services/api'
import { useAuth } from '../context/AuthContext'
import ProgressBar from '../components/ProgressBar'

export default function Dashboard() {
  const { user } = useAuth()
  const [d, setD] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { api('/dashboard').then(setD).catch((e) => setErr(e.message)) }, [])
  if (err) return <div className="page container"><div className="alert-sp err">{err}</div></div>
  if (!d) return <div className="page-loader"><div className="spinner" /></div>
  const a = d.analysis
  const donut = [{ v: d.progress }, { v: 100 - d.progress }]
  const bars = d.items.map((i, n) => ({ name: `${n + 1}`, title: i.title, score: Math.round(i.best_score || 0) }))

  return (
    <div className="page"><div className="container">
      <div className="welcome mb-4"><div className="row align-items-center g-3">
        <div className="col-md-8"><h2 className="fw-bold">Welcome back, {user.full_name.split(' ')[0]}! 👋</h2>
          <p className="opacity-75 mb-3">{d.user.career_name ? <>Career goal: <b>{d.user.career_name}</b></> : 'Choose a career goal to get your personalized roadmap.'}</p>
          {d.current ? <Link to={`/learn/${d.current.course_id}`} className="btn-sp btn-light-sp"><PlayCircle size={18} /> Continue: {d.current.title}</Link>
            : <Link to={d.items.length ? '/roadmap' : '/skill-gap'} className="btn-sp btn-light-sp">{d.items.length ? 'View roadmap' : 'Analyse my skills'} <ArrowRight size={17} /></Link>}</div>
        <div className="col-md-4 text-md-end"><div className="display-4 fw-bold">{d.progress}%</div><div className="opacity-75">overall roadmap progress</div></div>
      </div></div>

      <div className="row g-3 mb-4">{[[Target, a ? `${a.gap_percentage}%` : '–', 'Skill gap'], [CheckCircle2, d.completed, 'Completed courses'], [Clock, d.pending, 'Pending courses'], [Award, d.certificates.length, 'Certificates']].map(([I, n, l]) => (
        <div className="col-6 col-lg-3" key={l}><div className="card-sp stat-card"><div className="icon-box"><I size={22} /></div><div><div className="num">{n}</div><div className="lbl">{l}</div></div></div></div>))}</div>

      <div className="row g-4">
        <div className="col-lg-4"><div className="card-sp text-center"><h5>Roadmap progress</h5>
          <div style={{ height: 200, position: 'relative' }}><ResponsiveContainer><PieChart><Pie data={donut} dataKey="v" innerRadius={62} outerRadius={85} startAngle={90} endAngle={-270} stroke="none"><Cell fill="#7c3aed" /><Cell fill="#ede9fe" /></Pie></PieChart></ResponsiveContainer>
            <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: '2rem', fontWeight: 800 }}>{d.progress}%</div></div>
          <div className="d-flex justify-content-center gap-4 small text-muted fw-semibold"><span><Video size={14} /> {d.stats.videos} videos</span><span><FileText size={14} /> {d.stats.notes} notes</span><span><ClipboardCheck size={14} /> {d.stats.assessments} tests</span></div></div></div>
        <div className="col-lg-8"><div className="card-sp"><div className="d-flex justify-content-between"><h5>Skill gap summary</h5><Link to="/skill-gap" className="small fw-bold">Re-analyse</Link></div>
          {a ? <><ProgressBar value={a.readiness_percentage} label={`Career readiness for ${a.career_name}`} />
            <div className="mt-3"><b className="small">Known: </b>{a.known.map((s) => <span key={s} className="pill known me-1">{s}</span>)}{!a.known.length && <span className="text-muted small">none yet</span>}</div>
            <div className="mt-2"><b className="small">Improve: </b>{a.improve.map((s) => <span key={s} className="pill improve me-1">{s}</span>)}{!a.improve.length && <span className="text-muted small">none</span>}</div>
            <div className="mt-2"><b className="small">Missing: </b>{a.missing.map((s) => <span key={s} className="pill missing me-1">{s}</span>)}{!a.missing.length && <span className="text-muted small">none</span>}</div></>
            : <div><p className="text-muted">You have not analysed your skills yet.</p><Link to="/skill-gap" className="btn-sp sm">Start skill gap analysis</Link></div>}</div></div>

        <div className="col-lg-7"><div className="card-sp"><div className="d-flex justify-content-between mb-3"><h5 className="mb-0">My Roadmap</h5><Link to="/roadmap" className="small fw-bold">Open roadmap →</Link></div>
          {d.items.length === 0 && <p className="text-muted">No roadmap yet. Run a skill gap analysis to generate one.</p>}
          {d.items.map((i, n) => (<div key={i.course_id} className="d-flex align-items-center justify-content-between py-2 border-bottom"><span className="fw-semibold">{n + 1}. {i.title}</span><span className={`pill ${i.status}`}>{i.status}</span></div>))}</div></div>
        <div className="col-lg-5"><div className="card-sp"><h5>Assessment results</h5>
          {bars.some((b) => b.score) ? <div style={{ height: 180 }}><ResponsiveContainer><BarChart data={bars}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" /><YAxis domain={[0, 100]} /><Tooltip formatter={(v) => `${v}%`} labelFormatter={(l, p) => p[0]?.payload.title} /><Bar dataKey="score" fill="#7c3aed" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="text-muted">No assessments taken yet.</p>}
          {d.results.slice(0, 4).map((r) => (<div key={r.id} className="d-flex justify-content-between small py-1"><span>{r.course_title}</span><span className={`pill ${r.passed ? 'completed' : 'missing'}`}>{r.score}/{r.total} · {r.passed ? 'Passed' : 'Failed'}</span></div>))}</div></div>

        {d.certificates.length > 0 && <div className="col-12"><div className="card-sp"><h5>🎓 Certificates</h5>{d.certificates.map((c) => (
          <div key={c.id} className="d-flex flex-wrap justify-content-between align-items-center gap-2"><span className="fw-semibold">{c.career_name} Learning Path – {c.cert_code}</span><button className="btn-sp sm" onClick={() => downloadCertificate(c.id, c.cert_code)}>Download PDF</button></div>))}</div></div>}
      </div>
    </div></div>
  )
}
