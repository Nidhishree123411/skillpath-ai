import { useEffect, useState } from 'react'
import { Volume2, Pause, Square, Play, Lightbulb } from 'lucide-react'
import { api } from '../services/api'

// Detailed learning notes with audio reading (browser Speech Synthesis API).
export default function Notes({ courseId, onViewed }) {
  const [notes, setNotes] = useState([])
  const [state, setState] = useState('idle')
  const [err, setErr] = useState('')
  const supported = 'speechSynthesis' in window

  useEffect(() => {
    api(`/courses/${courseId}/notes`).then((d) => { setNotes(d.notes); onViewed && onViewed() }).catch((e) => setErr(e.message))
    return () => window.speechSynthesis && window.speechSynthesis.cancel()
  }, [courseId])

  const speak = () => {
    const synth = window.speechSynthesis
    synth.cancel()
    const text = notes.map((n) => `${n.topic}. ${n.content} ${n.details || ''} Tip. ${n.tip || ''}`).join(' ')
    const parts = text.match(/[^.!?]+[.!?]?/g) || [text]
    parts.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t.trim()); u.rate = 0.95; u.lang = 'en-US'
      if (i === parts.length - 1) u.onend = u.onerror = () => setState('idle')
      synth.speak(u)
    })
    setState('playing')
  }
  const pause = () => { window.speechSynthesis.pause(); setState('paused') }
  const resume = () => { window.speechSynthesis.resume(); setState('playing') }
  const stop = () => { window.speechSynthesis.cancel(); setState('idle') }

  if (err) return <div className="alert-sp err">{err}</div>
  return (
    <div>
      <div className="card-sp mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div><h5 className="mb-0">Learning notes</h5><span className="small text-muted">Read carefully (or listen), then attempt the assessment.</span></div>
        {supported ? <div className="d-flex gap-2">
          {state === 'idle' && <button className="btn-sp sm" onClick={speak}><Volume2 size={16} /> Listen to all notes</button>}
          {state === 'playing' && <button className="btn-sp sm" onClick={pause}><Pause size={16} /> Pause</button>}
          {state === 'paused' && <button className="btn-sp sm" onClick={resume}><Play size={16} /> Resume</button>}
          {state !== 'idle' && <button className="btn-sp-outline sm" onClick={stop}><Square size={14} /> Stop</button>}
        </div> : <span className="small text-muted">Audio is not supported in this browser.</span>}
      </div>
      {notes.map((n, i) => (
        <div key={n.id} className="note-block">
          <h5>{i + 1}. {n.topic}</h5>
          <p>{n.content}</p>
          {n.details && <p>{n.details}</p>}
          {n.tip && <div className="tip-box"><Lightbulb size={18} /> <span><b>Remember:</b> {n.tip}</span></div>}
        </div>))}
    </div>
  )
}
