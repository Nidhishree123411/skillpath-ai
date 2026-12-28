export default function ProgressBar({ value = 0, label, color }) {
  return (
    <div className="pbar-wrap">
      {label && <div className="d-flex justify-content-between small fw-semibold mb-1"><span>{label}</span><span>{Math.round(value)}%</span></div>}
      <div className="pbar"><div className="pbar-fill" style={{ width: `${Math.min(100, value)}%`, ...(color ? { background: color } : {}) }} /></div>
    </div>
  )
}
