import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ADMIN_KEY } from '../services/api'

// role="user" needs a learner login; role="admin" needs an admin token.
export default function ProtectedRoute({ children, role = 'user' }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (role === 'admin') {
    return localStorage.getItem(ADMIN_KEY) ? children : <Navigate to="/login" replace />
  }
  if (loading) return <div className="page-loader"><div className="spinner" /></div>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}
