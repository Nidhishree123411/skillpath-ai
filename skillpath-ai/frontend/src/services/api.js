// Small fetch wrapper. User and admin tokens are stored separately.
export const USER_KEY = 'sp_token'
export const ADMIN_KEY = 'sp_admin_token'

export async function api(path, { method = 'GET', body, blob } = {}) {
  const token = localStorage.getItem(path.startsWith('/admin') ? ADMIN_KEY : USER_KEY)
  const res = await fetch('/api' + path, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  if (blob) {
    if (!res.ok) throw new Error('Download failed')
    return res.blob()
  }
  let data = {}
  try { data = await res.json() } catch { /* empty body */ }
  if (!res.ok) throw new Error(data.error || 'Request failed. Is the Flask backend running?')
  return data
}

export async function downloadCertificate(id, code) {
  const blob = await api(`/certificates/${id}/download`, { blob: true })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `SkillPath_Certificate_${code || id}.pdf`
  a.click()
  URL.revokeObjectURL(url)
}
