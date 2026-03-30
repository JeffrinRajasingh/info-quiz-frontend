import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { apiRequest } from '../lib/api'
import { formatPlayedAt } from '../lib/quiz'
import { useAuth } from '../hooks/useAuth'

const categoryLabels = [
  'CS Basics',
  'Programming',
  'Web Basics',
  'Data Basics',
  'Networking',
  'AI Basics',
  'AI Tools',
  'Cyber Safety',
  'Infosys',
  'Student Skills',
]

export function HomePage() {
  const { isAuthenticated, user } = useAuth()
  const [leaderboard, setLeaderboard] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let ignore = false

    apiRequest('/api/leaderboard?limit=5')
      .then((payload) => {
        if (!ignore) {
          setLeaderboard(payload.players)
        }
      })
      .catch(() => {
        if (!ignore) {
          setLeaderboard([])
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [])

  const champion = leaderboard[0]

  return (
    <div className="main-stage">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Multiplayer fill-in-the-blank challenge</p>
          <h1>Precision Sprint</h1>
          <p className="hero-description">
            Sign in, race the timer, solve letter-box clues, and chase the top
            spot on the live leaderboard.
          </p>

          <div className="button-row">
            <Link className="primary-button nav-button" to={isAuthenticated ? '/quiz' : '/signup'}>
              {isAuthenticated ? 'Enter quiz room' : 'Create account'}
            </Link>
            <Link className="ghost-button nav-button" to="/leaderboard">
              View leaderboard
            </Link>
          </div>
        </div>

        <div className="hero-metrics-grid">
          <article className="hero-metric">
            <span>Live champion</span>
            <strong>
              {champion ? `${champion.name} - ${champion.bestScore} pts` : 'Be the first on the board'}
            </strong>
            <small>
              {champion
                ? `Last played ${formatPlayedAt(champion.lastPlayedAt)}`
                : 'No recorded games yet'}
            </small>
          </article>
          <article className="hero-metric">
            <span>Your status</span>
            <strong>{isAuthenticated ? `${user.name} is ready` : 'Login required to compete'}</strong>
            <small>
              {isAuthenticated
                ? `${user.bestScore} pts best across ${user.gamesPlayed} runs`
                : 'Create an account to save scores and appear on the leaderboard'}
            </small>
          </article>
          <article className="hero-metric">
            <span>Game format</span>
            <strong>30 questions | 20s each</strong>
            <small>20 easy, 6 medium, 4 hard with hints, score bonuses, and ranking.</small>
          </article>
        </div>
      </section>

      <section className="stage-card page-grid">
        <div className="page-column">
          <p className="eyebrow">Match flow</p>
          <h2>Three quick steps stand between you and the top of the board.</h2>
          <p className="intro-description">
            Create your account, enter a timed round, and build the highest score
            you can before the clock runs out. Every fast answer and strong streak
            gives you a better shot at climbing the leaderboard.
          </p>

          <div className="feature-grid">
            <article className="summary-tile">
              <span>Step 1</span>
              <strong>Create your player profile</strong>
              <small>Save your best runs, return anytime, and keep your progress attached to your name.</small>
            </article>
            <article className="summary-tile">
              <span>Step 2</span>
              <strong>Solve under pressure</strong>
              <small>Work through fill-in-the-blank prompts with letter boxes, hints, and a live timer.</small>
            </article>
            <article className="summary-tile">
              <span>Step 3</span>
              <strong>Push your rank higher</strong>
              <small>Strong scores move you up the leaderboard and put pressure on the current champion.</small>
            </article>
          </div>
        </div>

        <aside className="intro-side-card">
          <p className="eyebrow">Question bank</p>
          <div className="category-cloud">
            {categoryLabels.map((label) => (
              <span className="pill" key={label}>
                {label}
              </span>
            ))}
          </div>

          <div className="score-note">
            <strong>{loading ? 'Loading leaderboard...' : `${leaderboard.length} ranked players`}</strong>
            <span>
              Preview of active competition
            </span>
          </div>

          <div className="leaderboard-preview">
            {leaderboard.length > 0 ? (
              leaderboard.map((player) => (
                <article className="leaderboard-preview__row" key={player.id}>
                  <span>#{player.rank}</span>
                  <strong>{player.name}</strong>
                  <small>{player.bestScore} pts</small>
                </article>
              ))
            ) : (
              <p className="empty-copy">Scores will appear here after the first completed games.</p>
            )}
          </div>
        </aside>
      </section>
    </div>
  )
}
