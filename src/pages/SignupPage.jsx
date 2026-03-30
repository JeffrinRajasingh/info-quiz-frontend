import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function SignupPage() {
  const navigate = useNavigate()
  const { authReady, isAuthenticated, signup } = useAuth()
  const [formState, setFormState] = useState({
    name: '',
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
      await signup(formState)
      navigate('/quiz')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="stage-card auth-card">
      <div className="auth-copy">
        <p className="eyebrow">Create player account</p>
        <h2>Join the leaderboard with your own profile.</h2>
        <p className="intro-description">
          Create a secure account and every completed run will be tied to your name.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field-group">
          <span>Name</span>
          <input
            className="form-input"
            onChange={(event) =>
              setFormState((current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Quiz master"
            type="text"
            value={formState.name}
          />
        </label>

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
            placeholder="At least 6 characters"
            type="password"
            value={formState.password}
          />
        </label>

        {errorMessage && <p className="form-error">{errorMessage}</p>}

        <div className="button-row">
          <button className="primary-button" disabled={submitting} type="submit">
            {submitting ? 'Creating account...' : 'Sign up'}
          </button>
        </div>

        <p className="form-footnote">
          Already have an account? <Link to="/login">Login here</Link>.
        </p>
      </form>
    </section>
  )
}
