
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, PartyPopper, Award, Compass } from 'lucide-react'
import { api, downloadCertificate } from '../services/api'

const WARNING = '⚠️ Warning: Screenshots and copying quiz content are prohibited. Repeated violations may result in quiz submission.'
const MAX_VIOLATIONS = 3

export default function Assessment({
  course,
  data,
  userCareerId,
  onFinished,
  onAdaptive
}) {
  const [phase, setPhase] = useState('intro')
  const [questions, setQuestions] = useState([])
  const [answers, setAnswers] = useState({})
  const [left, setLeft] = useState(0)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [warn, setWarn] = useState(false)

  const answersRef = useRef({})
  const submitted = useRef(false)
  const violations = useRef(0)
  const warnTimer = useRef(null)
  const submitRef = useRef(null)

  // Keep assessment requests connected to the selected career journey.
  const query = userCareerId
    ? `?user_career_id=${encodeURIComponent(userCareerId)}`
    : ''

  const start = async () => {
    setErr('')

    try {
      const d = await api(
        `/courses/${course.id}/assessment/start${query}`,
        { method: 'POST' }
      )

      setQuestions(d.questions)
      setAnswers({})
      answersRef.current = {}
      setLeft(d.seconds)
      submitted.current = false
      violations.current = 0
      setResult(null)
      setPhase('running')
    } catch (e) {
      setErr(e.message)
    }
  }

  const submit = async () => {
    if (submitted.current) return

    submitted.current = true
    setBusy(true)

    try {
      const r = await api(
        `/courses/${course.id}/assessment/submit${query}`,
        {
          method: 'POST',
          body: { answers: answersRef.current }
        }
      )

      setResult(r)
      setPhase('result')
      onFinished && onFinished()
    } catch (e) {
      setErr(e.message)
      setPhase('intro')
    } finally {
      setBusy(false)
    }
  }

  submitRef.current = submit

  // Assessment timer
  useEffect(() => {
    if (phase !== 'running') return

    const t = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(t)
          submitRef.current()
          return 0
        }

        return s - 1
      })
    }, 1000)

    return () => clearInterval(t)
  }, [phase])

  // Anti-copy and screenshot protection
  useEffect(() => {
    if (phase !== 'running') return

    const violate = () => {
      violations.current += 1
      setWarn(true)

      clearTimeout(warnTimer.current)
      warnTimer.current = setTimeout(
        () => setWarn(false),
        6000
      )

      if (violations.current >= MAX_VIOLATIONS) {
        submitRef.current()
      }
    }

    const block = (e) => {
      e.preventDefault()
      violate()
    }

    const quiet = (e) => e.preventDefault()

    const onKeyDown = (e) => {
      const k = (e.key || '').toLowerCase()
      const ctrl = e.ctrlKey || e.metaKey

      if (
        (ctrl && ['c', 'x', 'v', 'a', 'p', 's', 'u'].includes(k)) ||
        (e.metaKey && e.shiftKey && k === 's') ||
        (e.shiftKey && e.metaKey && k === '4')
      ) {
        e.preventDefault()
        violate()
      }
    }

    const onKeyUp = (e) => {
      if (e.key === 'PrintScreen') {
        try {
          navigator.clipboard.writeText(' ')
        } catch {
          // Ignore clipboard errors
        }

        violate()
      }
    }

    const evs = [
      ['copy', block],
      ['cut', block],
      ['paste', block],
      ['contextmenu', block],
      ['dragstart', quiet],
      ['selectstart', quiet],
      ['beforeprint', block]
    ]

    evs.forEach(([n, h]) => document.addEventListener(n, h))
    window.addEventListener('beforeprint', block)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('keyup', onKeyUp)

    return () => {
      evs.forEach(([n, h]) => document.removeEventListener(n, h))
      window.removeEventListener('beforeprint', block)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('keyup', onKeyUp)
      clearTimeout(warnTimer.current)
    }
  }, [phase])

  const pick = (qid, i) => {
    answersRef.current = {
      ...answersRef.current,
      [qid]: i
    }

    setAnswers(answersRef.current)
  }

  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')

  // RESULT PAGE
  if (phase === 'result' && result) {
    const mistakes = (result.review || []).filter((r) =>
      String(r.your_answer ?? '').trim().toLowerCase() !==
      String(r.correct_answer ?? '').trim().toLowerCase()
    )

    return (
      <div>
        <div className="card-sp text-center mb-4">
          <div
            className="score-ring"
            style={{
              background: `conic-gradient(${result.passed ? '#16a34a' : '#dc2626'} ${result.percentage * 3.6}deg,#ede9fe 0)`
            }}
          >
            <div
              style={{
                background: '#fff',
                width: 120,
                height: 120,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center'
              }}
            >
              {Math.round(result.percentage)}%
            </div>
          </div>

          <h3 className="mt-3">
            {result.passed
              ? <><PartyPopper color="#7c3aed" /> Congratulations, you passed!</>
              : 'Not passed yet – let’s fix the gaps!'}
          </h3>

          <p className="text-muted">
            You scored {result.score} out of {result.total}.
            Pass mark is {data.pass_percent}%.
          </p>

          {result.passed ? (
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              {result.certificate_id && (
                <button
                  className="btn-sp"
                  onClick={() => downloadCertificate(result.certificate_id)}
                >
                  <Award size={18} /> Download certificate
                </button>
              )}

              <Link to="/roadmap" className="btn-sp">
                {result.next_course
                  ? `Next course unlocked: ${result.next_course.title}`
                  : 'Back to My Roadmap'}
              </Link>
            </div>
          ) : (
            <button className="btn-sp" onClick={onAdaptive}>
              <Compass size={18} /> Start my Adaptive Learning Path
            </button>
          )}
        </div>

        {mistakes.length > 0 && (
          <div className="mb-4">
            <h5>Review of mistakes</h5>

            {mistakes.map((r, i) => (
              <div key={i} className="wrong-box">
                <b>{r.question}</b>

                <div className="small mt-1">
                  Your answer:{' '}
                  <span className="text-danger">
                    {r.your_answer}
                  </span>

                  {' · '}Correct:{' '}

                  <span className="text-success fw-bold">
                    {r.correct_answer}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // RUNNING ASSESSMENT
  if (phase === 'running') {
    return (
      <div className="quiz-protect">
        {warn && (
          <div className="quiz-warn" role="alert">
            {WARNING}
          </div>
        )}

        <div
          className="d-flex justify-content-between align-items-center mb-3 sticky-top py-2"
          style={{
            top: 72,
            background: 'rgba(245,243,255,.9)',
            zIndex: 5
          }}
        >
          <span className="fw-bold">
            {Object.keys(answers).length}/{questions.length} answered
          </span>

          <span className={`timer ${left < 60 ? 'low' : ''}`}>
            <Clock size={18} /> {mm}:{ss}
          </span>
        </div>

        {questions.map((q, n) => (
          <div className="q-card" key={q.id}>
            <b>{n + 1}. {q.question}</b>

            {q.options.map((o, i) => (
              <button
                key={i}
                className={`q-opt ${answers[q.id] === i ? 'sel' : ''}`}
                onClick={() => pick(q.id, i)}
              >
                <span className="dot" />
                {o}
              </button>
            ))}
          </div>
        ))}

        <button
          className="btn-sp"
          disabled={busy}
          onClick={submit}
        >
          {busy ? 'Submitting…' : 'Submit assessment'}
        </button>
      </div>
    )
  }

  // INTRO PAGE
  const locked = data.adaptive.required

  return (
    <div>
      {err && (
        <div className="alert-sp err mb-3">
          {err}
        </div>
      )}

      <div className="card-sp text-center">
        <h4>{course.title} – Assessment</h4>

        <p className="text-muted mb-1">
          {data.question_count} multiple-choice questions ·
          {data.exam_seconds / 60} minutes ·
          pass mark {data.pass_percent}%
        </p>

        <p className="text-muted small">
          Passing completes this course and unlocks the next one.
          Copying and screenshots are not allowed during the quiz.
        </p>

        {data.status === 'completed' && (
          <div className="alert-sp ok mb-3">
            You already passed this course. You may retake it to practise.
          </div>
        )}

        {locked ? (
          <div className="alert-sp info mb-0">
            You did not pass last time. Complete your Adaptive Learning Path
            to unlock the retake.

            <div className="mt-2">
              <button
                className="btn-sp sm"
                onClick={onAdaptive}
              >
                <Compass size={16} /> Open Adaptive Learning Path
              </button>
            </div>
          </div>
        ) : (
          <button className="btn-sp" onClick={start}>
            {data.attempts.length
              ? 'Retake assessment'
              : 'Start assessment'}
          </button>
        )}

        {data.attempts.length > 0 && (
          <div className="mt-4 small text-muted">
            Previous attempts:{' '}
            {data.attempts.map((a) => (
              <span
                key={a.id}
                className={`pill ms-1 ${a.passed ? 'completed' : 'missing'}`}
              >
                {Math.round(a.percentage)}%
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
