import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './lib/app'
import { ToastHost } from './ui/kit'
import { DemoBar } from './features/demo'
import { routes } from './routes'
import { LockGate, lockOn } from './features/lock'

const PUBLIC = ['/signup', '/login', '/code', '/forgot', '/join', '/privacy', '/leave']

function Gate({ children }: { children: ReactNode }) {
  const { user, ready } = useApp()
  const loc = useLocation()
  useEffect(() => { document.querySelector('.screen .body, .screen > div[style*="overflow"]')?.scrollTo?.(0, 0) }, [loc.pathname])
  if (!ready) return <div className="screen" />
  const isPublic = PUBLIC.some(p => loc.pathname === p || loc.pathname.startsWith(p + '/'))
  if (user) { try { localStorage.setItem('lb-returning', '1') } catch { /* fine */ } }
  // Someone who has signed in on this phone before lands on Log in, not Sign up.
  if (!user && !isPublic) { let back = false; try { back = !!localStorage.getItem('lb-returning') } catch { /* fine */ } return <Navigate to={back ? '/login' : '/signup'} replace /> }
  // After Quick exit with no app lock, Back keeps showing the plain notes screen until the app is reopened.
  let exited = false; try { exited = sessionStorage.getItem('lb-exited') === '1' } catch { /* fine */ }
  if (user && exited && !lockOn((user as any).id) && loc.pathname !== '/leave') return <Navigate to="/leave" replace />
  if (user && ['/signup', '/login', '/signup/email', '/login/email'].includes(loc.pathname)) return <Navigate to="/" replace />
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
