import { createContext, useContext, useEffect, useState } from 'react'
import { api, USER_KEY, ADMIN_KEY } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!localStorage.getItem(USER_KEY)) { setLoading(false); return }
    api('/auth/me').then((d) => setUser(d.user)).catch(() => localStorage.removeItem(USER_KEY)).finally(() => setLoading(false))
  }, [])

  const login = async (email, password) => {
    const d = await api('/auth/login', { method: 'POST', body: { email, password } })
    if (d.role === 'admin') { localStorage.setItem(ADMIN_KEY, d.token); return 'admin' }
    localStorage.setItem(USER_KEY, d.token); setUser(d.user); return 'user'
  }
  const register = async (form) => {
    const d = await api('/auth/register', { method: 'POST', body: form })
    localStorage.setItem(USER_KEY, d.token); setUser(d.user); return d
  }
  const logout = () => { localStorage.removeItem(USER_KEY); setUser(null) }
  const refresh = async () => { const d = await api('/auth/me'); setUser(d.user) }

  return <AuthContext.Provider value={{ user, loading, login, register, logout, refresh, setUser }}>{children}</AuthContext.Provider>
}
