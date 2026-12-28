
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  PlayCircle,
  FileText,
  ClipboardCheck,
  Lock,
  CheckCircle2,
  Clock,
  Compass
} from 'lucide-react'

import { api } from '../services/api'
import VideoPlayer from '../components/VideoPlayer'
import Notes from '../components/Notes'
import Assessment from '../components/Assessment'
import AdaptivePath from '../components/AdaptivePath'
import ProgressBar from '../components/ProgressBar'

export default function Course() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()

  const userCareerId = searchParams.get('user_career_id')

  const query = userCareerId
    ? `?user_career_id=${encodeURIComponent(userCareerId)}`
    : ''

  const [data, setData] = useState(null)
  const [tab, setTab] = useState('videos')
  const [active, setActive] = useState(0)
  const [autoplay, setAutoplay] = useState(false)
  const [err, setErr] = useState('')

  const load = async () => {
    const d = await api(`/courses/${id}${query}`)
    setData(d)
    return d
  }

  useEffect(() => {
    let cancelled = false

    setData(null)
    setErr('')
    setActive(0)
    setAutoplay(false)

    api(`/courses/${id}${query}`)
      .then((d) => {
        if (cancelled) return

        setData(d)

        const first = d.lessons.findIndex(
          (lesson) => !lesson.completed
        )

        setActive(first < 0 ? 0 : first)

        if (d.adaptive.required) {
          setTab('adaptive')
        } else if (d.notes_viewed) {
          setTab('assessment')
        } else if (d.all_lessons_done) {
          setTab('notes')
        } else {
          setTab('videos')
        }
      })
      .catch((e) => {
        if (!cancelled) setErr(e.message)
      })

    return () => {
      cancelled = true
    }
  }, [id, userCareerId])

  const onLessonDone = async (lesson) => {
    try {
      await api(
        `/lessons/${lesson.id}/complete${query}`,
        { method: 'POST' }
      )

      const d = await load()

      const next = d.lessons.findIndex(
        (l) => !l.completed
      )

      if (next >= 0) {
        setAutoplay(true)
        setTimeout(() => setActive(next), 1200)
      } else {
        setTimeout(() => setTab('notes'), 1200)
      }
    } catch (e) {
      setErr(e.message)
    }
  }

  if (err) {
    return (
      <div className="page container">
        <div className="alert-sp err mb-3">{err}</div>
        <Link to="/roadmap" className="btn-sp sm">
          Back to roadmap
        </Link>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="page-loader">
        <div className="spinner" />
      </div>
    )
  }

  const { course, lessons } = data

  const doneCount = lessons.filter(
    (lesson) => lesson.completed
  ).length

  const lesson = lessons[active]

  const notesOpen = data.all_lessons_done
  const testOpen = data.notes_viewed

  return (
    <div className="page">
      <div className="container">

        <Link to="/roadmap" className="small fw-bold">
          ← Back to My Roadmap
        </Link>

        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 mt-2 mb-3">
          <div>
            <h2 className="fw-bold mb-1">
              {course.title}
            </h2>

            <p className="text-muted mb-0">
              {course.description}
            </p>
          </div>

          <span className={`pill ${data.status}`}>
            {data.status === 'completed'
              ? 'Completed'
              : 'In progress'}
          </span>
        </div>

        <div className="card-sp mb-4 py-3">
          <div className="row g-3 align-items-center">

            <div className="col-md-6">
              <b className="small">Learning objectives</b>

              <ul className="mb-0 small">
                {course.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>

            <div className="col-md-6">
              <ProgressBar
                value={
                  lessons.length
                    ? (doneCount / lessons.length) * 100
                    : 0
                }
                label={`Videos completed: ${doneCount}/${lessons.length}`}
              />
            </div>

          </div>
        </div>

        <div className="tabs-sp">

          <button
            className={tab === 'videos' ? 'active' : ''}
            onClick={() => setTab('videos')}
          >
            <PlayCircle size={17} />
            Video lessons
          </button>

          <button
            className={tab === 'notes' ? 'active' : ''}
            disabled={!notesOpen}
            onClick={() => setTab('notes')}
          >
            {notesOpen
              ? <FileText size={17} />
              : <Lock size={15} />}
            Notes
          </button>

          <button
            className={tab === 'assessment' ? 'active' : ''}
            disabled={!testOpen}
            onClick={() => setTab('assessment')}
          >
            {testOpen
              ? <ClipboardCheck size={17} />
              : <Lock size={15} />}
            Assessment
          </button>

          {data.adaptive.required && (
            <button
              className={tab === 'adaptive' ? 'active' : ''}
              onClick={() => setTab('adaptive')}
            >
              <Compass size={17} />
              Adaptive Path
            </button>
          )}

        </div>

        {tab === 'videos' && lesson && (
          <div className="row g-4">

            <div className="col-lg-8">

              <VideoPlayer
                key={lesson.id}
                src={lesson.video_url}
                script={lesson.script}
                completed={lesson.completed}
                autoPlay={autoplay}
                onComplete={() => onLessonDone(lesson)}
              />

              <h5 className="mt-3">
                {lesson.title}
              </h5>

              <p className="text-muted small">
                <Clock size={14} />
                {' '}Under 1 minute with audio narration ·
                watch fully – skipping is disabled.
                The next video starts automatically.
              </p>

              {data.all_lessons_done && (
                <button
                  className="btn-sp sm"
                  onClick={() => setTab('notes')}
                >
                  Go to notes →
                </button>
              )}

            </div>

            <div className="col-lg-4">
              <div className="card-sp">

                <h6 className="mb-3">Lessons</h6>

                {lessons.map((l, i) => (
                  <div
                    key={l.id}
                    className={`lesson-row ${
                      i === active ? 'active' : ''
                    } ${!l.unlocked ? 'off' : ''}`}
                    role="button"
                    onClick={() => {
                      if (l.unlocked) {
                        setActive(i)
                        setAutoplay(false)
                      }
                    }}
                  >
                    {l.completed ? (
                      <CheckCircle2
                        size={20}
                        color="#16a34a"
                      />
                    ) : l.unlocked ? (
                      <PlayCircle
                        size={20}
                        color="#7c3aed"
                      />
                    ) : (
                      <Lock size={18} />
                    )}

                    <div className="small fw-semibold">
                      {l.title}
                    </div>
                  </div>
                ))}

                <div className="small text-muted mt-2">
                  Notes unlock after all videos are completed.
                </div>

              </div>
            </div>

          </div>
        )}

        {tab === 'notes' && notesOpen && (
          <Notes
            courseId={id}
            userCareerId={userCareerId}
            onViewed={() => load()}
          />
        )}

        {tab === 'assessment' && testOpen && (
          <Assessment
            course={course}
            data={data}
            userCareerId={userCareerId}
            onFinished={() => load()}
            onAdaptive={() =>
              load().then(() => setTab('adaptive'))
            }
          />
        )}

        {tab === 'adaptive' && data.adaptive.required && (
          <AdaptivePath
            course={course}
            userCareerId={userCareerId}
            onDone={() =>
              load().then(() => setTab('assessment'))
            }
          />
        )}

      </div>
    </div>
  )
}
