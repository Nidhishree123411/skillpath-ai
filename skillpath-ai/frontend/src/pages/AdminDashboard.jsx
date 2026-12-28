import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Pencil, Trash2, Plus, LogOut, Users, BookOpen, ClipboardCheck, Award, Layers, Video } from 'lucide-react'
import { api, ADMIN_KEY } from '../services/api'

const LEVELS = [[1, 'Beginner'], [2, 'Intermediate'], [3, 'Advanced']]
// Each tab describes: table columns to display and the form fields (k=key, t=type, src=select source).
const RES = {
  users: { label: 'Users', cols: ['id', 'full_name', 'email', 'education', 'status', 'career_name', 'is_active'], add: false,
    fields: [{ k: 'full_name' }, { k: 'education' }, { k: 'status' }, { k: 'interest' }, { k: 'experience' }, { k: 'career_id', t: 'select', src: 'careers' }, { k: 'is_active', t: 'select', opts: [[1, 'Active'], [0, 'Disabled']] }] },
  careers: { label: 'Careers', cols: ['id', 'name', 'slug', 'salary', 'demand'], add: true,
    fields: [{ k: 'name' }, { k: 'slug' }, { k: 'icon', ph: 'BarChart3 | Globe | Code2' }, { k: 'description', t: 'area' }, { k: 'overview', t: 'area' }, { k: 'salary' }, { k: 'demand' }] },
  skills: { label: 'Skills', cols: ['id', 'name'], add: true, fields: [{ k: 'name' }] },
  career_skills: { label: 'Career Skills', cols: ['id', 'career_name', 'skill_name', 'required_level', 'position'], add: true,
    fields: [{ k: 'career_id', t: 'select', src: 'careers' }, { k: 'skill_id', t: 'select', src: 'skills' }, { k: 'required_level', t: 'select', opts: LEVELS }, { k: 'position', t: 'number' }] },
  courses: { label: 'Courses', cols: ['id', 'title', 'skill_name', 'career_name'], add: true,
    fields: [{ k: 'title' }, { k: 'skill_id', t: 'select', src: 'skills', opt: true }, { k: 'career_id', t: 'select', src: 'careers', opt: true, ph: 'Only for project courses' }, { k: 'description', t: 'area' }, { k: 'objectives', t: 'area', ph: 'One objective per line' }] },
  lessons: { label: 'Video Lessons', cols: ['id', 'course_title', 'title', 'video_url', 'duration_min', 'position'], add: true,
    fields: [{ k: 'course_id', t: 'select', src: 'courses' }, { k: 'title' }, { k: 'video_url', ph: '/static/videos/file.mp4 (max 1 minute)' }, { k: 'duration_min', t: 'number' }, { k: 'position', t: 'number' }, { k: 'script', t: 'area', ph: 'Narration spoken during the video (60-90 words)' }] },
  learning_notes: { label: 'Notes', cols: ['id', 'course_title', 'topic', 'content', 'position'], add: true,
    fields: [{ k: 'course_id', t: 'select', src: 'courses' }, { k: 'topic' }, { k: 'content', t: 'area', ph: 'Summary' }, { k: 'details', t: 'area', ph: 'Detailed explanation' }, { k: 'tip', t: 'area', ph: 'Memory tip / analogy (used in the adaptive path)' }, { k: 'position', t: 'number' }] },
  questions: { label: 'Questions', cols: ['id', 'course_title', 'question', 'topic', 'correct_index'], add: true,
    fields: [{ k: 'course_id', t: 'select', src: 'courses' }, { k: 'question', t: 'area' }, { k: 'options', t: 'lines', ph: 'One option per line' }, { k: 'correct_index', t: 'number', ph: 'Index of correct option, starting at 0' }, { k: 'topic', ph: 'Must match a note topic' }, { k: 'explanation', t: 'area' }] },
}
const VIEWS = { progress: { label: 'User Progress', cols: ['id', 'full_name', 'career_name', 'completed_courses', 'total_courses', 'videos_watched', 'certificates'] },
  results: { label: 'Assessment Results', cols: ['id', 'full_name', 'course_title', 'score', 'total', 'percentage', 'passed', 'taken_at'] } }

const nameOf = (src, r) => r.name || r.title

function Manager({ tab, lookups }) {
  const cfg = RES[tab]
  const [items, setItems] = useState([])
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api(`/admin/manage/${tab}`).then((d) => setItems(d.items)).catch((e) => setErr(e.message))
  useEffect(() => { setForm(null); setErr(''); load() }, [tab])

  const edit = (r) => { const f = { ...r }; if (f.options) { try { f.options = JSON.parse(f.options).join('\n') } catch { /* keep */ } } setForm(f) }
  const save = async (e) => {
    e.preventDefault(); setErr('')
    const body = {}
    cfg.fields.forEach((fl) => { let v = form[fl.k]; if (fl.t === 'lines') v = String(v || '').split('\n'); body[fl.k] = v ?? '' })
    try { form.id ? await api(`/admin/manage/${tab}/${form.id}`, { method: 'PUT', body }) : await api(`/admin/manage/${tab}`, { method: 'POST', body }); setForm(null); load() }
    catch (x) { setErr(x.message) }
  }
  const del = async (r) => { if (window.confirm('Delete this record and everything linked to it?')) { await api(`/admin/manage/${tab}/${r.id}`, { method: 'DELETE' }); load() } }

  return (
    <div>
      <div className="d-flex justify-content-between mb-3"><h4>{cfg.label}</h4>{cfg.add && <button className="btn-sp sm" onClick={() => setForm({})}><Plus size={16} /> Add new</button>}</div>
      {err && <div className="alert-sp err mb-3">{err}</div>}
      {form && <form className="card-sp mb-4 row g-3" onSubmit={save}>
        <h5>{form.id ? 'Edit' : 'Add'} {cfg.label}</h5>
        {cfg.fields.map((fl) => (<div key={fl.k} className={fl.t === 'area' || fl.t === 'lines' ? 'col-12' : 'col-md-6'}><label className="form-label">{fl.k.replace(/_/g, ' ')}</label>
          {fl.t === 'select' ? <select className="form-select" required={!fl.opt} value={form[fl.k] ?? ''} onChange={(e) => setForm({ ...form, [fl.k]: e.target.value })}>
            <option value="">{fl.opt ? '— none —' : 'Select…'}</option>
            {(fl.opts || (lookups[fl.src] || []).map((r) => [r.id, nameOf(fl.src, r)])).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            : fl.t === 'area' || fl.t === 'lines' ? <textarea className="form-control" rows={fl.t === 'lines' ? 5 : 3} placeholder={fl.ph} value={form[fl.k] ?? ''} onChange={(e) => setForm({ ...form, [fl.k]: e.target.value })} />
            : <input className="form-control" type={fl.t === 'number' ? 'number' : 'text'} placeholder={fl.ph} required={fl.k !== 'icon'} value={form[fl.k] ?? ''} onChange={(e) => setForm({ ...form, [fl.k]: e.target.value })} />}</div>))}
        <div className="col-12 d-flex gap-2"><button className="btn-sp sm">Save</button><button type="button" className="btn-sp-outline sm" onClick={() => setForm(null)}>Cancel</button></div></form>}
      <div className="table-sp table-responsive"><table className="table mb-0 align-middle"><thead><tr>{cfg.cols.map((c) => <th key={c}>{c.replace(/_/g, ' ')}</th>)}<th /></tr></thead>
        <tbody>{items.map((r) => (<tr key={r.id}>{cfg.cols.map((c) => <td key={c} title={String(r[c] ?? '')}>{c === 'is_active' ? (r[c] ? 'Active' : 'Disabled') : String(r[c] ?? '–')}</td>)}
          <td className="text-end text-nowrap"><button className="btn btn-sm" onClick={() => edit(r)}><Pencil size={16} color="#7c3aed" /></button><button className="btn btn-sm" onClick={() => del(r)}><Trash2 size={16} color="#dc2626" /></button></td></tr>))}
          {!items.length && <tr><td colSpan={cfg.cols.length + 1} className="text-center text-muted py-4">No records</td></tr>}</tbody></table></div>
    </div>
  )
}

function View({ tab }) {
  const [items, setItems] = useState([])
  useEffect(() => { api(`/admin/${tab}`).then((d) => setItems(d.items)) }, [tab])
  const cols = VIEWS[tab].cols
  return (<div><h4 className="mb-3">{VIEWS[tab].label}</h4><div className="table-sp table-responsive"><table className="table mb-0"><thead><tr>{cols.map((c) => <th key={c}>{c.replace(/_/g, ' ')}</th>)}</tr></thead>
    <tbody>{items.map((r) => <tr key={r.id}>{cols.map((c) => <td key={c}>{c === 'passed' ? (r[c] ? 'Passed' : 'Failed') : String(r[c] ?? '–')}</td>)}</tr>)}
      {!items.length && <tr><td colSpan={cols.length} className="text-center text-muted py-4">No data yet</td></tr>}</tbody></table></div></div>)
}

export default function AdminDashboard() {
  const nav = useNavigate()
  const [tab, setTab] = useState('overview')
  const [stats, setStats] = useState(null)
  const [lookups, setLookups] = useState({})
  useEffect(() => {
    const fail = () => { localStorage.removeItem(ADMIN_KEY); nav('/login') }
    api('/admin/stats').then(setStats).catch(fail)
    Promise.all(['careers', 'skills', 'courses'].map((t) => api(`/admin/manage/${t}`).then((d) => [t, d.items]))).then((e) => setLookups(Object.fromEntries(e))).catch(() => {})
  }, [tab === 'overview'])
  const logout = () => { localStorage.removeItem(ADMIN_KEY); nav('/login') }
  const tabs = [['overview', 'Overview'], ...Object.entries(RES).map(([k, v]) => [k, v.label]), ...Object.entries(VIEWS).map(([k, v]) => [k, v.label])]

  return (
    <div className="page" style={{ paddingTop: 24 }}><div className="container">
      <div className="d-flex justify-content-between align-items-center mb-4"><h2 className="fw-bold mb-0">⚙️ Admin Dashboard</h2><button className="btn-sp-outline sm" onClick={logout}><LogOut size={15} /> Logout</button></div>
      <div className="admin-tabs">{tabs.map(([k, l]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'overview' && stats && <div className="row g-3">{[[Users, 'users', 'Registered users'], [Layers, 'careers', 'Careers'], [BookOpen, 'courses', 'Courses'], [Video, 'lessons', 'Video lessons'], [ClipboardCheck, 'questions', 'Questions'], [ClipboardCheck, 'assessments', 'Assessments taken'], [Award, 'certificates', 'Certificates']].map(([I, k, l]) => (
        <div className="col-6 col-lg-3" key={k}><div className="card-sp stat-card"><div className="icon-box"><I size={22} /></div><div><div className="num">{stats[k]}</div><div className="lbl">{l}</div></div></div></div>))}</div>}
      {RES[tab] && <Manager key={tab} tab={tab} lookups={lookups} />}
      {VIEWS[tab] && <View key={tab} tab={tab} />}
    </div></div>
  )
}
