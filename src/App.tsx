import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './lib/app'
import { ToastHost } from './ui/kit'
import { DemoBar } from './features/demo'
import { routes } from './routes'
import { LockGate, lockOn } from './features/lock'

/** A receipt link opened while signed out comes back after signing in. Only receipt links, only this tab. */
function afterLogin() { try { const p = sessionStorage.getItem('lb-after-login'); sessionStorage.removeItem('lb-after-login'); if (p && /^\/r\/[\w-]+$/.test(p)) return p } catch { /* fine */ } return '/' }
const PUBLIC = ['/signup', '/login', '/code', '/forgot', '/join', '/privacy', '/leave']

function Gate({ children }: { children: ReactNode }) {
  const { user, ready } = useApp()
  const loc = useLocation()
  useEffect(() => {
    document.querySelector('.screen .body, .screen > div[style*="overflow"]')?.scrollTo?.(0, 0)
    // A new screen: if focus was left on nothing, put it on the screen's heading so a screen reader starts there.
    const t = setTimeout(() => {
      if (document.activeElement && document.activeElement !== document.body) return
      const h = document.querySelector<HTMLElement>('.screen h1, .screen .top-title')
      if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }) }
    }, 120)
    return () => clearTimeout(t)
  }, [loc.pathname])
  if (!ready) return <div className="screen" />
  const isPublic = PUBLIC.some(p => loc.pathname === p || loc.pathname.startsWith(p + '/'))
  if (user) { try { localStorage.setItem('lb-returning', '1') } catch { /* fine */ } }
  // Someone who has signed in on this phone before lands on Log in, not Sign up.
  if (!user && !isPublic) { let back = false; try { back = !!localStorage.getItem('lb-returning'); if (/^\/r\/[\w-]+$/.test(loc.pathname)) sessionStorage.setItem('lb-after-login', loc.pathname) } catch { /* fine */ } return <Navigate to={back ? '/login' : '/signup'} replace /> }
  // After Quick exit with no app lock, Back keeps showing the plain notes screen until the app is reopened.
  let exited = false; try { exited = sessionStorage.getItem('lb-exited') === '1' } catch { /* fine */ }
  if (user && exited && !lockOn((user as any).id) && loc.pathname !== '/leave') return <Navigate to="/leave" replace />
  if (user && ['/signup', '/login', '/signup/email', '/login/email'].includes(loc.pathname)) return <Navigate to={afterLogin()} replace />
  return <LockGate>{children}</LockGate>
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="app">
          <Gate>
            <Suspense fallback={<div className="screen" />}>
              <Routes>
                {routes.map(([path, el]) => <Route key={path} path={path} element={el} />)}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </Gate>
          <ToastHost />
          <DemoBar />
        </div>
      </BrowserRouter>
    </AppProvider>
  )
}
export { lazy }
