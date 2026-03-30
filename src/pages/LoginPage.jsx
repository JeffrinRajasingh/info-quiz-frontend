import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { authReady, isAuthenticated, login } = useAuth()
  const [formState, setFormState] = useState({
    email: '',
    password: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  if (authReady && isAuthenticated) {
    return <Navigate replace to="/quiz" />
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setErrorMessage('')

    try {
      await login(formState)
      navigate(location.state?.from || '/quiz')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="stage-card auth-card">
      <div className="auth-copy">
        <p className="eyebrow">Welcome back</p>
        <h2>Login to continue your quiz run.</h2>
        <p className="intro-description">
          Your account stores best scores, recent activity, and leaderboard
          placement.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field-group">
          <span>Email</span>
          <input
            className="form-input"
            onChange={(event) =>
              setFormState((current) => ({ ...current, email: event.target.value }))
            }
            placeholder="player@example.com"
            type="email"
            value={formState.email}
          />
        </label>

        <label className="field-group">
          <span>Password</span>
          <input
            className="form-input"
            onChange={(event) =>
              setFormState((current) => ({ ...current, password: event.target.value }))
            }
            placeholder="Enter your password"
            type="password"
            value={formState.password}
          />
        </label>

        {errorMessage && <p className="form-error">{errorMessage}</p>}

        <div className="button-row">
          <button className="primary-button" disabled={submitting} type="submit">
            {submitting ? 'Logging in...' : 'Login'}
          </button>
        </div>

        <p className="form-footnote">
          No account yet? <Link to="/signup">Create one here</Link>.
        </p>
      </form>
    </section>
  )
}
