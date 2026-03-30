import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api'
import { formatPlayedAt } from '../lib/quiz'
import { useAuth } from '../hooks/useAuth'

export function LeaderboardPage() {
  const { isAuthenticated } = useAuth()
  const [players, setPlayers] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let ignore = false

    apiRequest('/api/leaderboard?limit=20')
      .then((payload) => {
        if (!ignore) {
          setPlayers(payload.players)
        }
      })
      .catch((error) => {
        if (!ignore) {
          setErrorMessage(error.message)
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

  return (
    <div className="main-stage">
      <section className="stage-card leaderboard-card">
        <div className="results-header">
          <div>
            <p className="eyebrow">Leaderboard</p>
            <h2>Top quiz performers</h2>
            <p className="feedback-description">
              Best scores are ranked first. Each row represents a real logged-in user
              with persisted results from MongoDB.
            </p>
          </div>

          <div className="button-row">
            <Link className="ghost-button nav-button" to="/">
              Back home
            </Link>
            <Link className="primary-button nav-button" to={isAuthenticated ? '/quiz' : '/login'}>
              {isAuthenticated ? 'Play now' : 'Login to compete'}
            </Link>
          </div>
        </div>

        {loading && (
          <div className="empty-state">
            <p>Loading the latest leaderboard...</p>
          </div>
        )}

        {!loading && errorMessage && (
          <div className="empty-state">
            <p>{errorMessage}</p>
          </div>
        )}

        {!loading && !errorMessage && players.length === 0 && (
          <div className="empty-state">
            <p>No leaderboard entries yet. The first completed run will appear here.</p>
          </div>
        )}

        {!loading && !errorMessage && players.length > 0 && (
          <div className="leaderboard-table">
            {players.map((player) => (
              <article className="leaderboard-table__row" key={player.id}>
                <div className="leaderboard-table__rank">#{player.rank}</div>
                <div className="leaderboard-table__player">
                  <strong>{player.name}</strong>
                  <span>Played {player.gamesPlayed} runs</span>
                </div>
                <div className="leaderboard-table__metric">
                  <strong>{player.bestScore}</strong>
                  <span>best score</span>
                </div>
                <div className="leaderboard-table__metric">
                  <strong>{player.totalCorrectAnswers}</strong>
                  <span>correct answers</span>
                </div>
                <div className="leaderboard-table__metric">
                  <strong>{formatPlayedAt(player.lastPlayedAt)}</strong>
                  <span>last played</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
