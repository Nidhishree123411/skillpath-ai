import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Brain, Map as MapIcon, GraduationCap, BookOpen, TrendingUp, Award, ArrowRight, Sparkles, BarChart3, Globe, Code2, Target, Rocket, Cpu, ShieldCheck } from 'lucide-react'
import Reveal from '../components/Reveal'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

const icons = { BarChart3, Globe, Code2, Cpu, ShieldCheck, Brain }
const services = [
  [Brain, 'AI-Based Skill Gap Analysis', 'Compare your skills with career requirements and see exactly what is missing.'],
  [MapIcon, 'Personalized Career Roadmap', 'A step-by-step learning path built from your real skill gaps.'],
  [GraduationCap, 'Smart Learning System', 'Sequential courses unlock as you master each stage.'],
  [BookOpen, 'Online Courses and Assessments', 'Videos, notes with audio reading and timed assessments.'],
  [TrendingUp, 'Progress Tracking', 'Every video, note and score is saved automatically.'],
  [Award, 'Course Completion Certificates', 'Download a PDF certificate when your roadmap is complete.'],
]
const steps = ['Register and create a profile', 'Select a career goal', 'Enter existing skills', 'Analyse skill gaps', 'Get a personalized roadmap',
  'Start learning courses', 'Complete assessments', 'Track progress', 'Receive a certificate']

export default function Home() {
  const { user } = useAuth()
  const nav = useNavigate()
  const [careers, setCareers] = useState([])
  const [err, setErr] = useState('')
  useEffect(() => { api('/careers').then((d) => setCareers(d.careers)).catch((e) => setErr(e.message)) }, [])

  return (
    <>
      <section className="hero" id="home">
        <div className="blob b1" /><div className="blob b2" />
        <div className="container position-relative">
          <div className="row align-items-center g-5">
            <div className="col-lg-7">
              <div className="hero-chip"><Sparkles size={15} /> AI-driven learning for students</div>
              <h1>AI Powered <span>Career Intelligence</span></h1>
              <h4 className="mt-3">Discover Your Skills. Design Your Future.</h4>
              <p className="lead mt-3">Identify your skill gaps, explore personalized career roadmaps, and develop the skills required to achieve your career goals.</p>
              <div className="cta d-flex flex-wrap gap-3 mt-4">
                <button className="btn-sp btn-light-sp" onClick={() => nav(user ? '/dashboard' : '/register')}>Get Started <ArrowRight size={18} /></button>
                <button className="btn-sp-outline" style={{ background: 'transparent', color: '#fff', borderColor: '#fff' }} onClick={() => document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' })}>Explore More</button>
              </div>
            </div>
            <div className="col-lg-5 d-none d-lg-block">
              <div className="hero-card">
                <h5 className="mb-3">Your readiness today</h5>
                {[['Skill gap analysis', 'Know what to learn', Target], ['Sequential roadmap', 'Pass to unlock next', MapIcon], ['PDF certificate', 'Prove your skills', Award]].map(([t, s, I]) => (
                  <div className="hero-stat" key={t}><div className="ico"><I size={20} /></div><div><div className="fw-bold">{t}</div><div className="small opacity-75">{s}</div></div></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="about">
        <div className="container"><div className="row align-items-center g-5">
          <Reveal className="col-lg-6"><span className="eyebrow">About SkillPath AI</span>
            <h2 className="section-title">Bridging the gap between education and employability</h2>
            <p className="text-muted mt-3">SkillPath AI is an intelligent learning platform that compares the skills you already have with the skills your chosen career demands. Many students study hard but are unsure what employers expect. We were built to solve this.</p>
            <p className="text-muted">Using machine learning for skill matching and career recommendation, SkillPath AI produces a personalized roadmap of courses. You learn through videos and notes, prove your understanding with assessments, and earn a certificate when you are job-ready.</p></Reveal>
          <Reveal delay={150} className="col-lg-6"><div className="row g-3">
            {[['100%', 'Personalized to your skills'], ['6', 'IT career paths to explore'], ['23', 'Structured IT courses'], ['PDF', 'Completion certificates']].map(([n, t]) => (
              <div className="col-6" key={t}><div className="card-sp text-center hover"><div className="display-6 fw-bold" style={{ color: 'var(--p)' }}>{n}</div><div className="text-muted fw-semibold small">{t}</div></div></div>))}
          </div></Reveal>
        </div></div>
      </section>

      <section className="section alt" id="services"><div className="container">
        <Reveal className="text-center mb-5"><span className="eyebrow">Services</span><h2 className="section-title">Everything you need to become job-ready</h2></Reveal>
        <div className="row g-4">{services.map(([I, t, d], i) => (
          <Reveal key={t} delay={i * 80} className="col-md-6 col-lg-4"><div className="card-sp hover"><div className="icon-box"><I size={26} /></div><h5>{t}</h5><p className="text-muted mb-0">{d}</p></div></Reveal>))}
        </div>
      </div></section>

      <section className="section" id="how"><div className="container">
        <Reveal className="text-center mb-5"><span className="eyebrow">How It Works</span><h2 className="section-title">Your journey in 9 simple steps</h2></Reveal>
        <div className="row g-3">{steps.map((s, i) => (
          <Reveal key={s} delay={(i % 3) * 90} className="col-md-6 col-lg-4"><div className="step"><div className="n">{i + 1}</div><div className="fw-bold pt-2">{s}</div></div></Reveal>))}
        </div>
      </div></section>

      <section className="section alt" id="careers"><div className="container">
        <Reveal className="text-center mb-5"><span className="eyebrow">Career Paths</span><h2 className="section-title">Explore in-demand careers</h2><p className="section-sub">Open any career to see required skills and the learning path – no login needed.</p></Reveal>
        {err && <div className="alert-sp err text-center">{err}</div>}
        <div className="row g-4">{careers.map((c, i) => { const I = icons[c.icon] || Rocket; return (
          <Reveal key={c.id} delay={i * 100} className="col-md-6 col-lg-4"><div className="card-sp hover career-card">
            <div className="icon-box"><I size={26} /></div><h4>{c.name}</h4><p className="text-muted">{c.description}</p>
            <div className="mb-3"><span className="tag">{c.skill_count} skills</span><span className="tag">{c.course_count} courses</span><span className="tag">Demand: {c.demand}</span></div>
            <Link to={`/careers/${c.slug}`} className="btn-sp sm">Explore career <ArrowRight size={15} /></Link></div></Reveal>) })}
        </div>
      </div></section>

      <section className="section"><div className="container"><Reveal><div className="cta-band">
        <h2 className="fw-bold">Ready to find your skill gap?</h2><p className="opacity-75">Create a free account and get your personalized roadmap in minutes.</p>
        <button className="btn-sp btn-light-sp" onClick={() => nav(user ? '/skill-gap' : '/register')}>Get Started <ArrowRight size={18} /></button>
      </div></Reveal></div></section>
    </>
  )
}
