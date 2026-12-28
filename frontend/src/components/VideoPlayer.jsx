
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Play,
  Pause,
  CheckCircle2,
  Maximize2,
  Minimize2
} from 'lucide-react'

let youtubeApiPromise = null

function loadYouTubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT)

  if (!youtubeApiPromise) {
    youtubeApiPromise = new Promise((resolve) => {
      const previousCallback = window.onYouTubeIframeAPIReady

      window.onYouTubeIframeAPIReady = () => {
        previousCallback?.()
        resolve(window.YT)
      }

      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const script = document.createElement('script')
        script.src = 'https://www.youtube.com/iframe_api'
        document.head.appendChild(script)
      }
    })
  }

  return youtubeApiPromise
}

function getYouTubeId(url) {
  try {
    const parsed = new URL(url)

    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.split('/').filter(Boolean)[0] || null
    }

    if (
      parsed.hostname.includes('youtube.com') ||
      parsed.hostname.includes('youtube-nocookie.com')
    ) {
      if (parsed.searchParams.get('v')) {
        return parsed.searchParams.get('v')
      }

      const parts = parsed.pathname.split('/').filter(Boolean)

      if (['embed', 'shorts', 'live'].includes(parts[0])) {
        return parts[1] || null
      }
    }
  } catch {
    return null
  }

  return null
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'

  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)

  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export default function VideoPlayer({
  src,
  script,
  completed,
  autoPlay,
  onComplete
}) {
  const videoRef = useRef(null)
  const youtubeRef = useRef(null)
  const youtubePlayer = useRef(null)
  const wrapperRef = useRef(null)

  const maxTime = useRef(0)
  const timerRef = useRef(null)
  const finishedRef = useRef(false)

  const [playing, setPlaying] = useState(false)
  const [pct, setPct] = useState(completed ? 100 : 0)
  const [done, setDone] = useState(completed)
  const [error, setError] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const youtubeId = useMemo(() => getYouTubeId(src || ''), [src])
  const isYouTube = Boolean(youtubeId)

  const sentences = useMemo(
    () =>
      (script || '')
        .match(/[^.!?]*[.!?]*/g)
        ?.map((s) => s.trim())
        .filter(Boolean) || [],
    [script]
  )

  const canSpeak =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    sentences.length > 0

  const synth = canSpeak ? window.speechSynthesis : null

  const finishLesson = () => {
    if (finishedRef.current || completed) return

    finishedRef.current = true
    setDone(true)
    setPct(100)
    setPlaying(false)
    setCurrentTime(duration || currentTime)
    onComplete?.()
  }

  // Reset when a different lesson opens.
  useEffect(() => {
    maxTime.current = 0
    finishedRef.current = false

    setPct(completed ? 100 : 0)
    setDone(completed)
    setPlaying(false)
    setError(false)
    setCurrentTime(0)
    setDuration(0)

    return () => {
      synth?.cancel()
      clearInterval(timerRef.current)
    }
  }, [src])

  // Fullscreen state.
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  // YouTube player.
  useEffect(() => {
    if (!isYouTube || !youtubeRef.current) return

    let cancelled = false
    let player = null

    loadYouTubeAPI()
      .then((YT) => {
        if (cancelled || !youtubeRef.current) return

        player = new YT.Player(youtubeRef.current, {
          videoId: youtubeId,

          playerVars: {
            autoplay: autoPlay ? 1 : 0,
            controls: 1,
            disablekb: completed ? 0 : 1,
            fs: 1,
            rel: 0,
            playsinline: 1,
            modestbranding: 1
          },

          events: {
            onReady: (event) => {
              if (cancelled) return

              youtubePlayer.current = event.target

              const iframe = event.target.getIframe()
              iframe.style.width = '100%'
              iframe.style.height = '100%'

              setDuration(event.target.getDuration() || 0)

              if (autoPlay && !completed) {
                event.target.playVideo()
              }
            },

            onStateChange: (event) => {
              if (cancelled) return

              if (event.data === YT.PlayerState.PLAYING) {
                setPlaying(true)

                clearInterval(timerRef.current)

                timerRef.current = setInterval(() => {
                  const current = event.target.getCurrentTime()
                  const total = event.target.getDuration()

                  if (!total) return

                  if (
                    !completed &&
                    current > maxTime.current + 1.5
                  ) {
                    event.target.seekTo(maxTime.current, true)
                    return
                  }

                  if (current > maxTime.current) {
                    maxTime.current = current
                  }

                  setCurrentTime(current)
                  setDuration(total)
                  setPct((current / total) * 100)
                }, 250)
              }

              if (event.data === YT.PlayerState.PAUSED) {
                setPlaying(false)
                clearInterval(timerRef.current)
              }

              if (event.data === YT.PlayerState.ENDED) {
                clearInterval(timerRef.current)
                finishLesson()
              }
            },

            onError: () => setError(true)
          }
        })
      })
      .catch(() => setError(true))

    return () => {
      cancelled = true
      clearInterval(timerRef.current)

      if (player?.destroy) {
        player.destroy()
      }

      youtubePlayer.current = null
    }
  }, [youtubeId, isYouTube, autoPlay, completed])

  // MP4 narration.
  const speak = () => {
    if (!synth || !sentences.length) return

    synth.cancel()

    sentences.forEach((sentence) => {
      const utterance = new SpeechSynthesisUtterance(sentence)
      utterance.rate = 0.95
      utterance.lang = 'en-US'
      synth.speak(utterance)
    })
  }

  const toggle = () => {
    if (isYouTube) {
      const player = youtubePlayer.current
      if (!player) return

      if (playing) {
        player.pauseVideo()
      } else {
        player.playVideo()
      }

      return
    }

    const video = videoRef.current
    if (!video) return

    if (video.paused) {
      video.play().catch(() => setError(true))
    } else {
      video.pause()
    }
  }

  const onMP4Play = () => {
    setPlaying(true)

    if (canSpeak && !finishedRef.current) {
      if (videoRef.current.currentTime < 0.5) {
        speak()
      } else {
        synth.resume()
      }
    }
  }

  const onMP4Pause = () => {
    setPlaying(false)

    if (canSpeak && !videoRef.current.ended) {
      synth.pause()
    }
  }

  const onMP4Time = () => {
    const video = videoRef.current
    if (!video?.duration) return

    if (!video.seeking && video.currentTime > maxTime.current) {
      maxTime.current = video.currentTime
    }

    setCurrentTime(video.currentTime)
    setDuration(video.duration)

    if (!done) {
      setPct((video.currentTime / video.duration) * 100)
    }
  }

  const onMP4Seeking = () => {
    const video = videoRef.current

    if (
      !done &&
      video.currentTime > maxTime.current + 0.4
    ) {
      video.currentTime = maxTime.current
    }
  }

  const onMP4Rate = () => {
    if (!done && videoRef.current.playbackRate !== 1) {
      videoRef.current.playbackRate = 1
    }
  }

  const onMP4Ended = () => {
    synth?.cancel()
    finishLesson()
  }

  // Fullscreen button.
  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await wrapperRef.current?.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch (err) {
      console.error('Fullscreen is not available:', err)
    }
  }

  return (
    <div
      ref={wrapperRef}
      className={`video-wrap ${isFullscreen ? 'video-fullscreen' : ''}`}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'relative',
        background: '#080808',
        borderRadius: isFullscreen ? 0 : '18px',
        overflow: 'hidden',
        width: isFullscreen ? '100vw' : '100%',
        height: isFullscreen ? '100vh' : 'auto',
        maxWidth: isFullscreen ? 'none' : '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center'
      }}
    >
      {isYouTube ? (
        <div
          ref={youtubeRef}
          className="video-media"
          style={{
            width: '100%',
            height: isFullscreen ? 'calc(100vh - 65px)' : 'auto',
            aspectRatio: isFullscreen ? 'auto' : '16 / 9',
            background: '#000'
          }}
        />
      ) : (
        <video
          ref={videoRef}
          className="video-media"
          src={src}
          autoPlay={autoPlay}
          playsInline
          controls={done}
          controlsList="nodownload noplaybackrate"
          onTimeUpdate={onMP4Time}
          onSeeking={onMP4Seeking}
          onRateChange={onMP4Rate}
          onEnded={onMP4Ended}
          onError={() => setError(true)}
          onPlay={onMP4Play}
          onPause={onMP4Pause}
          onClick={!done ? toggle : undefined}
          style={{
            display: 'block',
            width: '100%',
            height: isFullscreen ? 'calc(100vh - 65px)' : 'auto',
            maxWidth: '100%',
            aspectRatio: isFullscreen ? 'auto' : '16 / 9',
            objectFit: 'contain',
            background: '#000'
          }}
        />
      )}

      {error && (
        <div className="p-3 text-white bg-danger small">
          Video could not be loaded. Check the video URL or video availability.
        </div>
      )}

      <div
        className="video-bar"
        style={{
          flexShrink: 0,
          minHeight: '65px',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '10px 16px',
          background: '#1b0c3c',
          width: '100%'
        }}
      >
        {!done && (
          <button
            className="vbtn"
            onClick={toggle}
            aria-label="Play or pause"
          >
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
        )}

        <div className="pbar" style={{ flex: 1 }}>
          <div
            className="pbar-fill"
            style={{
              width: `${pct}%`,
              transition: 'none'
            }}
          />
        </div>

        <span
          className="small fw-semibold text-white"
          style={{ whiteSpace: 'nowrap' }}
        >
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <button
          type="button"
          className="vbtn"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Minimize video' : 'Maximize video'}
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        >
          {isFullscreen
            ? <Minimize2 size={18} />
            : <Maximize2 size={18} />}
        </button>

        {done && (
          <>
            <CheckCircle2 size={20} color="#4ade80" />
            <span className="small fw-semibold text-white">
              Lesson completed
            </span>
          </>
        )}
      </div>
    </div>
  )
}
