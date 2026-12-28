import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'

const EDU = ['BCA', 'MCA', 'B.Tech', 'M.Tech', 'B.Sc', 'M.Sc', 'BBA', 'MBA', 'Other']

export default function Profile() {
  const { user, setUser } = useAuth()
  const [careers, setCareers] = useState([])
  const [f, setF] = useState({ full_name: user.full_name, education: user.education || 'BCA', status: user.status || 'Student', experience: user.experience || 'Beginner', career_id: user.career_id || '', current_password: '', new_password: '' })
  const [msg, setMsg] = useState(null)
  useEffect(() => { api('/careers').then((d) => setCareers(d.careers)) }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const save = async (e) => {
    e.preventDefault(); setMsg(null)
    try {
      const body = { ...f, career_id: f.career_id || null }
      if (!body.new_password) { delete body.new_password; delete body.current_password }
      const d = await api('/profile', { method: 'PUT', body })
      setUser(d.user); setF({ ...f, current_password: '', new_password: '' }); setMsg({ ok: true, t: 'Profile updated successfully' })
    } catch (x) { setMsg({ ok: false, t: x.message }) }
  }
  return (
    <div className="page"><div className="container" style={{ maxWidth: 760 }}>
      <h2 className="fw-bold mb-4">My Profile</h2>
      <form className="card-sp row g-3" onSubmit={save}>
        {msg && <div className={`col-12`}><div className={`alert-sp ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div></div>}
        <div className="col-md-6"><label className="form-label">Full name</label><input className="form-control" value={f.full_name} onChange={set('full_name')} required /></div>
        <div className="col-md-6"><label className="form-label">Email</label><input className="form-control" value={user.email} disabled /></div>
        <div className="col-md-6"><label className="form-label">Education</label><select className="form-select" value={f.education} onChange={set('education')}>{EDU.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="col-md-6"><label className="form-label">Current status</label><select className="form-select" value={f.status} onChange={set('status')}>{['Student', 'Fresher', 'Working Professional'].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="col-md-6"><label className="form-label">Experience level</label><select className="form-select" value={f.experience} onChange={set('experience')}>{['Beginner', 'Intermediate', 'Advanced'].map((x) => <option key={x}>{x}</option>)}</select></div>
        <div className="col-12"><label className="form-label">Desired career goal</label><select className="form-select" value={f.career_id} onChange={set('career_id')}>{careers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="col-md-6"><label className="form-label">Current password</label><input type="password" className="form-control" value={f.current_password} onChange={set('current_password')} /></div>
        <div className="col-md-6"><label className="form-label">New password</label><input type="password" className="form-control" value={f.new_password} onChange={set('new_password')} /></div>
        <div className="col-12"><button className="btn-sp">Save changes</button></div>
      </form>
    </div></div>
  )
}
