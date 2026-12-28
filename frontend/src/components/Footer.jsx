import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="footer-sp">
      <div className="container">
        <div className="row g-4">
          <div className="col-md-5">
            <div className="brand text-white mb-2"><span className="brand-icon"><Sparkles size={18} /></span>SkillPath <b>AI</b></div>
            <p className="opacity-75 mb-0">AI Skill Gap Analysis and Personalized Career Roadmap – helping students become job-ready.</p>
          </div>
          <div className="col-6 col-md-3"><h6>Explore</h6>
            <Link to="/#about">About</Link><Link to="/#services">Services</Link><Link to="/#how">How It Works</Link><Link to="/#careers">Career Paths</Link></div>
          <div className="col-6 col-md-4"><h6>Account</h6>
            <Link to="/login">Login</Link><Link to="/register">Sign Up</Link><Link to="/dashboard">Dashboard</Link></div>
        </div>
        <hr className="border-light opacity-25 my-4" />
        <div className="text-center small opacity-75">© {new Date().getFullYear()} SkillPath AI – MCA Final Year Project. All rights reserved.</div>
      </div>
    </footer>
  )
}
