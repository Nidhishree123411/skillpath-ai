
import { useEffect, useState } from 'react'
import { Compass, Lightbulb, CheckCircle2, XCircle } from 'lucide-react'
import { api } from '../services/api'
import ProgressBar from './ProgressBar'

// AI adaptive learning path - shown ONLY after a failed assessment.
export default function AdaptivePath({ course, userCareerId, onDone }) {
  const [plan, setPlan] = useState(null)
  const [answers, setAnswers] = useState({})
  const [res, setRes] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  // Keep requests connected to the selected career journey.
  const query = userCareerId
    ? `?user_career_id=${encodeURIComponent(userCareerId)}`
    : ''

  const load = () => {
    setErr('')
    setPlan(null)

    api(`/courses/${course.id}/adaptive${query}`)
      .then((d) => {
        setPlan(d)
        setAnswers({})
        setRes(null)
      })
      .catch((e) => setErr(e.message))
  }

  useEffect(() => {
    load()
  }, [course.id, userCareerId])

  const submit = async () => {
    setBusy(true)
    setErr('')

    try {
      setRes(
        await api(`/courses/${course.id}/adaptive/check${query}`, {
          method: 'POST',
          body: { answers }
        })
      )
    } catch (e) {
      setErr(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (err && !plan) {
    return <div className="alert-sp err">{err}</div>
  }

  if (!plan) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    )
  }

  const all =
    plan.checkpoint.length > 0 &&
    plan.checkpoint.every((q) => answers[q.id] !== undefined)

  return (
    <div>
      <div
        className="card-sp mb-4"
        style={{ borderLeft: '5px solid #7c3aed' }}
      >
        <h4>
          <Compass color="#7c3aed" /> Your Adaptive Learning Path
        </h4>

        <p className="text-muted mb-3">
          You scored {Math.round(plan.score)}%. Instead of repeating the same
          videos and notes, AI analysed your answers and re-planned your
          learning around the topics you have not mastered yet.
        </p>

        {plan.mastery.map((m) => (
          <div className="mb-2" key={m.topic}>
            <ProgressBar
              value={m.accuracy}
              label={`${m.topic} – mastery`}
              color={
                m.accuracy < 50
                  ? '#dc2626'
                  : m.accuracy < 80
                    ? '#f59e0b'
                    : '#16a34a'
              }
            />
          </div>
        ))}
      </div>

      {plan.steps.map((s, i) => (
        <div key={s.topic} className="card-sp mb-3">
          <div className="d-flex justify-content-between flex-wrap gap-2">
            <h5>
              Step {i + 1}: Focus on “{s.topic}”
            </h5>

            <span className="pill missing">
              {s.correct}/{s.total} correct
            </span>
          </div>

          {s.mistakes.length > 0 && (
            <>
              <b className="small">Where you went wrong</b>

              {s.mistakes.map((m) => (
                <div className="wrong-box mt-2" key={m.question}>
                  <b>{m.question}</b>

                  <div className="small mt-1">
                    Your answer:{' '}
                    <span className="text-danger">
                      {m.your_answer}
                    </span>
                    {' · '}Correct:{' '}
                    <span className="text-success fw-bold">
                      {m.correct_answer}
                    </span>
                  </div>
                </div>
              ))}
            </>
          )}

          {s.tip && (
            <div className="tip-box mt-3">
              <Lightbulb size={18} />
              <span>
                <b>New way to remember it:</b> {s.tip}
              </span>
            </div>
          )}
        </div>
      ))}

      <div className="card-sp mb-3">
        <h5>Checkpoint – prove you understand</h5>

        <p className="text-muted small">
          Score at least {plan.pass_percent}% to unlock your assessment retake.
        </p>

        {plan.checkpoint.map((q, n) => (
          <div
            className="q-card"
            key={q.id}
            style={{
              boxShadow: 'none',
              border: '1px solid #ede9fe'
            }}
          >
            <b>
              {n + 1}. {q.question}
            </b>

            {q.options.map((o, i) => (
              <button
                key={i}
                disabled={!!res}
                className={`q-opt ${answers[q.id] === i ? 'sel' : ''}`}
                onClick={() =>
                  setAnswers({ ...answers, [q.id]: i })
                }
              >
                <span className="dot" />
                {o}
              </button>
            ))}

            {res &&
              (() => {
                const f = res.feedback.find(
                  (x) => x.question === q.question
                )

                return f ? (
                  <div
                    className={`small mt-2 fw-semibold ${
                      f.ok ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {f.ok ? (
                      <>
                        <CheckCircle2 size={15} /> Correct
                      </>
                    ) : (
                      <>
                        <XCircle size={15} /> Correct answer:{' '}
                        {f.correct_answer}
                      </>
                    )}
                  </div>
                ) : null
              })()}
          </div>
        ))}

        {err && (
          <div className="alert-sp err my-2">
            {err}
          </div>
        )}

        {!res && (
          <button
            className="btn-sp"
            disabled={!all || busy}
            onClick={submit}
          >
            {busy ? 'Checking…' : 'Submit checkpoint'}
          </button>
        )}

        {res && res.passed && (
          <div className="alert-sp ok mt-3">
            🎉 Checkpoint passed ({res.percentage}%). Your assessment retake
            is unlocked.

            <div className="mt-2">
              <button className="btn-sp sm" onClick={onDone}>
                Retake assessment now
              </button>
            </div>
          </div>
        )}

        {res && !res.passed && (
          <div className="alert-sp err mt-3">
            You scored {res.percentage}%. Review the explanations above and
            try again.

            <div className="mt-2">
              <button className="btn-sp sm" onClick={load}>
                Try the checkpoint again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
