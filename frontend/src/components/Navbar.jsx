import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Sparkles, Menu, X, LogOut } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const links = [['Home', '/'], ['About', '/#about'], ['Services', '/#services'], ['How It Works', '/#how'], ['Career Paths', '/#careers']]

export default function Navbar() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', f); f()
    return () => window.removeEventListener('scroll', f)
  }, [])
  const close = () => setOpen(false)
  const doLogout = () => { logout(); close(); nav('/') }

  return (
    <header className={`nav-sp ${scrolled ? 'scrolled' : ''}`}>
      <div className="container d-flex align-items-center justify-content-between">
        <Link to="/" className="brand" onClick={close}><span className="brand-icon"><Sparkles size={18} /></span>SkillPath <b>AI</b></Link>
        <nav className={`nav-links ${open ? 'open' : ''}`}>
          {links.map(([t, to]) => <Link key={t} to={to} onClick={close}>{t}</Link>)}
          {user && <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink>}
          {user && <NavLink to="/my-careers" onClick={close}>My Careers</NavLink>}
          <div className="nav-actions">
            {user ? (
              <>
                <Link to="/profile" className="btn-sp-outline sm" onClick={close}>{user.full_name.split(' ')[0]}</Link>
                <button className="btn-sp sm" onClick={doLogout}><LogOut size={15} /> Logout</button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn-sp-outline sm" onClick={close}>Login</Link>
                <Link to="/register" className="btn-sp sm" onClick={close}>Sign Up</Link>
              </>
            )}
          </div>
        </nav>
        <button className="nav-toggle" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
      </div>
    </header>
  )
}
