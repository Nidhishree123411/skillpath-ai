import { useEffect, useMemo, useRef, useState } from 'react'
import { Play, Pause, CheckCircle2, Volume2 } from 'lucide-react'

// Narrated lesson player. The video plays with spoken audio (browser voice reads the lesson script).
// Skipping ahead and speed-up are blocked until the lesson is completed.
export default function VideoPlayer({ src, script, completed, autoPlay, onComplete }) {
  const ref = useRef(null)
  const maxTime = useRef(0)
  const st = useRef({ started: false, speechDone: false, videoEnded: false, finished: false })
  const [playing, setPlaying] = useState(false)
  const [pct, setPct] = useState(completed ? 100 : 0)
  const [done, setDone] = useState(completed)
  const [waiting, setWaiting] = useState(false)
  const [error, setError] = useState(false)
  const sentences = useMemo(() => ((script || '').match(/[^.!?]+[.!?]?/g) || []).map((s) => s.trim()).filter(Boolean), [script])
  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window && sentences.length > 0
  const synth = canSpeak ? window.speechSynthesis : null

  useEffect(() => {
    maxTime.current = 0; st.current = { started: false, speechDone: false, videoEnded: false, finished: false }
    setPct(completed ? 100 : 0); setDone(completed); setPlaying(false); setError(false); setWaiting(false)
    return () => synth && synth.cancel()
  }, [src])

  const tryFinish = () => {
    const s = st.current
    if (s.finished || completed) return
    if (s.videoEnded && (s.speechDone || !canSpeak)) { s.finished = true; setWaiting(false); setDone(true); setPct(100); onComplete() }
    else if (s.videoEnded) setWaiting(true)
  }
  const speak = () => {
    synth.cancel(); st.current.speechDone = false
    sentences.forEach((t, i) => {
      const u = new SpeechSynthesisUtterance(t); u.rate = 0.95; u.lang = 'en-US'
      if (i === sentences.length - 1) { u.onend = u.onerror = () => { st.current.speechDone = true; tryFinish() } }
      synth.speak(u)
    })
  }
  const toggle = () => { const v = ref.current; if (v) (v.paused ? v.play() : v.pause()) }
  const onPlay = () => {
    setPlaying(true)
    if (!canSpeak) return
    if (!st.current.started || ref.current.currentTime < 0.5) { st.current.started = true; speak() } else synth.resume()
  }
  const onPause = () => { setPlaying(false); if (canSpeak && !ref.current.ended) synth.pause() }
  const onTime = () => {
    const v = ref.current
    if (!v.duration) return
    if (!v.seeking && v.currentTime > maxTime.current) maxTime.current = v.currentTime
    if (!done) setPct((v.currentTime / v.duration) * 100)
  }
  const onSeeking = () => { const v = ref.current; if (!done && v.currentTime > maxTime.current + 0.4) v.currentTime = maxTime.current }
  const onRate = () => { if (!done && ref.current.playbackRate !== 1) ref.current.playbackRate = 1 }
  const onEnded = () => { setPlaying(false); st.current.videoEnded = true; if (completed) { synth && synth.cancel(); return } tryFinish() }

  return (
    <div className="video-wrap" onContextMenu={(e) => e.preventDefault()}>
      <video ref={ref} src={src} autoPlay={autoPlay} playsInline controls={done} controlsList="nodownload noplaybackrate"
        onTimeUpdate={onTime} onSeeking={onSeeking} onRateChange={onRate} onEnded={onEnded} onError={() => setError(true)}
        onPlay={onPlay} onPause={onPause} onClick={!done ? toggle : undefined} />
      {error && <div className="p-3 text-white bg-danger small">Video could not be loaded. Check the video URL set by the admin.</div>}
      {!done && (
        <div className="video-bar">
          <button className="vbtn" onClick={toggle} aria-label="Play or pause">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <div className="pbar"><div className="pbar-fill" style={{ width: `${pct}%`, transition: 'none' }} /></div>
          <span className="small d-flex align-items-center gap-1"><Volume2 size={15} /> {waiting ? 'Finishing narration…' : 'Audio narration · skipping disabled'}</span>
        </div>)}
      {done && <div className="video-bar"><CheckCircle2 size={20} color="#4ade80" /> <span className="small fw-semibold">Lesson completed</span></div>}
    </div>
  )
}
