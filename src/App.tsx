import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AppProvider, useApp } from './lib/app'
import { ToastHost } from './ui/kit'
import { DemoBar } from './features/demo'
import { routes } from './routes'
import { LockGate } from './features/lock'

const PUBLIC = ['/signup', '/login', '/code', '/forgot', '/join', '/privacy', '/leave']

function Gate({ children }: { children: ReactNode }) {
  const { user, ready } = useApp()
  const loc = useLocation()
  useEffect(() => { document.querySelector('.screen .body, .screen > div[style*="overflow"]')?.scrollTo?.(0, 0) }, [loc.pathname])
  if (!ready) return <div className="screen" />
  const isPublic = PUBLIC.some(p => loc.pathname === p || loc.pathname.startsWith(p + '/'))
  if (!user && !isPublic) return <Navigate to="/signup" replace />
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
