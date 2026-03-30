import { useEffect, useId, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useTheme } from '../hooks/useTheme'

function getNavClassName({ isActive }) {
  return `nav-chip ${isActive ? 'nav-chip--active' : ''}`
}

export function AppLayout() {
  const navigate = useNavigate()
  const { isAuthenticated, logout, user } = useAuth()
  const { activeTheme, themeId, themes, setTheme } = useTheme()
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false)
  const themeMenuId = useId()
  const themePickerRef = useRef(null)

  useEffect(() => {
    if (!isThemeMenuOpen) {
      return undefined
    }

    function handlePointerDown(event) {
      if (themePickerRef.current?.contains(event.target)) {
        return
      }

      setIsThemeMenuOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setIsThemeMenuOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isThemeMenuOpen])

  function handleLogout() {
    logout()
    navigate('/')
  }

  function handleThemeSelect(nextThemeId) {
    setTheme(nextThemeId)
    setIsThemeMenuOpen(false)
  }

  return (
    <div className="app-shell">
      <div aria-hidden="true" className="ambient ambient--left"></div>
      <div aria-hidden="true" className="ambient ambient--right"></div>

      <header className="topbar">
        <NavLink className="brand-link" to="/">
          <span className="brand-link__kicker">Info Quiz</span>
          <strong>Precision Sprint</strong>
        </NavLink>

        <nav className="topbar-nav">
          <NavLink className={getNavClassName} to="/">
            Home
          </NavLink>
          <NavLink className={getNavClassName} to="/leaderboard">
            Leaderboard
          </NavLink>
          {isAuthenticated && (
            <NavLink className={getNavClassName} to="/quiz">
              Quiz
            </NavLink>
          )}
        </nav>

        <div className="topbar-actions">
          <div
            className={`theme-picker ${isThemeMenuOpen ? 'theme-picker--open' : ''}`}
            ref={themePickerRef}
          >
            <span className="theme-picker__label">Theme</span>

            <button
              aria-controls={themeMenuId}
              aria-expanded={isThemeMenuOpen}
              aria-haspopup="listbox"
              className="theme-picker__trigger"
              onClick={() => setIsThemeMenuOpen((open) => !open)}
              type="button"
            >
              <span aria-hidden="true" className="theme-picker__swatch-group">
                {activeTheme.preview.map((color) => (
                  <span
                    className="theme-picker__swatch"
                    key={color}
                    style={{ '--theme-preview-color': color }}
                  ></span>
                ))}
              </span>

              <span className="theme-picker__current">
                <strong>{activeTheme.label}</strong>
                <small>{activeTheme.note}</small>
              </span>

              <span aria-hidden="true" className="theme-picker__chevron"></span>
            </button>

            {isThemeMenuOpen && (
              <div className="theme-picker__menu" id={themeMenuId} role="listbox">
                {themes.map((theme) => {
                  const isActive = theme.id === themeId

                  return (
                    <button
                      aria-selected={isActive}
                      className={`theme-picker__option ${isActive ? 'theme-picker__option--active' : ''}`}
                      key={theme.id}
                      onClick={() => handleThemeSelect(theme.id)}
                      role="option"
                      type="button"
                    >
                      <span aria-hidden="true" className="theme-picker__option-swatches">
                        {theme.preview.map((color) => (
                          <span
                            className="theme-picker__option-swatch"
                            key={color}
                            style={{ '--theme-preview-color': color }}
                          ></span>
                        ))}
                      </span>

                      <span className="theme-picker__option-copy">
                        <strong>{theme.label}</strong>
                        <small>{theme.note}</small>
                      </span>

                      <span className="theme-picker__option-state">
                        {isActive ? 'Active' : 'Apply'}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {isAuthenticated ? (
            <>
              <div className="user-badge">
                <span>{user.name}</span>
                <strong>{user.bestScore} pts best</strong>
              </div>
              <button className="ghost-button" onClick={handleLogout} type="button">
                Logout
              </button>
            </>
          ) : (
            <>
              <NavLink className="ghost-button nav-button" to="/login">
                Login
              </NavLink>
              <NavLink className="primary-button nav-button" to="/signup">
                Sign up
              </NavLink>
            </>
          )}
        </div>
      </header>

      <main className="page-shell">
        <Outlet />
      </main>
    </div>
  )
}
