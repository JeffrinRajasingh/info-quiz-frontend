import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function ProtectedRoute() {
  const { authReady, isAuthenticated } = useAuth()
  const location = useLocation()

  if (!authReady) {
    return (
      <section className="stage-card state-card">
        <p className="eyebrow">Checking session</p>
        <h2>Loading your player profile...</h2>
        <p>Verifying your login before opening the quiz room.</p>
      </section>
    )
  }

  if (!isAuthenticated) {
    return <Navigate replace state={{ from: location.pathname }} to="/login" />
  }

  return <Outlet />
}
