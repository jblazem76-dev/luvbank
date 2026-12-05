import { openMine } from '../lib/personal'
import { isSealed } from '../lib/seal'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useApp, useAction, useData, useTable } from '../lib/app'
import { LANGS, STAGES, when, cap, type Lang } from '../content/copy'
import { ACCOUNTANTS } from '../content/accountants'
import { prettyPhone, signOutClean } from '../lib/backend'
import { PATHS, isPersonal } from '../content/chapters'
import { weekOf } from './chapters'
import { lockOn, clearLock, resetNote, ConfirmCode } from './lock'
import { QuickExitButton } from './care'
import { Screen, Top, Body, Bar, Btn, Nav, Row, Switch, Choices, Field, ErrorBox, Skeleton, Empty, Chip, Avatar, Icon, Character, toast } from '../ui/kit'

export function Profile() {
  const { me, reload } = useApp()
  const rec = useData<any>('get_record')
  const [show, setShow] = useState(false)
  const [work, setWork] = useState(me?.profile?.working_on ?? '')
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const order = (me?.profile?.receive_order?.length ? me.profile.receive_order : []) as Lang[]
  const t = rec.data?.totals
  return (
    <Screen>
      <Top title="Your profile" />
      <Body>
        <div className="a-in" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <Avatar name={me?.profile?.name} size={64} />
          <span><span style={{ font: "700 22px/1.2 'Bricolage Grotesque', sans-serif", display: 'block' }}>{me?.profile?.name || 'You'}</span>
            <span className="t-small">{me?.couple?.status === 'active' ? `Paired with ${partner} since ${new Date(me.couple.paired_at).toLocaleDateString([], { day: 'numeric', month: 'long' })}` : 'Not paired'}</span></span>
        </div>
        <section className="list a-in d2">
          <p className="t-label">How you feel cared for</p>
          {order.length ? order.slice(0, 4).map((l, i) => (
            <div key={l} className="row" style={{ minHeight: 48, padding: '10px 14px' }}><span style={{ width: 26, height: 26, borderRadius: 13, background: 'var(--raised)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8125rem', fontWeight: 600, color: 'var(--accent)' }}>{i + 1}</span><span className="t-h3">{LANGS[l].title}</span></div>))
            : <Empty title="Not set yet" action={<Btn kind="secondary" to="/setup/receive">Set up your side</Btn>} />}
          {me?.partner && <p className="t-small">{partner} can see this, so they know what lands for you.</p>}
          <Link to={me?.couple?.b_id === me?.profile?.id ? '/setup/receive' : '/start/receive'} style={{ minHeight: 44, display: 'flex', alignItems: 'center', fontWeight: 600, textDecoration: 'none' }}>Retake the quiz</Link>
        </section>
        <Field label="What you’re working on" id="work" hint={me?.partner ? `${partner} can see this too.` : undefined}>
          <textarea id="work" className="textarea" style={{ minHeight: 64 }} value={work} onChange={e => setWork(e.target.value)}
            onBlur={async () => { if (work !== me?.profile?.working_on && (await run('update_profile', { p: { working_on: work } })) !== null) { await reload(); toast('Saved') } }} />
        </Field>
        {me?.couple?.status === 'active' && (show && t ? (
          <div className="a-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 8 }}>
            {[[t.deposits, 'Deposits'], [t.repairs, 'Repairs'], [t.weeks, 'Weeks']].map(([n, l]) => (
              <div key={l} className="card" style={{ padding: 12, gap: 4 }}><span className="t-num a-pop" style={{ font: "760 24px/1 'Bricolage Grotesque', sans-serif" }}>{n}</span><span className="t-small">{l}</span></div>))}
            <button className="btn btn-link" style={{ gridColumn: '1 / -1' }} onClick={() => setShow(false)}>Hide totals</button>
          </div>
        ) : rec.error ? <ErrorBox onRetry={rec.retry}>Your totals didn’t load.</ErrorBox> : (
          <button onClick={() => setShow(true)} disabled={!t} style={{ display: 'inline-flex', alignSelf: 'flex-start', alignItems: 'center', gap: 8, minHeight: 44, padding: '0 16px', borderRadius: 999, background: 'var(--raised)', color: 'var(--accent)', border: 0, fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}>
            <Icon name="eye" size={18} />Tap to see your totals</button>))}
        <div className="list a-in d6">
          <Row title="LuvVault" meta="Add-ons for the two of you" to="/vault" />
          <Row title="Goals" meta="What you’re working toward together" to="/goals" />
          <Row title="Settings" meta="Privacy, buddy, notifications" to="/settings" />
          <Row title="Notifications" meta="What needs you" to="/notifications" />
        </div>
      </Body>
      <Nav active="us" />
    </Screen>
  )
}

export function Settings() {
  const { me, be, user, reload } = useApp(); const nav = useNavigate()
  const { run, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const buddy = useTable<any>('buddies').rows?.[0]
  const set = async (p: Record<string, unknown>) => { if (await run('update_profile', { p }) !== null) { await reload(); toast('Saved') } }
  const paired = me?.couple?.status === 'active'
  const acc = (me?.profile?.accountant ?? 'owl') as keyof typeof ACCOUNTANTS
  const prefs = me?.private?.notif_prefs ?? {}
  const personal = isPersonal(me?.profile?.start_path) && !paired
  const resetDone = !!useTable<any>('weekly_resets', { eq: { week_of: weekOf() } }).rows?.length
  const buddyMeta = !buddy || ['cancelled', 'declined'].includes(buddy.status) ? 'Nobody yet. Only if you both say yes.' : buddy.status === 'active' ? `${buddy.name} sees your stage only` : `${buddy.name} · waiting on ${buddy.requested_by === me?.profile?.id ? partner : 'you'} to say yes`
  return (
    <Screen>
      <Top back={personal ? '/dating' : '/'} title="Settings" right={personal ? <QuickExitButton /> : undefined} />
      <Body tight>
        {error && <ErrorBox title="That didn’t save">{error}</ErrorBox>}
        <h2 className="t-label">Privacy</h2>
        {paired && <Row title={`What ${partner} can see`} meta="Confirmed entries, score, stage, profile" to="/settings/what-partner-sees" />}
        {paired && <Row title="Buddy access" meta={buddyMeta} to={!buddy || ['cancelled', 'declined'].includes(buddy.status) ? '/buddy/new' : buddy.status === 'active' ? '/buddy' : buddy.requested_by === me?.profile?.id ? '/buddy/pending' : '/buddy/ask'}
          right={buddy?.status === 'asked' ? <Chip>Asked</Chip> : undefined} />}
        <Row title="App lock" meta={resetNote() ? 'Your code was reset recently · check' : lockOn() ? 'On · a 6-digit code on this phone' : 'Off · for a shared phone'} to="/settings/lock" />
        <Row title="Lock screen and notifications" meta="Discreet mode, previews, quiet hours" to="/notifications/settings" />
        <Row title="Export everything" meta="Everything you wrote, as a file" to="/settings/export" />
        <Row title="Privacy, in full" meta="What we store, who can read it" to="/privacy" />
        <Switch checked={!!me?.private?.help_improve} onChange={v => set({ help_improve: v })} label="Help improve LuvBank" meta="Anonymous usage counts, never what you write" />
        <Switch checked={!!me?.private?.research} onChange={v => set({ research: v })} label="Research invitations" meta="Now and then, ask if we can learn from you" />
        <h2 className="t-label" style={{ marginTop: 10 }}>Your accountant</h2>
        <Row icon={<Character who={acc} size={44} className="" />} title={ACCOUNTANTS[acc].name} meta={ACCOUNTANTS[acc].style} to="/settings/accountant" right={<span style={{ color: 'var(--accent)', fontWeight: 600 }}>Change</span>} />
        <h2 className="t-label" style={{ marginTop: 10 }}>Notifications</h2>
        {paired && <Switch checked={prefs.needs !== false} onChange={v => set({ notif_prefs: { ...prefs, needs: v } })} label="When something needs you" meta="Notes to confirm, things named" />}
        {paired && <Switch checked={me?.profile?.read_status ?? true} onChange={v => set({ read_status: v })} label="Show when I’ve read something" meta={`${partner} sees “read” or “needs a little time”, nothing more`} />}
        {paired && <Row title="Your score on Home" meta={({ tap: 'Tap to see', always: 'Always show', stage: 'Stage only' } as any)[me?.profile?.score_display ?? 'tap']} to="/settings/score" />}
        <Switch checked={prefs.accountant !== false} onChange={v => set({ notif_prefs: { ...prefs, accountant: v } })} label="Accountant notes" meta="A few a week, never at night" />
        {paired && <Switch checked={prefs.nibble !== false} onChange={v => set({ notif_prefs: { ...prefs, nibble: v } })} label="Nibble" meta="A nudge after a few quiet days" />}
        <h2 className="t-label" style={{ marginTop: 10 }}>Look</h2>
        <div className="seg" role="group" aria-label="Theme">{(['system', 'light', 'dark'] as const).map(t => <button key={t} aria-pressed={(me?.profile?.theme ?? 'system') === t} onClick={() => set({ theme: t })}>{t === 'system' ? 'Match phone' : t === 'light' ? 'Light' : 'Dark'}</button>)}</div>
        <h2 className="t-label" style={{ marginTop: 10 }}>Support</h2>
        <Row icon="shield" title="Safety and support" meta="Help lines and Quick exit" to="/safety" />
        {paired && <Row icon="star" title="Mark a life event" meta="Make the app gentler, or celebrate" to="/life" />}
        {paired && <Row icon="pause" title="Take some space" meta="Pause the app together" to="/pause" />}
        {paired && <Row icon="spark" title="Going slower" meta="More room for repair, fewer prompts" to="/going-slower" />}
        <h2 className="t-label" style={{ marginTop: 10 }}>{paired || !personal ? 'Relationship' : 'Where you are'}</h2>
        {!paired && <Row icon="map" title="Where you are" meta={PATHS.find(x => x.value === me?.profile?.start_path)?.title ?? 'Not set'} to="/settings/path" />}
        {paired ? <Row title={`Unpair from ${partner}`} meta="Both histories stay intact." to="/unpair" />
          : me?.profile?.start_path === 'single' ? null : <Row title={isPersonal(me?.profile?.start_path) ? 'Ready to pair with someone?' : 'Invite your partner'} meta={me?.couple?.code ? `Your code: ${me.couple.code}` : 'Share a code. Your notes stay yours.'} to="/invite" />}
        <h2 className="t-label" style={{ marginTop: 10 }}>Growing</h2>
        <Row icon="map" title="Your chapters" meta="What’s open now, and what opens next" to="/chapters" />
        <Row icon="sun" title="Sunday reset" meta={resetDone ? 'Done this week' : 'Two minutes, once a week'} to="/reset" />
        <Row icon="book" title="Playbook" meta="Quick reads and this week’s mission" to="/playbook" />
        <Row icon="edit" title="Journal" meta="Private, always" to="/journal" />
        <Row icon="word" title="How LuvBank talks to you" meta={({ practical: 'Short and practical', reflective: 'Reflective', encouraging: 'Encouraging' } as any)[me?.profile?.talk_style ?? 'practical']} to="/settings/style" />
        {paired && <Row icon="gift" title="Concierge" meta="Gifts, plans, and what Wren can see" to="/concierge/settings" />}
        {paired && <Row icon="heart" title="How you like to receive" meta={`Share it with ${partner}, or keep it to yourself`} to="/concierge/receive" />}
        <Row icon="hands" title="Run a local business?" meta="List it in the Concierge" to="/partners" />
        <h2 className="t-label" style={{ marginTop: 10 }}>Account</h2>
        <Row title="Log out" meta={user?.email ? `Signed in as ${user.email.startsWith('+') ? prettyPhone(user.email.replace('@phone.preview', '')) : user.email}` : undefined} onClick={async () => { await signOutClean(be); await reload(); nav('/login') }} />
        <Row title="Delete my account" meta="Your notes and your account, for good" to="/settings/delete" />
        <p className="t-small center" style={{ marginTop: 8 }}>LuvBank never sells your data.</p>
      </Body>
    </Screen>
  )
}

/** Export: warn first, then download. Private notes come from export_mine; the shared record only while paired. */
export function ExportScreen() {
  const { me, be } = useApp(); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const [ok, setOk] = useState(!lockOn())
  if (!ok) return <Screen><Top back="/settings" title="Export everything" right={<QuickExitButton />} /><Body><ConfirmCode onOk={() => setOk(true)}><h2 className="t-h1">Enter your app lock code</h2><p className="t-small">So nobody else holding your phone can download your notes.</p></ConfirmCode></Body></Screen>
  const paired = me?.couple?.status === 'active'
  const go = async () => {
    setBusy(true); setErr('')
    try {
      const history = new URLSearchParams(location.search).has('history')
      const [mine, meNow, rec] = await Promise.all([be.rpc('export_mine'), be.rpc('get_me'), paired || history ? be.rpc('get_record') : Promise.resolve(null)])
      const m: any = { ...(meNow as any) }; if (!paired) { delete m.couple; delete m.partner }
      const own: any = { ...(mine as any) }
      // Private pages are sealed. Open them on this phone so the export is readable; ones it can't open are marked.
      const uid = me?.profile?.id ?? ''
      const openAll = async (x: any): Promise<any> => {
        if (typeof x === 'string') return isSealed(x) ? ((await openMine(uid, x)) ?? '[locked with an earlier recovery code]') : x
        if (Array.isArray(x)) return Promise.all(x.map(openAll))
        if (x && typeof x === 'object') { const o: any = {}; for (const k of Object.keys(x)) o[k] = await openAll(x[k]); return o }
        return x
      }
      for (const k of Object.keys(own)) own[k] = await openAll(own[k])
      // Leave out empty sections, and couple-only settings for someone who isn't paired.
      for (const k of Object.keys(own)) if (Array.isArray(own[k]) && !own[k].length) delete own[k]
      if (!paired) { for (const k of ['score_display', 'partner_name', 'read_status']) { if (m.profile) delete m.profile[k]; if (m.private) delete m.private[k] } for (const r of own.weekly_resets ?? []) delete r.share_heavy }
      if (me?.profile?.start_path === 'single') for (const r of own.looking_for ?? []) delete r.pace
      const out = { exported_at: new Date().toISOString(), me: m, ...own, ...(rec ? { shared_record: rec } : {}) }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `notes-${new Date().toISOString().slice(0, 10)}.json`; a.click()
      toast('Downloaded. Keep it somewhere only you can open.')
    } catch (e: any) { setErr(e?.message ?? 'The export didn’t finish. Nothing was downloaded.') } finally { setBusy(false) }
  }
  return (
    <Screen>
      <Top back="/settings" title="Export everything" right={<QuickExitButton />} />
      <Body>
        <p className="t-body sec">One file with everything you wrote: {paired ? 'your shared record, ' : ''}your list, {me?.profile?.start_path !== 'single' || paired ? 'date notes, ' : ''}journal, Sunday resets and settings.</p>
        <div className="card soft"><p className="t-h3">This file isn’t locked</p><p className="t-small" style={{ color: 'var(--text)' }}>Anyone who opens it can read it. Save it somewhere private, and delete it from Downloads if you share this phone.</p></div>
        {err && <ErrorBox title="Nothing was downloaded">{err}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} onClick={go}>Download my file</Btn><Btn kind="link" to="/settings">Not now</Btn></Bar>
    </Screen>
  )
}

export function DeleteAccount() {
  const { me, be, reload, user } = useApp(); const nav = useNavigate(); const { run, busy, error } = useAction(); const [sure, setSure] = useState(false)
  const [ok, setOk] = useState(!lockOn())
  if (!ok) return <Screen><Top back="/settings" title="Delete my account" right={<QuickExitButton />} /><Body><ConfirmCode onOk={() => setOk(true)}><h2 className="t-h1">Enter your app lock code</h2><p className="t-small">So nobody else holding your phone can delete your account.</p></ConfirmCode></Body></Screen>
  const paired = me?.couple?.status === 'active'
  return (
    <Screen>
      <Top back="/settings" title="Delete my account" right={<QuickExitButton />} />
      <Body>
        {paired ? <Empty title="Unpair first" action={<Btn kind="secondary" to="/unpair">Unpair</Btn>}>Your shared record is half your partner’s, so it isn’t deleted from here. Unpair first, then come back.</Empty> : <>
          <p className="t-body sec">This deletes your account and everything only you wrote: your list, {me?.profile?.start_path !== 'single' ? 'date notes, ' : ''}journal, Sunday resets, missions and accountant notes. It can’t be undone.</p>
          <Btn kind="secondary" to="/settings/export">Export a copy first</Btn>
          <Switch checked={sure} onChange={setSure} label="I understand this can’t be undone" />
          {error && <ErrorBox title="Not deleted">{error}</ErrorBox>}
        </>}
      </Body>
      {!paired && <Bar><Btn busy={busy} disabled={!sure} onClick={async () => { const uid = (user as any)?.id; if (await run('delete_my_account') !== null) { clearLock(uid); await signOutClean(be); try { localStorage.removeItem('lb-returning'); sessionStorage.setItem('lb-deleted', '1') } catch { /* fine */ } await reload(); nav('/signup', { replace: true }) } }}>Delete my account</Btn><Btn kind="link" to="/settings">Keep my account</Btn></Bar>}
    </Screen>
  )
}

export function WhatPartnerSees() {
  const { me, reload } = useApp()
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'; const P = cap(partner)
  const buddy = useTable<any>('buddies').rows?.[0]
  const yes = [['Things you’ve both confirmed', 'Yes'], ['Your words on confirmed entries', 'Yes'], ['Your shared score and stage', 'Yes'], ['Your profile and love language', 'Yes']]
  const no = [['Drafts and unsent replies', 'Never'], ['Your accountant’s notes', 'Never'], ['Your private game answers', 'Only after you both finish'], ['Your dating notes, journal and list', 'Never. They stay yours']]
  return (
    <Screen>
      <Top back title={`What ${partner} can see`} />
      <Body>
        <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>{P} sees</p>{yes.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: 'var(--accent)' }}>{v}</b></div>)}</div>
        <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>{P} never sees</p>{no.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}</div>
        <div className="card" style={{ gap: 0 }}><p className="t-label" style={{ marginBottom: 6 }}>Concierge</p>
          <div className="kv"><span>Your answers about receiving</span><b style={{ textAlign: 'right' }}>Only if you share them</b></div>
          <div className="kv"><span>Your hard days</span><b style={{ textAlign: 'right' }}>Only “today is a hard day”, and only if you turn that on. Never dates or notes</b></div>
          <div className="kv"><span>Your Concierge notebook, plans and chats</span><b style={{ textAlign: 'right' }}>Never</b></div></div>
        <Row title="What you’ve shared about receiving" meta="See it, change it or stop sharing" to="/concierge/receive" />
        <p className="t-label">You choose</p>
        <Switch checked={me?.profile?.read_status ?? true} onChange={async v => { await run('update_profile', { p: { read_status: v } }); await reload() }} label="Show when I’ve read something" meta={`${P} sees “read” or “needs a little time”. On by default. Turn it off any time and ${partner} sees nothing.`} />
        <Row title={buddy && !['cancelled', 'declined'].includes(buddy.status) ? `Buddy: ${buddy.name}` : 'Buddy'} meta={!buddy || ['cancelled', 'declined'].includes(buddy.status) ? 'Nobody. Only if you both say yes.' : buddy.status === 'active' ? `${buddy.name} sees your stage only` : `Waiting. Nothing goes to ${buddy.name} until you both say yes.`} to="/settings" />
        <Row title="Your score on Home" meta="Tap to see · Change" to="/settings/score" />
        <Row title="Lock screen and notifications" to="/notifications/settings" />
      </Body>
    </Screen>
  )
}

export function Notifications() {
  const { reload } = useApp(); const nav = useNavigate()
  const { rows, error, retry } = useTable<any>('notifications', { order: 'created_at', desc: true, limit: 60 })
  const { run } = useAction()
  const fresh = (rows ?? []).filter(n => !n.read_at); const old = (rows ?? []).filter(n => n.read_at)
  const open = async (n: any) => { if (!n.read_at) await run('mark_notifications_read', { p_ids: [n.id] }); await reload(); nav(n.link) }
  const item = (n: any, i: number) => (
    <button key={n.id} className="row a-in" style={{ animationDelay: `${i * 40}ms` }} onClick={() => open(n)}>
      <span className="well" style={['withdrawal', 'reply', 'didnt_land'].includes(n.kind) ? { background: 'var(--clay-bg)', color: 'var(--clay)' } : {}}>
        <Icon name={({ deposit: 'heart', confirmed: 'check', withdrawal: 'word', reply: 'word', repair: 'hands', game: 'together', vault: 'book', vault_entry: 'book', buddy: 'people', pause: 'pause', nudge: 'heart', life: 'star', paired: 'people', goal: 'target' } as any)[n.kind] ?? 'bell'} /></span>
      <span className="grow"><span className="t-h3">{n.title}</span>{n.body && <span className="t-small">{n.body}</span>}</span>
      <span className="t-small" style={{ fontSize: '0.8125rem', alignSelf: 'flex-start' }}>{when(n.created_at).replace(/^Today, /, '')}</span>
    </button>)
  return (
    <Screen>
      <Top back="/" title="Notifications" right={<Link to="/notifications/settings" className="icon-btn" aria-label="Notification settings"><Icon name="gear" /></Link>} />
      <Body tight>
        {error ? <ErrorBox onRetry={retry} /> : !rows ? [0, 1, 2].map(i => <Skeleton key={i} h={64} />)
          : !rows.length ? <Empty title="Nothing needs you">When your partner logs something for you, or names something, it shows up here.</Empty>
          : <>
            {fresh.length > 0 && <p className="t-label">Needs you</p>}{fresh.map(item)}
            {old.length > 0 && <p className="t-label" style={{ marginTop: 8 }}>Earlier</p>}{old.map(item)}
            {fresh.length > 0 && <Btn kind="link" onClick={async () => { await run('mark_notifications_read', {}); await reload() }}>Mark all as read</Btn>}
          </>}
      </Body>
    </Screen>
  )
}

export function NotifSettings() {
  const { me, reload } = useApp()
  const dating = me?.profile?.start_path !== 'single'
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const prefs = me?.private?.notif_prefs ?? {}
  const set = async (p: Record<string, unknown>) => { if (await run('update_profile', { p }) !== null) await reload() }
  const paired = me?.couple?.status === 'active'
  const flag = (k: string, label: string, meta: string) => <Switch key={k} checked={prefs[k] !== false} onChange={v => set({ notif_prefs: { ...prefs, [k]: v } })} label={label} meta={meta} />
  return (
    <Screen>
      <Top back="/settings" title="Notifications" right={isPersonal(me?.profile?.start_path) && !paired ? <QuickExitButton /> : undefined} />
      <Body tight>
        <Choices legend="On your lock screen" value={me?.profile?.notif_preview ?? 'names'} onChange={v => set({ notif_preview: v })} options={[
          paired
            ? { value: 'names', title: 'Names, no words', meta: `“${partner} logged something for you.” Recommended.` }
            : { value: 'names', title: 'Titles, no words', meta: '“Time for your Sunday reset.” Nothing you wrote.' },
          { value: 'discreet', title: 'Discreet', meta: `Only “Something new.” ${paired ? 'No names, no words. ' : ''}Good for shared phones. Your phone still shows the LuvBank name next to it.${paired ? '' : ' Recommended.'}` },
          paired
            ? { value: 'full', title: 'Show full previews', meta: `${partner}’s words appear on your lock screen.` }
            : { value: 'full', title: 'Show full previews', meta: 'Your accountant’s notes appear on your lock screen.' },
        ]} />
        <p className="t-label" style={{ marginTop: 10 }}>What to send</p>
        {paired ? <>
          {flag('needs', 'Something needs you', 'Notes, things named, repairs')}
          {flag('games', 'Game turns and reveals', 'When it’s your turn, or both have finished')}
          {flag('accountant', 'Accountant notes', 'A few a week')}
          {flag('state', 'State of Us', 'Once a month')}
          {flag('weather', 'Weather Report', 'A daily check-in')}
          {flag('nibble', 'Nibble', 'After a few quiet days')}
        </> : <>
          {dating && flag('checkin', 'Safety check-in reminders', 'When you set one, near the time you pick')}
          {flag('reset', 'Sunday reset', 'Once a week')}
          {flag('accountant', 'Accountant notes', 'A few a week')}
        </>}
        <div className="row"><span className="grow"><span className="t-h3">Quiet hours</span><span className="t-small">{dating ? 'Nothing between 10 pm and 8 am, except safety check-in reminders' : 'Nothing between 10 pm and 8 am'}</span></span><Chip tone="accent">On</Chip></div>
        <p className="t-small">Things that need you wait until morning. Nothing is lost.{dating ? ' Safety check-ins always come through.' : ''}</p>
        {!me?.private?.push_enabled && <Btn kind="secondary" to="/notifications/opt-in">Turn on notifications on this phone</Btn>}
      </Body>
    </Screen>
  )
}

export function Goals() {
  const { me } = useApp()
  const { rows, error, retry } = useTable<any>('goals', { order: 'created_at', desc: true })
  const { run, busy, error: err } = useAction()
  const [title, setTitle] = useState(''); const [adding, setAdding] = useState(false)
  const partner = me?.partner?.name ?? 'your partner'; const myId = me?.profile?.id
  const active = (rows ?? []).filter(g => g.status === 'active'); const proposed = (rows ?? []).filter(g => g.status === 'proposed'); const done = (rows ?? []).filter(g => g.status === 'done')
  return (
    <Screen>
      <Top back title="Goals" />
      <Body>
        {error ? <ErrorBox onRetry={retry} /> : !rows ? <Skeleton h={120} /> : <>
          {!rows.length && <Empty title="No goals yet">A goal is something you both agree to. It starts when you both say yes.</Empty>}
          {active.length > 0 && <p className="t-label">Now</p>}
          {active.map(g => (
            <div key={g.id} className="card a-in">
              <p className="t-h3">{g.title}</p>{g.why && <p className="t-small">{g.why}</p>}
              <div className="progress" style={{ height: 8 }}><span style={{ width: `${g.progress}%` }} /></div>
              <div className="btn-row">
                <Btn kind="secondary" onClick={() => run('update_goal', { p_id: g.id, p_progress: Math.min(100, g.progress + 20) })}>A step closer</Btn>
                <Btn kind="secondary" onClick={() => run('update_goal', { p_id: g.id, p_progress: 100, p_status: 'done' })}>We did it</Btn>
              </div>
            </div>))}
          {proposed.length > 0 && <p className="t-label">Suggested</p>}
          {proposed.map(g => (
            <div key={g.id} className="card soft a-in">
              <p className="t-h3">{g.title}</p><p className="t-small">{g.created_by === myId ? `Waiting for ${partner} to say yes` : `${partner} suggested this`}</p>
              {g.created_by !== myId && <Btn onClick={() => run('agree_goal', { p_id: g.id })}>Yes, let’s do it</Btn>}
            </div>))}
          {done.length > 0 && <p className="t-label">Reached</p>}
          {done.map(g => <Row key={g.id} icon="check" title={g.title} meta={`Reached ${when(g.created_at)}`} />)}
        </>}
        {adding && <div className="card a-in"><Field label="A goal for you both" id="g"><input id="g" className="input" value={title} onChange={e => setTitle(e.target.value)} placeholder="A walk every Sunday" /></Field>
          {err && <ErrorBox>{err}</ErrorBox>}
          <Btn busy={busy} disabled={!title.trim()} onClick={async () => { if (await run('propose_goal', { p_title: title.trim(), p_why: '' })) { setTitle(''); setAdding(false) } }}>Suggest to {partner}</Btn></div>}
        <p className="t-small center">{partner} sees your progress, not your notes.</p>
      </Body>
      {!adding && me?.couple?.status === 'active' && <Bar><Btn onClick={() => setAdding(true)}>Suggest a goal</Btn></Bar>}
    </Screen>
  )
}

const BUDDY_SEES = [['Your stage: thriving, growing, drifting or recovering', 'Yes'], ['Short notes to you both, like “Proud of you two”', 'Yes']]
const BUDDY_NEVER = [['Your entries or words', 'Never'], ['Your score', 'Never'], ['Anything from your accountant', 'Never']]
function BuddyTable({ name }: { name: string }) {
  return <div className="card" style={{ gap: 0 }}>
    <p className="t-label" style={{ marginBottom: 6 }}>{name} would see</p>{BUDDY_SEES.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b style={{ color: 'var(--accent)' }}>{v}</b></div>)}
    <p className="t-label" style={{ margin: '12px 0 6px' }}>{name} would never see</p>{BUDDY_NEVER.map(([k, v]) => <div key={k} className="kv"><span>{k}</span><b>{v}</b></div>)}
  </div>
}

export function BuddyNew() {
  const { me } = useApp(); const nav = useNavigate()
  const [name, setName] = useState('')
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title="Add a buddy" />
      <Body>
        <h1 className="t-h1">A friend who cheers you both on</h1>
        <p className="t-body sec">A buddy sees your stage only, and leaves the odd note. They’re only added if {partner} says yes too.</p>
        <Field label="Their first name" id="b"><input id="b" className="input" value={name} onChange={e => setName(e.target.value)} /></Field>
        <BuddyTable name={name || 'They'} />
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar><Btn busy={busy} disabled={!name.trim()} onClick={async () => { if (await run('ask_buddy', { p_name: name.trim() })) nav('/buddy/pending') }}>Ask {partner}</Btn></Bar>
    </Screen>
  )
}

export function BuddyPending() {
  const { me } = useApp(); const nav = useNavigate()
  const b = useTable<any>('buddies').rows?.[0]
  const { run, busy } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  if (b?.status === 'active') { nav('/buddy', { replace: true }); return null }
  return (
    <Screen>
      <Top back="/settings" title="Buddy request" />
      <Body>
        {!b ? <Skeleton h={200} /> : <>
          <div className="card a-rise" style={{ background: 'var(--brand)', borderColor: 'var(--brand)', color: 'var(--on-brand)' }}>
            <p className="t-label" style={{ color: 'var(--on-brand)', opacity: .8 }}>Waiting on {partner}</p>
            <h1 style={{ margin: 0, font: '700 20px/1.2 inherit' }}>You asked {partner} about {b.name}</h1>
            <p style={{ margin: 0, fontSize: '0.875rem', opacity: .9 }}>{b.name} is only added once {partner} says yes too. Until then, {b.name} sees nothing.</p>
          </div>
          <BuddyTable name={b.name} />
          <p className="t-small">If {partner} says no, you’ll see “Not right now” or “No thanks,” nothing else.</p>
        </>}
      </Body>
      <Bar><Btn to="/settings">Back to Settings</Btn><Btn kind="link" busy={busy} onClick={async () => { await run('cancel_buddy'); toast('Request canceled'); nav('/settings') }}>Cancel the request</Btn></Bar>
    </Screen>
  )
}

export function BuddyAsk() {
  const { me } = useApp(); const nav = useNavigate()
  const b = useTable<any>('buddies').rows?.[0]
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  const answer = async (yes: boolean) => { if (await run('answer_buddy', { p_yes: yes })) { toast(yes ? `${b?.name} is your buddy now.` : `${partner} will see “Not right now”.`); nav(yes ? '/buddy' : '/') } }
  return (
    <Screen>
      <Top close="/" title={`From ${partner}`} />
      <Body>
        {!b ? <Skeleton h={200} /> : <>
          <p className="t-label">A buddy needs you both</p>
          <h1 className="t-h1">{partner} would like {b.name} as your buddy</h1>
          <p className="t-body sec">{b.name} is {partner}’s friend. A buddy cheers you both on, and is only added if you say yes too.</p>
          <BuddyTable name={b.name} />
          <p className="t-small">Saying no is fine. {partner} will only see “Not right now” or “No thanks.” Either of you can remove {b.name} later.</p>
          {error && <ErrorBox>{error}</ErrorBox>}
        </>}
      </Body>
      <Bar>
        <Btn busy={busy} onClick={() => answer(true)}>Yes, add {b?.name ?? 'them'}</Btn>
        <div className="btn-row"><Btn kind="secondary" onClick={() => answer(false)}>Not right now</Btn><Btn kind="secondary" onClick={() => answer(false)}>No thanks</Btn></div>
      </Bar>
    </Screen>
  )
}

export function Buddy() {
  const { me } = useApp(); const nav = useNavigate()
  const b = useTable<any>('buddies').rows?.[0]
  const notes = useTable<any>('buddy_notes', { order: 'created_at', desc: true, limit: 3 }).rows
  const h = useData<any>('get_home')
  const { run } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title={b ? `${b.name}, your buddy` : 'Your buddy'} />
      <Body>
        <div className="card soft"><p className="t-label">What {b?.name ?? 'they'} see right now</p><span className="t-hero" style={{ fontSize: '2.25rem' }}>{h.data?.stage ?? '—'}</span></div>
        {notes?.[0] && <div className="card"><p className="t-label">{b?.name}’s note</p><p className="t-body" style={{ fontStyle: 'italic' }}>“{notes[0].body}”</p><p className="t-small">{when(notes[0].created_at)}</p></div>}
        <p className="t-small">You both said yes, so {b?.name} is your buddy. Either of you can remove {b?.name} at any time, and you’d each be told.</p>
        <BuddyTable name={b?.name ?? 'They'} />
      </Body>
      <Bar><Btn kind="secondary" onClick={async () => { await run('cancel_buddy'); toast(`${b?.name} was removed. ${partner} has been told.`); nav('/settings') }}>Remove {b?.name ?? 'buddy'}</Btn></Bar>
    </Screen>
  )
}

export function Graduation() {
  const rec = useData<any>('get_record')
  const last = rec.data?.stages?.[rec.data.stages.length - 1]
  return (
    <Screen className="grad">
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 30%, var(--brand) 0%, var(--bg) 70%)', opacity: .9 }} className="a-fade" />
      <Body style={{ position: 'relative', alignItems: 'center', textAlign: 'center', paddingTop: 100, gap: 16 }}>
        <p className="t-label a-in">New stage</p>
        <span className="t-hero a-pop d2" style={{ fontSize: '4rem' }}>{last?.to_stage ?? '—'}</span>
        <p className="t-body a-in d4" style={{ maxWidth: 320 }}>{last?.behaviour ?? STAGES.Growing}</p>
        <div className="card a-in d6" style={{ textAlign: 'left', alignSelf: 'stretch' }}>
          <p className="t-label">Behind it</p>
          <p className="t-small" style={{ color: 'var(--text)' }}>Confirmed by both of you, week after week.</p>
          <p className="t-small" style={{ color: 'var(--text)' }}>{rec.data?.totals?.repairs ?? 0} repairs made, none erased.</p>
        </div>
        <p className="t-small a-in d7" style={{ fontStyle: 'italic' }}>The badge is nice. The habit is the thing.</p>
      </Body>
      <Bar><Btn to="/">Keep going</Btn></Bar>
    </Screen>
  )
}

export function Unpair() {
  const { me, reload } = useApp(); const nav = useNavigate()
  const [note, setNote] = useState('')
  const { run, busy, error } = useAction()
  const partner = me?.partner?.name ?? 'your partner'
  return (
    <Screen>
      <Top back title="Unpair" />
      <Body>
        <h1 className="t-h1">Unpair from {partner}?</h1>
        {['You each keep your full history, exactly as it is.', `You can no longer log for each other, confirm, or play together.`, 'Your shared score stops. Each of you can continue in Solo mode.', `${partner} is told you’ve unpaired. Nothing you wrote privately is shared.`]
          .map(l => <p key={l} className="t-body" style={{ fontSize: '0.875rem', display: 'flex', gap: 10 }}><Icon name="info" size={18} color="var(--sec)" style={{ flex: 'none', marginTop: 2 }} />{l}</p>)}
        <Field label={`A note for ${partner} (optional)`} id="n" hint={`${partner} will see this.`}><textarea id="n" className="textarea" value={note} onChange={e => setNote(e.target.value)} /></Field>
        <Link to="/pause" style={{ fontWeight: 600, textDecoration: 'none', minHeight: 44, display: 'flex', alignItems: 'center' }}>Would taking some space be enough instead?</Link>
        {error && <ErrorBox>{error}</ErrorBox>}
      </Body>
      <Bar>
        <Btn kind="clay" busy={busy} onClick={async () => { if (await run('unpair', { p_note: note.trim() }) !== null) { await reload(); nav('/unpaired') } }}>Unpair from {partner}</Btn>
        <Btn kind="secondary" to="/">Keep us paired</Btn>
        <p className="t-small center">Both histories stay intact. You can pair again later with a new invite.</p>
      </Bar>
    </Screen>
  )
}

export function Unpaired() {
  const { reload } = useApp(); const nav = useNavigate()
  const { run } = useAction()
  return (
    <Screen>
      <Body style={{ paddingTop: 100, gap: 16 }}>
        <h1 className="t-h1 a-in">You’ve unpaired</h1>
        <p className="t-body sec a-in d2">Your history is all here, read-only. You can keep going on your own, export everything, or simply rest.</p>
      </Body>
      <Bar>
        <Btn onClick={async () => { await run('update_profile', { p: { start_path: 'solo' } }); await reload(); nav('/solo') }}>Continue in Solo mode</Btn>
        <Btn kind="secondary" to="/settings/export?history=1">Export my history</Btn>
        <Btn kind="link" to="/history">Close</Btn>
      </Bar>
    </Screen>
  )
}

export function PrivacyPolicy() {
  const { me } = useApp()
  return (
    <Screen>
      <Top back title="Privacy, in full" right={me && isPersonal(me.profile?.start_path) && me.couple?.status !== 'active' ? <QuickExitButton /> : undefined} />
      <Body>
        {[['What we store', 'Your account and settings. If you’re paired: what you and your partner log and confirm. If you’re single or dating: your list, date notes, journal and Sunday resets. Entries are encrypted.'],
          ['Who can read it', 'Your list, any date notes, journal, drafts, accountant notes, hopes and unfinished game answers are readable only by you, before and after you pair. Once you pair, confirmed entries are shared with the partner you pair with. This is enforced by the database itself, not just the app.'],
          ['Safety check-ins', 'We store the friend’s name, the place and the time only while a check-in is on. Ending it deletes them. We never contact your friend.'],
          ['What we never do', 'We never sell your data. Ads or sponsors, if any, are clearly labeled and never use what you write. Companies that make game packs never see your answers.'],
          ['Your controls', 'Export everything from Settings. Unpair any time; both histories stay intact. Delete your account from Settings; a paired account unpairs first.'],
          ['Buddies', 'A buddy sees your stage only, and only if you both said yes.']]
          .map(([h, t]) => <div key={h} className="card"><p className="t-h3">{h}</p><p className="t-body" style={{ fontSize: '0.875rem' }}>{t}</p></div>)}
      </Body>
    </Screen>
  )
}
