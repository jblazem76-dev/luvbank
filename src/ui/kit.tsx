import { type ReactNode, type CSSProperties, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

/* ───────── icons: one line set, 1.75 stroke ───────── */
export const P = {
  back: 'M15 5 L8 12 L15 19', close: 'M6 6 L18 18 M18 6 L6 18', chev: 'M9 5 L16 12 L9 19', plus: 'M12 5 V19 M5 12 H19',
  bell: 'M6 16 V11 A6 6 0 0 1 18 11 V16 L19.5 18 H4.5 Z M10 20.5 H14',
  home: 'M4 11 L12 4 L20 11 V20 H4 Z M10 20 V14 H14 V20', record: 'M12 3.5 A8.5 8.5 0 1 1 11.99 3.5 M12 7.5 V12 L15 14',
  together: 'M9.5 16.6 L5.4 12.5 A2.9 2.9 0 0 1 9.5 8.4 A2.9 2.9 0 0 1 13.6 12.5 Z M14.5 16.6 L10.4 12.5 A2.9 2.9 0 0 1 14.5 8.4 A2.9 2.9 0 0 1 18.6 12.5 Z',
  us: 'M9 10 A3 3 0 1 1 8.99 10 M3.5 20 C4 16 6 14.5 9 14.5 C12 14.5 14 16 14.5 20 M16 7 A2.5 2.5 0 1 1 15.99 7 M16.5 12.5 C19 12.5 20.5 14.5 21 18',
  eye: 'M2.5 12 C5 7 8.5 5 12 5 C15.5 5 19 7 21.5 12 C19 17 15.5 19 12 19 C8.5 19 5 17 2.5 12 Z M12 9 A3 3 0 1 1 11.99 9',
  heart: 'M12 20 C8 17 5 14 5 9.5 A3.5 3.5 0 0 1 12 8 A3.5 3.5 0 0 1 19 9.5 C19 14 16 17 12 20 Z',
  ring: 'M12 9 A5.5 5.5 0 1 1 11.99 9 M9 4 H15 L13.5 7 H10.5 Z', mic: 'M12 4 A3 3 0 0 1 15 7 V12 A3 3 0 0 1 9 12 V7 A3 3 0 0 1 12 4 Z M6 11 A6 6 0 0 0 18 11 M12 17 V20',
  map: 'M4 6 L9 4 L15 6 L20 4 V18 L15 20 L9 18 L4 20 Z M9 4 V18 M15 6 V20',
  word: 'M5 6 H19 V16 H11 L7 19.5 V16 H5 Z', clock: 'M12 3.5 A8.5 8.5 0 1 1 11.99 3.5 M12 7.5 V12 L15 14',
  hand: 'M8 13 V6.5 A1.5 1.5 0 0 1 11 6.5 V12 M11 11 V5 A1.5 1.5 0 0 1 14 5 V12 M14 11.5 V6.5 A1.5 1.5 0 0 1 17 6.5 V14 C17 18 14.5 20.5 11.5 20.5 C9 20.5 7.5 19 6 16.5 L4.5 13.5 A1.4 1.4 0 0 1 7 12.3 L8 14',
  gift: 'M4 10 H20 V20 H4 Z M3 7 H21 V10 H3 Z M12 7 V20 M12 7 C10 3 6 4 8 7 M12 7 C14 3 18 4 16 7',
  touch: 'M7 12 C7 8 9.5 6 12 6 C14.5 6 17 8 17 12 M5 15 C6.5 18 9 19.5 12 19.5 C15 19.5 17.5 18 19 15',
  shield: 'M12 3.5 L19 6.5 V11.5 C19 16 16 19 12 20.5 C8 19 5 16 5 11.5 V6.5 Z', lock: 'M6 11 H18 V20 H6 Z M8.5 11 V8 A3.5 3.5 0 0 1 15.5 8 V11',
  book: 'M4 5 C7 4 10 4.5 12 6 C14 4.5 17 4 20 5 V19 C17 18 14 18.5 12 20 C10 18.5 7 18 4 19 Z M12 6 V20',
  quote: 'M6 17 C6 13 7 10 10 8 M14 17 C14 13 15 10 18 8 M6 17 H9 V13 H6 M14 17 H17 V13 H14',
  star: 'M12 4 L14.2 9 L19.5 9.3 L15.4 12.7 L16.8 18 L12 15 L7.2 18 L8.6 12.7 L4.5 9.3 L9.8 9 Z',
  coin: 'M12 4 A8 8 0 1 1 11.99 4 M12 8 V16 M9.5 10 C9.5 8.5 14.5 8.5 14.5 10.3 C14.5 12 9.5 12 9.5 13.7 C9.5 15.5 14.5 15.5 14.5 14',
  leaf: 'M5 19 C5 11 10 5 19 5 C19 14 13 19 5 19 Z M5 19 L13 11',
  cup: 'M5 8 H17 V13 A6 6 0 0 1 5 13 Z M17 9.5 H18.5 A2.5 2.5 0 0 1 18.5 14.5 H16.5 M6 21 H16 M8 4 V6 M11 3 V6 M14 4 V6',
  sun: 'M12 8 A4 4 0 1 1 11.99 8 M12 2.5 V4.5 M12 19.5 V21.5 M2.5 12 H4.5 M19.5 12 H21.5 M5.3 5.3 L6.7 6.7 M17.3 17.3 L18.7 18.7 M5.3 18.7 L6.7 17.3 M17.3 6.7 L18.7 5.3',
  cal: 'M4 6 H20 V20 H4 Z M4 10 H20 M8 3.5 V7 M16 3.5 V7', church: 'M12 3 V7 M10 5 H14 M6 21 V12 L12 8 L18 12 V21 Z M10 21 V16 H14 V21',
  plane: 'M3 13 L21 5 L15 21 L11 14 Z M11 14 L21 5', baby: 'M12 4 A3 3 0 1 1 11.99 4 M7 21 V15 A5 5 0 0 1 17 15 V21',
  pause: 'M9 6 V18 M15 6 V18', chart: 'M4 20 V4 M4 20 H20 M7 15 L11 11 L14 13 L19 7', target: 'M12 3.5 A8.5 8.5 0 1 1 11.99 3.5 M12 8 A4 4 0 1 1 11.99 8 M12 11.5 A.5 .5 0 1 1 11.99 11.5',
  gear: 'M4 7 H13 M17 7 H20 M15 5 V9 M4 17 H7 M11 17 H20 M9 15 V19',
  check: 'M5 12.5 L10 17 L19 7', send: 'M4 12 L20 4 L14 20 L11 13 Z', edit: 'M4 20 H8 L19 9 L15 5 L4 16 Z',
  exit: 'M10 4 H5 V20 H10 M14 8 L19 12 L14 16 M19 12 H9', phone: 'M6 3.5 H10 L11.5 8 L9 9.5 C10 12 12 14 14.5 15 L16 12.5 L20.5 14 V18 C20.5 19 19.5 20 18.5 20 C10.5 19.5 4.5 13.5 4 5.5 C4 4.5 5 3.5 6 3.5 Z',
  spark: 'M12 3 V8 M12 16 V21 M3 12 H8 M16 12 H21 M6 6 L9 9 M15 15 L18 18 M6 18 L9 15 M15 9 L18 6',
  people: 'M8 9 A3 3 0 1 1 7.99 9 M16 9 A3 3 0 1 1 15.99 9 M2.5 20 C3 16.5 5 15 8 15 C11 15 13 16.5 13.5 20 M10.5 20 C11 16.5 13 15 16 15 C19 15 21 16.5 21.5 20',
  hands: 'M12 20 C8 17 5 14 5 9.5 A3.5 3.5 0 0 1 12 8 A3.5 3.5 0 0 1 19 9.5 C19 14 16 17 12 20 Z M12 8 V20',
  info: 'M12 3.5 A8.5 8.5 0 1 1 11.99 3.5 M12 11 V16 M12 7.8 V8',
} as const
export type IconName = keyof typeof P

export function Icon({ name, size = 22, color = 'currentColor', style }: { name: IconName; size?: number; color?: string; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
      <path d={P[name]} />
    </svg>
  )
}

/* ───────── layout ───────── */
export function Screen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`screen ${className}`}>{children}</div>
}

export function Top({ title, back, close, right, onBack }: { title?: ReactNode; back?: string | true; close?: string | true; right?: ReactNode; onBack?: () => void }) {
  const nav = useNavigate()
  // "Back" with no target follows history, unless this screen was opened by a link (nothing to go back to): then Home.
  const go = (to: string | true | undefined) => () => {
    if (onBack) return onBack()
    if (to === true || to === undefined) { if ((window.history.state?.idx ?? 0) > 0) nav(-1); else nav('/', { replace: true }) } else nav(to)
  }
  return (
    <div className="top">
      {(back || close) && (
        <button className="icon-btn" aria-label={close ? 'Close' : 'Back'} onClick={go(back ?? close)}>
          <Icon name={close ? 'close' : 'back'} size={24} />
        </button>
      )}
      {title ? <h1 className="t-h3" style={{ fontSize: '1.25rem', fontWeight: 700, flex: '1 1 0', margin: 0, minWidth: 'min(7.5em, 100%)' }}>{title}</h1> : <span style={{ flex: 1 }} />}
      {right}
    </div>
  )
}

export function Body({ children, tight, style }: { children: ReactNode; tight?: boolean; style?: CSSProperties }) {
  return <div className={`body ${tight ? 'tight' : ''}`} style={style}>{children}</div>
}

export function Bar({ children }: { children: ReactNode }) {
  return <div className="bar">{children}</div>
}

export function Steps({ step, of }: { step: number; of: number }) {
  return (
    <div className="a-fade" style={{ padding: '0 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <p className="t-small" id="step-label">Step {step} of {of}</p>
      <div className="progress" role="progressbar" aria-labelledby="step-label" aria-valuenow={step} aria-valuemin={0} aria-valuemax={of}><span style={{ width: `${(step / of) * 100}%` }} /></div>
    </div>
  )
}

/* ───────── controls ───────── */
type BtnKind = 'primary' | 'secondary' | 'outline' | 'clay' | 'link'
export function Btn({ kind = 'primary', to, onClick, children, disabled, type = 'button', busy, style, className = '', 'aria-label': ariaLabel }:
  { kind?: BtnKind; to?: string; onClick?: () => void; children: ReactNode; disabled?: boolean; type?: 'button' | 'submit'; busy?: boolean; style?: CSSProperties; className?: string; 'aria-label'?: string }) {
  const cls = `btn btn-${kind} ${className}`
  if (to && !disabled) return <Link className={cls} to={to} style={style} aria-label={ariaLabel}>{children}</Link>
  return <button type={type} className={cls} onClick={onClick} disabled={disabled || busy} aria-busy={busy} style={style} aria-label={ariaLabel}>{children}</button>
}

export function Row({ icon, title, meta, to, onClick, right, className = '' }:
  { icon?: IconName | ReactNode; title: ReactNode; meta?: ReactNode; to?: string; onClick?: () => void; right?: ReactNode; className?: string }) {
  const inner = (
    <>
      {icon && (typeof icon === 'string' ? <span className="well"><Icon name={icon as IconName} /></span> : icon)}
      <span className="grow"><span className="t-h3">{title}</span>{meta && <span className="t-small">{meta}</span>}</span>
      {right ?? ((to || onClick) && <Icon name="chev" size={18} color="var(--sec)" />)}
    </>
  )
  if (to) return <Link to={to} className={`row ${className}`}>{inner}</Link>
  if (onClick) return <button onClick={onClick} className={`row ${className}`}>{inner}</button>
  return <div className={`row ${className}`}>{inner}</div>
}

export function Choice({ checked, onClick, title, meta, multi, tabIndex }: { checked: boolean; onClick: () => void; title: ReactNode; meta?: ReactNode; multi?: boolean; tabIndex?: number }) {
  return (
    <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={checked} className="choice" onClick={onClick} tabIndex={tabIndex}>
      <span className={`dot ${multi ? 'box' : ''}`} />
      <span className="grow"><span className="t-h3">{title}</span>{meta && <span className="t-small">{meta}</span>}</span>
    </button>
  )
}

export function Choices<T extends string>({ options, value, onChange, legend, label }: { options: { value: T; title: ReactNode; meta?: ReactNode }[]; value: T | null; onChange: (v: T) => void; legend?: string; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label ?? legend} className="list" onKeyDown={e => {
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0
      if (!d) return; e.preventDefault()
      const i = options.findIndex(o => o.value === value), n = options[(Math.max(i, 0) + d + options.length) % options.length]
      onChange(n.value); (e.currentTarget.querySelectorAll('[role="radio"]')[options.indexOf(n)] as HTMLElement)?.focus()
    }}>
      {legend && <p className="legend" aria-hidden="true">{legend}</p>}
      {options.map((o, i) => <Choice key={o.value} checked={value === o.value} onClick={() => onChange(o.value)} title={o.title} meta={o.meta} tabIndex={value === o.value || (value == null && i === 0) ? 0 : -1} />)}
    </div>
  )
}

export function Switch({ checked, onChange, label, meta, disabled, name }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; meta?: ReactNode; disabled?: boolean; name?: string }) {
  return (
    <label className="row" style={{ cursor: disabled ? 'default' : 'pointer' }}>
      <span className="grow"><span className="t-h3">{label}</span>{meta && <span className="t-small">{meta}</span>}</span>
      <input type="checkbox" role="switch" className="sw" aria-label={name} checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

export function Field({ label, hint, children, id }: { label: ReactNode; hint?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <p className="t-small">{hint}</p>}
    </div>
  )
}

export function Chip({ children, tone = '' }: { children: ReactNode; tone?: '' | 'brand' | 'accent' | 'ok' | 'clay' }) {
  return <span className={`chip ${tone}`}>{children}</span>
}

/* ───────── states ───────── */
export function Skeleton({ h = 20, w = '100%', r = 12 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skel" style={{ height: h, width: w, borderRadius: r }} aria-hidden="true" />
}

export function ErrorBox({ title = 'That didn’t load', children, onRetry }: { title?: string; children?: ReactNode; onRetry?: () => void }) {
  return (
    <div className="alert a-in" role="alert">
      <b>{title}</b>
      <span className="t-small" style={{ color: 'var(--text)' }}>{children ?? 'Nothing was changed. Check your connection and try again.'}</span>
      {onRetry && <button className="btn btn-secondary" style={{ minHeight: 44, marginTop: 6 }} onClick={onRetry}>Try again</button>}
    </div>
  )
}

export function Empty({ title, children, action }: { title: ReactNode; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty a-in">
      <p className="t-h3">{title}</p>
      {children && <p className="t-small">{children}</p>}
      {action}
    </div>
  )
}

export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const closeRef = useRef(onClose); closeRef.current = onClose
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    // Focus moves into the sheet, stays there, and goes back to what opened it.
    const opener = document.activeElement as HTMLElement | null
    const focusables = () => [...(box.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, textarea, select, [tabindex]:not([tabindex="-1"])') ?? [])]
    requestAnimationFrame(() => box.current?.focus()) // the sheet itself, so a screen reader reads its name first; Tab goes to Close
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); return }
      if (e.key !== 'Tab') return
      const f = focusables(); if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!box.current?.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', k)
    return () => { window.removeEventListener('keydown', k); if (opener && document.contains(opener)) opener.focus() }
  }, [open])
  if (!open) return null
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div ref={box} tabIndex={-1} className="sheet" role="dialog" aria-modal="true" aria-label={label}><div className="grab" /><button type="button" className="icon-btn" aria-label="Close" onClick={() => closeRef.current()} style={{ position: 'absolute', top: 8, right: 12 }}><Icon name="close" size={20} /></button>{children}</div>
    </>
  )
}

let toastSet: ((s: string | null) => void) | null = null
export function toast(msg: string) { toastSet?.(msg) }
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => { toastSet = setMsg; return () => { toastSet = null } }, [])
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 2800); return () => clearTimeout(t) }, [msg])
  // The live region is always on the page, so screen readers reliably hear a message that arrives in it.
  return <><div className="sr-only" role="status" aria-live="polite">{msg ?? ''}</div>{msg ? <div className="toast" aria-hidden="true">{msg}</div> : null}</>
}

/* ───────── brand ───────── */
export const CAST = ['fox', 'bear', 'otter', 'owl', 'deer', 'lion', 'peach', 'pine'] as const
export type Accountant = typeof CAST[number]
export function Character({ who, size = 56, className = 'a-float d3', style }: { who: string; size?: number; className?: string; style?: CSSProperties }) {
  return <img src={`/brand/${who}.webp`} alt="" width={size} height={size} className={className} style={{ width: size, height: size, flex: 'none', objectFit: 'contain', ...style }} />
}
export function Wordmark({ h = 18 }: { h?: number }) {
  return (
    <>
      <img src="/brand/wordmark-cream.svg" alt="LuvBank" className="wm-dark" style={{ height: h, width: 'auto' }} />
      <img src="/brand/wordmark-ink.svg" alt="LuvBank" className="wm-light" style={{ height: h, width: 'auto' }} />
    </>
  )
}
export function Avatar({ name, size = 44, tone = 'brand' }: { name?: string; size?: number; tone?: 'brand' | 'soft' }) {
  return (
    <span style={{ width: size, height: size, borderRadius: size / 2, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: tone === 'brand' ? 'var(--brand)' : 'var(--raised)', color: tone === 'brand' ? 'var(--on-brand)' : 'var(--accent)',
      border: tone === 'soft' ? '2px solid var(--accent)' : 0, font: `700 ${Math.round(size * 0.42)}px/1 'Bricolage Grotesque', sans-serif` }}>
      {(name || '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function Nav({ active }: { active: 'home' | 'record' | 'together' | 'us' }) {
  const [sheet, setSheet] = useState(false)
  const items: [string, IconName, string, typeof active][] = [['/', 'home', 'Home', 'home'], ['/history', 'record', 'Record', 'record']]
  const right: [string, IconName, string, typeof active][] = [['/games', 'together', 'Together', 'together'], ['/profile', 'us', 'Us', 'us']]
  const link = ([to, ic, label, key]: typeof items[number]) => (
    <Link key={to} to={to} className={active === key ? 'active' : ''} aria-current={active === key ? 'page' : undefined}><Icon name={ic} size={24} />{label}</Link>
  )
  return (
    <>
      <nav className="nav a-fade d2" aria-label="Main">
        {items.map(link)}
        <button className="plus" aria-label="Log something" onClick={() => setSheet(true)}><Icon name="plus" size={24} /></button>
        {right.map(link)}
      </nav>
      <PlusSheetHost open={sheet} onClose={() => setSheet(false)} />
    </>
  )
}

/** Opens the phone's own Messages app with a short note filled in. The app never stores or sees the partner's number. */
export function TextPartner({ partner, body, note }: { partner: string; body: string; note?: string }) {
  const href = `sms:?&body=${encodeURIComponent(body + ' ' + location.origin)}`
  return (
    <div className="list a-in d6" style={{ alignSelf: 'stretch' }}>
      <a className="btn btn-secondary" href={href} style={{ textDecoration: 'none' }}><Icon name="word" size={18} />Text {partner}</a>
      <p className="t-small center">{note ?? 'Opens your messages with a note filled in. Change it however you like.'}</p>
    </div>
  )
}

// filled in by features/plus.tsx (avoids an import cycle)
export let PlusSheetHost: (p: { open: boolean; onClose: () => void }) => ReactNode = () => null
export function registerPlusSheet(c: typeof PlusSheetHost) { PlusSheetHost = c }
