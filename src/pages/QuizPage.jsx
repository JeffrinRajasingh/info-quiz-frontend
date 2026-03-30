import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../lib/api'
import {
  calculateRoundScore,
  formatPlayedAt,
  getTemplateParts,
  isAnswerCorrect,
  shuffleQuestions,
} from '../lib/quiz'
import { useAuth } from '../hooks/useAuth'

const SESSION_QUESTION_COUNT = 30

function createIdleRunState() {
  return {
    phase: 'intro',
    sessionQuestions: [],
    currentIndex: 0,
    answer: '',
    timeLeft: 0,
    hintsShown: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    history: [],
    feedback: null,
  }
}

function resolveRound(question, answer, timeLeft, hintsShown, streak, options = {}) {
  const { timedOut = false, skipped = false } = options
  const effectiveTimeLeft = timedOut ? 0 : timeLeft
  const isCorrect =
    !timedOut && !skipped && isAnswerCorrect(question, answer)
  const nextStreak = isCorrect ? streak + 1 : 0
  const roundScore = isCorrect
    ? calculateRoundScore(question, effectiveTimeLeft, hintsShown, nextStreak)
    : 0

  return {
    nextStreak,
    roundScore,
    roundRecord: {
      id: question.id,
      prompt: question.template,
      answer: question.answer,
      playerAnswer: answer.trim(),
      isCorrect,
      roundScore,
      timeSpent: question.timeLimit - effectiveTimeLeft,
      hintsUsed: hintsShown,
      timedOut,
      skipped,
      category: question.category,
      explanation: question.fact,
    },
  }
}

function createLetterCells(answer, guess) {
  const answerChars = answer.split('')
  const guessChars = guess.split('')

  return answerChars.map((targetChar, index) => {
    if (targetChar === ' ') {
      return {
        id: `space-${index}`,
        kind: 'space',
      }
    }

    const value = guessChars[index] ?? ''

    return {
      id: `cell-${index}`,
      kind: 'letter',
      targetChar,
      value,
      isMatch: value.toLowerCase() === targetChar.toLowerCase(),
    }
  })
}

function LetterRack({ answer, guess, submitted = false }) {
  const cells = createLetterCells(answer, guess)
  const activeIndex = submitted
    ? -1
    : cells.findIndex((cell) => cell.kind === 'letter' && !cell.value)

  return (
    <div
      aria-hidden="true"
      className={`letter-rack ${submitted ? 'letter-rack--submitted' : 'letter-rack--typing'}`}
    >
      {cells.map((cell, index) => {
        if (cell.kind === 'space') {
          return <span className="letter-gap" key={cell.id}></span>
        }

        const state = submitted
          ? cell.isMatch
            ? 'correct'
            : 'incorrect'
          : cell.value
            ? 'filled'
            : 'empty'

        return (
          <span
            className={`letter-cell letter-cell--${state} ${!submitted && activeIndex === index ? 'letter-cell--active' : ''}`}
            key={cell.id}
            style={{ '--slot-delay': `${index * 55}ms` }}
          >
            <span className="letter-cell__char">{cell.value ? cell.value.toUpperCase() : ''}</span>
          </span>
        )
      })}
    </div>
  )
}

function SummaryTile({ label, value, helper }) {
  return (
    <article className="summary-tile">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{helper}</small>
    </article>
  )
}

function RoundRow({ round, index }) {
  return (
    <article
      className={`round-row ${round.isCorrect ? 'round-row--correct' : 'round-row--miss'}`}
    >
      <div className="round-row__index">{String(index + 1).padStart(2, '0')}</div>
      <div className="round-row__content">
        <p className="round-row__prompt">
          {round.prompt.replace('____', round.answer)}
        </p>
        <p className="round-row__meta">
          {round.isCorrect
            ? `Solved in ${round.timeSpent}s with ${round.hintsUsed} hint${round.hintsUsed === 1 ? '' : 's'}`
            : `Your answer: ${round.playerAnswer || 'No answer'} | Correct: ${round.answer}`}
        </p>
      </div>
      <div className="round-row__score">{round.isCorrect ? `+${round.roundScore}` : '0'} pts</div>
    </article>
  )
}

async function fetchQuiz(signal) {
  const payload = await apiRequest('/api/quiz', { signal })

  if (!Array.isArray(payload.questions) || payload.questions.length === 0) {
    throw new Error('Quiz service returned no questions.')
  }

  return payload
}

async function fetchLeaderboard(signal) {
  const payload = await apiRequest('/api/leaderboard?limit=15', { signal })

  if (!Array.isArray(payload.players)) {
    throw new Error('Leaderboard service returned invalid data.')
  }

  return payload.players
}

function formatRefreshTime(value) {
  if (!value) {
    return 'Not refreshed yet'
  }

  const refreshedAt = new Date(value)

  if (Number.isNaN(refreshedAt.getTime())) {
    return 'Not refreshed yet'
  }

  return refreshedAt.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
}

let answerAudioContext = null

function scheduleTone(audioContext, options) {
  const {
    type = 'sine',
    frequency,
    startTime,
    duration,
    peakGain,
    endFrequency = frequency,
    filterFrequency = 2200,
  } = options

  const oscillator = audioContext.createOscillator()
  const gainNode = audioContext.createGain()
  const filterNode = audioContext.createBiquadFilter()

  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, startTime)

  if (endFrequency !== frequency) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration)
  }

  filterNode.type = 'lowpass'
  filterNode.frequency.setValueAtTime(filterFrequency, startTime)
  gainNode.gain.setValueAtTime(0.0001, startTime)
  gainNode.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.018)
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration)

  oscillator.connect(filterNode)
  filterNode.connect(gainNode)
  gainNode.connect(audioContext.destination)
  oscillator.start(startTime)
  oscillator.stop(startTime + duration)
}

function playAnswerTone(isCorrect) {
  if (typeof window === 'undefined') {
    return
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext

  if (!AudioContextClass) {
    return
  }

  if (!answerAudioContext) {
    answerAudioContext = new AudioContextClass()
  }

  const audioContext = answerAudioContext

  if (audioContext.state === 'suspended') {
    void audioContext.resume()
  }

  const now = audioContext.currentTime

  if (isCorrect) {
    scheduleTone(audioContext, {
      type: 'sine',
      frequency: 587.33,
      endFrequency: 659.25,
      startTime: now,
      duration: 0.16,
      peakGain: 0.042,
      filterFrequency: 2600,
    })
    scheduleTone(audioContext, {
      type: 'triangle',
      frequency: 783.99,
      endFrequency: 880,
      startTime: now + 0.09,
      duration: 0.22,
      peakGain: 0.03,
      filterFrequency: 2400,
    })

    return
  }

  scheduleTone(audioContext, {
    type: 'sine',
    frequency: 246.94,
    endFrequency: 196,
    startTime: now,
    duration: 0.16,
    peakGain: 0.032,
    filterFrequency: 1200,
  })
  scheduleTone(audioContext, {
    type: 'triangle',
    frequency: 196,
    endFrequency: 164.81,
    startTime: now + 0.08,
    duration: 0.18,
    peakGain: 0.024,
    filterFrequency: 1000,
  })
}

function LiveLeaderboardPanel({
  players,
  loading,
  errorMessage,
  updatedAt,
  userId,
}) {
  const currentPlayer = players.find((player) => player.id === userId)

  return (
    <aside className="stage-card leaderboard-live-card">
      <div className="leaderboard-live-card__header">
        <div>
          <p className="eyebrow">Live leaderboard</p>
          <h2>Compete as you play</h2>
        </div>
        <span className="leaderboard-live-card__pulse">Refresh 8s</span>
      </div>

      <p className="intro-description">
        This board refreshes during the quiz so everyone can see the latest
        completed runs without leaving the room.
      </p>

      {currentPlayer && !loading && !errorMessage && (
        <div className="score-note leaderboard-live-card__summary">
          <strong>#{currentPlayer.rank} right now</strong>
          <span>{currentPlayer.bestScore} pts best score on the board</span>
        </div>
      )}

      {loading && (
        <div className="empty-state">
          <p>Loading live standings...</p>
        </div>
      )}

      {!loading && errorMessage && players.length === 0 && (
        <div className="empty-state">
          <p>{errorMessage}</p>
        </div>
      )}

      {!loading && !errorMessage && players.length === 0 && (
        <div className="empty-state">
          <p>No ranked players yet. The first completed run will appear here.</p>
        </div>
      )}

      {players.length > 0 && (
        <div className="leaderboard-live-list">
          {players.map((player) => {
            const isCurrentPlayer = player.id === userId
            const runLabel = player.gamesPlayed === 1 ? 'run' : 'runs'

            return (
              <article
                className={`leaderboard-live-row ${isCurrentPlayer ? 'leaderboard-live-row--current' : ''}`}
                key={player.id}
              >
                <div className="leaderboard-live-row__rank">#{player.rank}</div>
                <div className="leaderboard-live-row__player">
                  <strong>{isCurrentPlayer ? `${player.name} (you)` : player.name}</strong>
                  <span>{player.gamesPlayed} {runLabel}</span>
                </div>
                <div className="leaderboard-live-row__score">
                  <strong>{player.bestScore}</strong>
                  <span>best</span>
                </div>
              </article>
            )
          })}
        </div>
      )}
      <p className="leaderboard-live-card__footnote">
        Last refreshed {formatRefreshTime(updatedAt)}
      </p>
    </aside>
  )
}

export function QuizPage() {
  const { token, updateUser, user } = useAuth()
  const lastFeedbackSoundRef = useRef('')
  const [quizTitle, setQuizTitle] = useState('Precision Sprint')
  const [quizDescription, setQuizDescription] = useState(
    'Fill the blank, race the timer, and build streaks for bigger scores.',
  )
  const [questionBank, setQuestionBank] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [leaderboardPlayers, setLeaderboardPlayers] = useState([])
  const [leaderboardLoading, setLeaderboardLoading] = useState(true)
  const [leaderboardErrorMessage, setLeaderboardErrorMessage] = useState('')
  const [leaderboardUpdatedAt, setLeaderboardUpdatedAt] = useState('')
  const [runState, setRunState] = useState(createIdleRunState)
  const [recordBroken, setRecordBroken] = useState(false)
  const [saveState, setSaveState] = useState('idle')
  const [saveMessage, setSaveMessage] = useState('')

  const currentQuestion = runState.sessionQuestions[runState.currentIndex]
  const visibleHints = currentQuestion
    ? currentQuestion.hints.slice(0, runState.hintsShown)
    : []
  const hiddenHintCount = currentQuestion
    ? currentQuestion.hints.length - runState.hintsShown
    : 0
  const currentAnswerLength = currentQuestion ? currentQuestion.answer.length : 0
  const [beforeBlank, afterBlank] = currentQuestion
    ? getTemplateParts(currentQuestion.template)
    : ['', '']
  const correctCount = runState.history.filter((round) => round.isCorrect).length
  const averageTime = runState.history.length
    ? Math.round(
        runState.history.reduce((total, round) => total + round.timeSpent, 0) /
          runState.history.length,
      )
    : 0
  const perfectRounds = runState.history.filter(
    (round) => round.isCorrect && round.hintsUsed === 0,
  ).length
  const projectedScore = currentQuestion
    ? calculateRoundScore(
        currentQuestion,
        runState.timeLeft,
        runState.hintsShown,
        runState.streak + 1,
      )
    : 0
  const progressTotal = runState.sessionQuestions.length || questionBank.length
  const progressValue = progressTotal
    ? Math.round(((runState.currentIndex + 1) / progressTotal) * 100)
    : 0
  const timerRatio = currentQuestion ? runState.timeLeft / currentQuestion.timeLimit : 0
  const timerTone =
    timerRatio > 0.5 ? 'steady' : timerRatio > 0.25 ? 'warning' : 'danger'

  function applyQuizPayload(payload) {
    setQuizTitle(payload.title || 'Precision Sprint')
    setQuizDescription(
      payload.description ||
        'Fill the blank, race the timer, and build streaks for bigger scores.',
    )
    setQuestionBank(payload.questions)
  }

  function finalizeQuestion({ timedOut = false, skipped = false } = {}) {
    if (runState.phase !== 'playing' || !currentQuestion) {
      return
    }

    const { nextStreak, roundScore, roundRecord } = resolveRound(
      currentQuestion,
      runState.answer,
      runState.timeLeft,
      runState.hintsShown,
      runState.streak,
      { timedOut, skipped },
    )

    setRunState((previousState) => ({
      ...previousState,
      phase: 'review',
      score: previousState.score + roundScore,
      streak: nextStreak,
      bestStreak: Math.max(previousState.bestStreak, nextStreak),
      history: [...previousState.history, roundRecord],
      feedback: roundRecord,
    }))
  }

  const refreshLeaderboard = useEffectEvent(async ({ signal, background = false } = {}) => {
    if (!background) {
      setLeaderboardLoading(true)
    }

    try {
      const players = await fetchLeaderboard(signal)
      setLeaderboardPlayers(players)
      setLeaderboardErrorMessage('')
      setLeaderboardUpdatedAt(new Date().toISOString())
    } catch (error) {
      if (error.name === 'AbortError') {
        return
      }

      setLeaderboardErrorMessage(
        error.message || 'The live leaderboard could not be refreshed.',
      )
    } finally {
      if (!background) {
        setLeaderboardLoading(false)
      }
    }
  })

  async function submitScore(runSummary) {
    setSaveState('saving')
    setSaveMessage('Saving your score to the leaderboard...')

    try {
      const payload = await apiRequest('/api/scores', {
        method: 'POST',
        token,
        body: runSummary,
      })

      updateUser(payload.user)
      setSaveState('saved')
      setSaveMessage(
        payload.isPersonalBest
          ? 'New personal best saved to the leaderboard.'
          : 'Score saved to your account.',
      )
    } catch (error) {
      setSaveState('error')
      setSaveMessage(error.message || 'Your score could not be saved.')
    }
  }

  useEffect(() => {
    let ignore = false
    const controller = new AbortController()

    fetchQuiz(controller.signal)
      .then((payload) => {
        if (!ignore) {
          applyQuizPayload(payload)
        }
      })
      .catch((error) => {
        if (!ignore && error.name !== 'AbortError') {
          setErrorMessage(
            error.message ||
              'Quiz data could not load. Check the configured backend URL and try again.',
          )
        }
      })
      .finally(() => {
        if (!ignore) {
          setLoading(false)
        }
      })

    return () => {
      ignore = true
      controller.abort()
    }
  }, [])

  useEffect(() => {
    if (runState.phase !== 'finished') {
      return undefined
    }

    const controller = new AbortController()

    void refreshLeaderboard({ signal: controller.signal })

    return () => {
      controller.abort()
    }
  }, [runState.phase])

  useEffect(() => {
    if (runState.phase !== 'finished' || saveState !== 'saved') {
      return undefined
    }

    const controller = new AbortController()

    void refreshLeaderboard({ signal: controller.signal })

    return () => {
      controller.abort()
    }
  }, [runState.phase, saveState])

  const tick = useEffectEvent(() => {
    setRunState((previousState) => {
      if (previousState.phase !== 'playing') {
        return previousState
      }

      const activeQuestion = previousState.sessionQuestions[previousState.currentIndex]

      if (!activeQuestion) {
        return previousState
      }

      if (previousState.timeLeft <= 1) {
        const { nextStreak, roundScore, roundRecord } = resolveRound(
          activeQuestion,
          previousState.answer,
          0,
          previousState.hintsShown,
          previousState.streak,
          { timedOut: true },
        )

        return {
          ...previousState,
          phase: 'review',
          timeLeft: 0,
          score: previousState.score + roundScore,
          streak: nextStreak,
          bestStreak: Math.max(previousState.bestStreak, nextStreak),
          history: [...previousState.history, roundRecord],
          feedback: roundRecord,
        }
      }

      return {
        ...previousState,
        timeLeft: previousState.timeLeft - 1,
      }
    })
  })

  useEffect(() => {
    if (runState.phase !== 'playing' || !currentQuestion) {
      return undefined
    }

    const timerId = window.setInterval(() => {
      tick()
    }, 1000)

    return () => {
      window.clearInterval(timerId)
    }
  }, [currentQuestion, runState.phase])

  useEffect(() => {
    if (runState.phase !== 'review' || !runState.feedback) {
      return
    }

    const soundKey = `${runState.currentIndex}-${runState.feedback.id}-${runState.feedback.isCorrect}`

    if (lastFeedbackSoundRef.current === soundKey) {
      return
    }

    lastFeedbackSoundRef.current = soundKey
    playAnswerTone(runState.feedback.isCorrect)
  }, [runState.currentIndex, runState.feedback, runState.phase])

  function retryLoadQuiz() {
    setLoading(true)
    setErrorMessage('')

    fetchQuiz()
      .then((payload) => {
        applyQuizPayload(payload)
      })
      .catch((error) => {
        setErrorMessage(
          error.message ||
            'Quiz data could not load. Check the configured backend URL and try again.',
        )
      })
      .finally(() => {
        setLoading(false)
      })
  }

  function startGame() {
    const sessionQuestions = shuffleQuestions(questionBank).slice(0, SESSION_QUESTION_COUNT)
    const firstQuestion = sessionQuestions[0]

    if (!firstQuestion) {
      return
    }

    setRecordBroken(false)
    setSaveState('idle')
    setSaveMessage('')
    lastFeedbackSoundRef.current = ''
    setLeaderboardPlayers([])
    setLeaderboardLoading(false)
    setLeaderboardErrorMessage('')
    setLeaderboardUpdatedAt('')
    setRunState({
      phase: 'playing',
      sessionQuestions,
      currentIndex: 0,
      answer: '',
      timeLeft: firstQuestion.timeLimit,
      hintsShown: 0,
      score: 0,
      streak: 0,
      bestStreak: 0,
      history: [],
      feedback: null,
    })
  }

  function showHint() {
    setRunState((previousState) => {
      const activeQuestion = previousState.sessionQuestions[previousState.currentIndex]

      if (
        previousState.phase !== 'playing' ||
        !activeQuestion ||
        previousState.hintsShown >= activeQuestion.hints.length
      ) {
        return previousState
      }

      return {
        ...previousState,
        hintsShown: previousState.hintsShown + 1,
      }
    })
  }

  function moveToNextQuestion() {
    const isLastQuestion =
      runState.currentIndex + 1 >= runState.sessionQuestions.length

    if (isLastQuestion) {
      setRecordBroken(runState.score > user.bestScore)
      void submitScore({
        score: runState.score,
        correctCount,
        bestStreak: runState.bestStreak,
        averageTime,
        totalQuestions: runState.history.length,
      })
    }

    setRunState((previousState) => {
      const nextIndex = previousState.currentIndex + 1

      if (nextIndex >= previousState.sessionQuestions.length) {
        return {
          ...previousState,
          phase: 'finished',
          answer: '',
          timeLeft: 0,
          hintsShown: 0,
          feedback: null,
        }
      }

      const nextQuestion = previousState.sessionQuestions[nextIndex]

      return {
        ...previousState,
        phase: 'playing',
        currentIndex: nextIndex,
        answer: '',
        timeLeft: nextQuestion.timeLimit,
        hintsShown: 0,
        feedback: null,
      }
    })
  }

  return (
    <div className="main-stage">
      <section className="hero-panel">
        <div className="hero-copy">
          <p className="eyebrow">Authenticated quiz room</p>
          <h1>{quizTitle}</h1>
          <p className="hero-description">{quizDescription}</p>
        </div>

        <div className="hero-metrics-grid">
          <article className="hero-metric">
            <span>Player</span>
            <strong>{user.name}</strong>
            <small>{user.email}</small>
          </article>
          <article className="hero-metric">
            <span>Best score</span>
            <strong>{user.bestScore} pts</strong>
            <small>
              {user.lastPlayedAt
                ? `Last run ${formatPlayedAt(user.lastPlayedAt)}`
                : 'No saved score yet'}
            </small>
          </article>
          <article className="hero-metric">
            <span>Games played</span>
            <strong>{user.gamesPlayed}</strong>
            <small>{user.totalCorrectAnswers} correct answers saved so far</small>
          </article>
        </div>
      </section>

      {loading && (
        <section className="stage-card state-card">
          <p className="eyebrow">Loading board</p>
          <h2>Preparing the quiz deck...</h2>
          <p>Fetching the timed question set from the backend.</p>
        </section>
      )}

      {!loading && errorMessage && (
        <section className="stage-card state-card">
          <p className="eyebrow">Backend needed</p>
          <h2>The quiz service is not responding.</h2>
          <p>{errorMessage}</p>
          <div className="button-row">
            <button className="primary-button" onClick={retryLoadQuiz}>
              Try again
            </button>
          </div>
        </section>
      )}

      {!loading && !errorMessage && runState.phase === 'intro' && (
        <section className="stage-card intro-card">
          <div className="intro-copy">
            <p className="eyebrow">How it works</p>
            <h2>Play through 30 student-friendly prompts with 20 seconds for each answer.</h2>
            <p className="intro-description">
              You will get 20 easy questions, 6 medium questions, and 4 hard
              questions covering computer basics, web, programming, data, AI
              tools, cyber safety, and Infosys.
            </p>

            <div className="feature-grid">
              <SummaryTile
                helper='Start with "Thing", then reveal a stronger nudge if needed.'
                label="Hint system"
                value="Layered clues"
              />
              <SummaryTile
                helper="20 easy, 6 medium, and 4 hard questions in every run."
                label="Question count"
                value={`${Math.min(questionBank.length, SESSION_QUESTION_COUNT)} rounds`}
              />
              <SummaryTile
                helper="Strong runs move you closer to the top spot."
                label="Leaderboard"
                value="Competitive scoring"
              />
            </div>

            <div className="button-row">
              <button className="primary-button" onClick={startGame}>
                Start quiz
              </button>
              <Link className="ghost-button nav-button" to="/leaderboard">
                View leaderboard
              </Link>
            </div>
          </div>

          <aside className="intro-side-card">
            <p className="eyebrow">Your profile</p>
            <div className="score-note">
              <strong>{user.bestScore} pts best</strong>
              <span>{user.gamesPlayed} runs recorded on your account</span>
            </div>
            <div className="score-note">
              <strong>{questionBank.length} prompts loaded</strong>
              <span>Focused on easy computer science, IT, AI tools, cyber safety, and Infosys basics</span>
            </div>
          </aside>
        </section>
      )}

      {!loading && !errorMessage && runState.phase !== 'intro' && (
        <div className={runState.phase === 'finished' ? 'page-grid quiz-room-grid' : ''}>
          <div className="page-column">
            {runState.phase === 'playing' && currentQuestion && (
              <section className="stage-card question-card">
                <div className="question-topline">
                  <div>
                    <p className="eyebrow">Round in progress</p>
                    <h2>
                      Question {runState.currentIndex + 1} of {runState.sessionQuestions.length}
                    </h2>
                  </div>

                  <div className="live-stats">
                    <div className="stat-chip">
                      <span>Score</span>
                      <strong>{runState.score}</strong>
                    </div>
                    <div className="stat-chip">
                      <span>Streak</span>
                      <strong>{runState.streak}</strong>
                    </div>
                  </div>
                </div>

                <div aria-hidden="true" className="progress-track">
                  <span style={{ width: `${progressValue}%` }}></span>
                </div>

                <div className="timer-panel">
                  <div className="timer-copy">
                    <span>Time left</span>
                    <strong>{runState.timeLeft}s</strong>
                  </div>
                  <div className="timer-track">
                    <span
                      className={`timer-fill timer-fill--${timerTone}`}
                      style={{ width: `${timerRatio * 100}%` }}
                    ></span>
                  </div>
                </div>

                <div className="question-meta">
                  <span className="pill">{currentQuestion.category}</span>
                  <span className="pill pill--outlined">{currentQuestion.difficulty}</span>
                  <span className="pill pill--outlined">Potential score: {projectedScore}</span>
                </div>

                <form
                  className="answer-form"
                  onSubmit={(event) => {
                    event.preventDefault()

                    if (runState.answer.trim()) {
                      finalizeQuestion()
                    }
                  }}
                >
                  <label className="sentence-frame" htmlFor="answer-input">
                    <span className="sentence">
                      <span className="sentence-copy">{beforeBlank}</span>
                      <span className="answer-cluster">
                        <LetterRack answer={currentQuestion.answer} guess={runState.answer} />
                        <input
                          autoComplete="off"
                          autoFocus
                          className="answer-input-proxy"
                          id="answer-input"
                          maxLength={currentAnswerLength}
                          onChange={(event) => {
                            setRunState((previousState) => ({
                              ...previousState,
                              answer: event.target.value.slice(0, currentAnswerLength),
                            }))
                          }}
                          placeholder="Type the missing word"
                          spellCheck="false"
                          value={runState.answer}
                        />
                      </span>
                      <span className="sentence-copy">{afterBlank}</span>
                    </span>
                  </label>

                  <div className="button-row">
                    <button
                      className="secondary-button"
                      disabled={hiddenHintCount === 0}
                      onClick={showHint}
                      type="button"
                    >
                      {hiddenHintCount > 0 ? 'Show hint (-18 pts)' : 'All hints revealed'}
                    </button>
                    <button
                      className="ghost-button"
                      onClick={() => finalizeQuestion({ skipped: true })}
                      type="button"
                    >
                      Skip question
                    </button>
                    <button
                      className="primary-button"
                      disabled={!runState.answer.trim()}
                      type="submit"
                    >
                      Lock answer
                    </button>
                  </div>
                </form>

                {visibleHints.length > 0 && (
                  <div className="hint-list">
                    {visibleHints.map((hint) => (
                      <article className="hint-card" key={`${currentQuestion.id}-${hint.label}`}>
                        <span>{hint.label}</span>
                        <strong>{hint.text}</strong>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {runState.phase === 'review' && runState.feedback && (
              <section
                className={`stage-card feedback-card ${runState.feedback.isCorrect ? 'feedback-card--correct' : 'feedback-card--wrong'}`}
              >
                <div aria-hidden="true" className="result-burst"></div>
                <p className="eyebrow">
                  {runState.feedback.isCorrect
                    ? 'Sharp answer'
                    : runState.feedback.timedOut
                      ? 'Time expired'
                      : runState.feedback.skipped
                        ? 'Question skipped'
                        : 'Not this one'}
                </p>
                <h2>
                  {runState.feedback.isCorrect
                    ? `+${runState.feedback.roundScore} points added`
                    : `The correct answer was ${runState.feedback.answer}.`}
                </h2>
                <p className="review-prompt">{runState.feedback.prompt}</p>

                <div className="answer-review-board">
                  <div className="answer-review-row">
                    <span className="answer-review-label">Your submission</span>
                    <LetterRack
                      answer={runState.feedback.answer}
                      guess={runState.feedback.playerAnswer}
                      submitted
                    />
                  </div>

                  {!runState.feedback.isCorrect && (
                    <div className="answer-review-row">
                      <span className="answer-review-label">Answer key</span>
                      <LetterRack
                        answer={runState.feedback.answer}
                        guess={runState.feedback.answer}
                        submitted
                      />
                    </div>
                  )}
                </div>

                <p className="feedback-description">{runState.feedback.explanation}</p>

                <div className="feature-grid">
                  <SummaryTile
                    helper={
                      runState.feedback.isCorrect
                        ? 'Matched the expected answer'
                        : 'Shown so you can compare the result'
                    }
                    label="Your answer"
                    value={runState.feedback.playerAnswer || 'No answer'}
                  />
                  <SummaryTile
                    helper="Speed feeds your round bonus"
                    label="Time used"
                    value={`${runState.feedback.timeSpent}s`}
                  />
                  <SummaryTile
                    helper="Each revealed hint trims the available score"
                    label="Hints used"
                    value={String(runState.feedback.hintsUsed)}
                  />
                </div>

                <div className="button-row">
                  <button className="primary-button" onClick={moveToNextQuestion}>
                    {runState.currentIndex + 1 === runState.sessionQuestions.length
                      ? 'See results'
                      : 'Next question'}
                  </button>
                </div>
              </section>
            )}

            {runState.phase === 'finished' && (
              <section className="stage-card results-card">
                <div className="results-header">
                  <div>
                    <p className="eyebrow">Run complete</p>
                    <h2>Final score: {runState.score} points</h2>
                    <p className="feedback-description">
                      {recordBroken
                        ? 'You cleared your previous best. The new score is being tracked for leaderboard placement.'
                        : 'Review the rounds below and jump back in for another run.'}
                    </p>
                  </div>

                  <div className="results-badge">
                    <strong>{correctCount}/{runState.history.length}</strong>
                    <span>correct answers</span>
                  </div>
                </div>

                <div className="feature-grid">
                  <SummaryTile
                    helper="Share of prompts solved correctly"
                    label="Accuracy"
                    value={`${Math.round(
                      (correctCount / Math.max(runState.history.length, 1)) * 100,
                    )}%`}
                  />
                  <SummaryTile
                    helper="Longest chain of correct answers"
                    label="Best streak"
                    value={String(runState.bestStreak)}
                  />
                  <SummaryTile
                    helper="Average time spent per prompt"
                    label="Average pace"
                    value={`${averageTime}s`}
                  />
                  <SummaryTile
                    helper="Correct answers with zero hints used"
                    label="Perfect rounds"
                    value={String(perfectRounds)}
                  />
                </div>

                {saveMessage && (
                  <div className={`save-banner save-banner--${saveState}`}>
                    <strong>
                      {saveState === 'saving'
                        ? 'Saving...'
                        : saveState === 'saved'
                          ? 'Saved'
                          : 'Save issue'}
                    </strong>
                    <span>{saveMessage}</span>
                  </div>
                )}

                <div className="round-list">
                  {runState.history.map((round, index) => (
                    <RoundRow index={index} key={round.id} round={round} />
                  ))}
                </div>

                <div className="button-row">
                  <button className="primary-button" onClick={startGame}>
                    Play again
                  </button>
                  <Link className="ghost-button nav-button" to="/leaderboard">
                    Open leaderboard
                  </Link>
                </div>
              </section>
            )}
          </div>

          {runState.phase === 'finished' && (
            <LiveLeaderboardPanel
              errorMessage={leaderboardErrorMessage}
              loading={leaderboardLoading}
              players={leaderboardPlayers}
              updatedAt={leaderboardUpdatedAt}
              userId={user.id}
            />
          )}
        </div>
      )}
    </div>
  )
}

