
import { useEffect, useState } from 'react'
import {
  Volume2,
  Pause,
  Square,
  Play,
  Lightbulb,
  Download
} from 'lucide-react'
import { api } from '../services/api'

export default function Notes({ courseId, userCareerId, onViewed }) {
  const [notes, setNotes] = useState([])
  const [state, setState] = useState('idle')
  const [err, setErr] = useState('')
  const [downloading, setDownloading] = useState(false)

  const supported = 'speechSynthesis' in window

  const query = userCareerId
    ? `?user_career_id=${encodeURIComponent(userCareerId)}`
    : ''

  useEffect(() => {
    setErr('')
    setNotes([])

    api(`/courses/${courseId}/notes${query}`)
      .then((d) => {
        setNotes(d.notes || [])
        if (onViewed) onViewed()
      })
      .catch((e) => setErr(e.message))

    return () => {
      window.speechSynthesis?.cancel()
    }
  }, [courseId, userCareerId])

  const speak = () => {
    const synth = window.speechSynthesis
    synth.cancel()

    const text = notes.map((n) =>
      `${n.topic}. ${n.content} ${n.details || ''} Remember. ${n.tip || ''}`
    ).join(' ')

    const parts = text.match(/[^.!?]*[.!?]*/g) || [text]

    parts.forEach((part, i) => {
      if (!part.trim()) return

      const utterance = new SpeechSynthesisUtterance(part.trim())
      utterance.rate = 0.95
      utterance.lang = 'en-US'

      if (i === parts.length - 1) {
        utterance.onend = utterance.onerror = () => setState('idle')
      }

      synth.speak(utterance)
    })

    setState('playing')
  }

  const pause = () => {
    window.speechSynthesis.pause()
    setState('paused')
  }

  const resume = () => {
    window.speechSynthesis.resume()
    setState('playing')
  }

  const stop = () => {
    window.speechSynthesis.cancel()
    setState('idle')
  }

  const downloadNotes = async () => {
    try {
      setDownloading(true)
      setErr('')

      const blob = await api(
        `/courses/${courseId}/notes/download${query}`,
        { blob: true }
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = 'SkillPath_Course_Notes.pdf'

      document.body.appendChild(link)
      link.click()
      link.remove()

      URL.revokeObjectURL(url)

    } catch (error) {
      setErr(error.message || 'Unable to download notes.')
    } finally {
      setDownloading(false)
    }
  }

  if (err && notes.length === 0) {
    return <div className="alert-sp err">{err}</div>
  }

  return (
    <div>
      <div className="card-sp mb-4 d-flex flex-wrap align-items-center justify-content-between gap-3">

        <div>
          <h5 className="mb-0">Learning notes</h5>
          <span className="small text-muted">
            Read carefully or listen to the notes.
          </span>
        </div>

        <div className="d-flex flex-wrap gap-2">

          {supported && state === 'idle' && (
            <button className="btn-sp sm" onClick={speak}>
              <Volume2 size={16} /> Listen to all notes
            </button>
          )}

          {state === 'playing' && (
            <button className="btn-sp sm" onClick={pause}>
              <Pause size={16} /> Pause
            </button>
          )}

          {state === 'paused' && (
            <button className="btn-sp sm" onClick={resume}>
              <Play size={16} /> Resume
            </button>
          )}

          {state !== 'idle' && (
            <button className="btn-sp-outline sm" onClick={stop}>
              <Square size={14} /> Stop
            </button>
          )}

          <button
            className="btn-sp sm"
            onClick={downloadNotes}
            disabled={downloading || notes.length === 0}
          >
            <Download size={16} />
            {downloading ? 'Preparing PDF...' : 'Download PDF'}
          </button>

        </div>
      </div>

      {err && <div className="alert-sp err mb-3">{err}</div>}

      {notes.map((n, i) => (
        <div key={n.id} className="note-block">
          <h5>{i + 1}. {n.topic}</h5>

          <p>{n.content}</p>

          {n.details && <p>{n.details}</p>}

          {n.tip && (
            <div className="tip-box">
              <Lightbulb size={18} />
              <span>
                <b>Remember:</b> {n.tip}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
