
import { useRef } from 'react'

export default function Tilt({ children, className = '', max = 9 }) {
  const ref = useRef(null)

  const move = (e) => {
    const el = ref.current
    const r = el.getBoundingClientRect()

    const px = (e.clientX - r.left) / r.width
    const py = (e.clientY - r.top) / r.height

    el.style.setProperty('--rx', `${((0.5 - py) * max).toFixed(2)}deg`)
    el.style.setProperty('--ry', `${((px - 0.5) * max).toFixed(2)}deg`)
    el.style.setProperty('--gx', `${(px * 100).toFixed(0)}%`)
    el.style.setProperty('--gy', `${(py * 100).toFixed(0)}%`)
  }

  const leave = () => {
    const el = ref.current
    el.style.setProperty('--rx', '0deg')
    el.style.setProperty('--ry', '0deg')
  }

  return (
    <div
      ref={ref}
      className={`tilt ${className}`}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
    </div>
  )
}
