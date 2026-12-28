import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Download } from 'lucide-react'
import { api, downloadCertificate } from '../services/api'

export default function Certificates() {
  const [list, setList] = useState(null)
  useEffect(() => { api('/certificates').then((d) => setList(d.certificates)).catch(() => setList([])) }, [])
  if (!list) return <div className="page-loader"><div className="spinner" /></div>
  return (
    <div className="page"><div className="container"><h2 className="fw-bold mb-4">My Certificates</h2>
      {!list.length && <div className="card-sp text-center"><p className="text-muted">Complete every course in your roadmap to earn your certificate.</p><Link to="/roadmap" className="btn-sp">Go to roadmap</Link></div>}
      <div className="row g-4">{list.map((c) => (<div className="col-md-6" key={c.id}><div className="card-sp hover"><div className="icon-box"><Award size={26} /></div>
        <h5>{c.career_name} Learning Path</h5><p className="text-muted small">ID {c.cert_code} · Issued {new Date(c.issued_at + 'Z').toLocaleDateString()}</p>
        <button className="btn-sp sm" onClick={() => downloadCertificate(c.id, c.cert_code)}><Download size={16} /> Download PDF</button></div></div>))}</div>
    </div></div>
  )
}
