const difficultyBonusMap = {
  easy: 20,
  medium: 45,
  hard: 75,
}

export function normalizeAnswer(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ')
}

export function isAnswerCorrect(question, guess) {
  const acceptedAnswers = question.acceptableAnswers?.length
    ? question.acceptableAnswers
    : [question.answer]
  const normalizedGuess = normalizeAnswer(guess)

  return acceptedAnswers.some(
    (candidateAnswer) => normalizeAnswer(candidateAnswer) === normalizedGuess,
  )
}

export function calculateRoundScore(question, timeLeft, hintsUsed, streak) {
  const baseScore = 140
  const speedBonus = Math.round((timeLeft / question.timeLimit) * 110)
  const difficultyBonus = difficultyBonusMap[question.difficulty] ?? 20
  const streakBonus = Math.min(Math.max(streak - 1, 0) * 14, 56)
  const hintPenalty = hintsUsed * 18

  return Math.max(
    60,
    baseScore + speedBonus + difficultyBonus + streakBonus - hintPenalty,
  )
}

export function shuffleQuestions(questions) {
  const clonedQuestions = [...questions]

  for (let index = clonedQuestions.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[clonedQuestions[index], clonedQuestions[swapIndex]] = [
      clonedQuestions[swapIndex],
      clonedQuestions[index],
    ]
  }

  return clonedQuestions
}

export function getTemplateParts(template) {
  const [beforeBlank, afterBlank = ''] = template.split('____')
  return [beforeBlank, afterBlank]
}

export function formatPlayedAt(value) {
  if (!value) {
    return 'No activity yet'
  }

  const playedAt = new Date(value)

  if (Number.isNaN(playedAt.getTime())) {
    return 'No activity yet'
  }

  return playedAt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}
