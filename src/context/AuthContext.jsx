import { createContext, useEffect, useState } from 'react'
import {
  apiRequest,
  clearStoredSession,
  readStoredSession,
  writeStoredSession,
} from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const storedSession = readStoredSession()
  const [token, setToken] = useState(storedSession?.token ?? '')
  const [user, setUser] = useState(storedSession?.user ?? null)
  const [authReady, setAuthReady] = useState(!storedSession?.token)

  useEffect(() => {
    if (!token) {
      return undefined
    }

    let ignore = false

    apiRequest('/api/auth/me', { token })
      .then((payload) => {
        if (ignore) {
          return
        }

        writeStoredSession({ token, user: payload.user })
        setUser(payload.user)
      })
      .catch(() => {
        if (ignore) {
          return
        }

        clearStoredSession()
        setToken('')
        setUser(null)
      })
      .finally(() => {
        if (!ignore) {
          setAuthReady(true)
        }
      })

    return () => {
      ignore = true
    }
  }, [token])

  function applySession(nextToken, nextUser) {
    writeStoredSession({ token: nextToken, user: nextUser })
    setToken(nextToken)
    setUser(nextUser)
    setAuthReady(true)
  }

  async function login(credentials) {
    const payload = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: credentials,
    })

    applySession(payload.token, payload.user)
    return payload.user
  }

  async function signup(credentials) {
    const payload = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: credentials,
    })

    applySession(payload.token, payload.user)
    return payload.user
  }

  function logout() {
    clearStoredSession()
    setToken('')
    setUser(null)
    setAuthReady(true)
  }

  function updateUser(nextUser) {
    if (!token) {
      return
    }

    writeStoredSession({ token, user: nextUser })
    setUser(nextUser)
  }

  const value = {
    authReady,
    isAuthenticated: Boolean(user && token),
    token,
    user,
    login,
    signup,
    logout,
    updateUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export { AuthContext }
