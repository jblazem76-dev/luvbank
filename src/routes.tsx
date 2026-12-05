import { Navigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import { SignUp, LogIn, SignUpEmail, LogInEmail, PhoneCode, Forgot, JoinCode } from './features/auth'
import { StartPath, StartCouple, Names, Receive, Give, Hopes, Privacy, Invite, InviteSent, Paired, JoinWelcome, PairedB, PushOptIn, JoinWaiting, InviteConfirm, StyleOnb } from './features/onboarding'
import { HomeScreen, ScoreSetting } from './features/home'
import { LogDeposit, AfterLog, ConfirmScreen, Confirmed, DidntLand, DidntLandSent, LogWithdrawal, WithdrawalSent, Reply, ReplyWords, ReplyLater, ReplySent, RepairScreen, RepairSent, RepairReceived } from './features/loop'
import { History, EntryDetail, Trend, Stats } from './features/record'
import { Profile, Settings, WhatPartnerSees, Notifications, NotifSettings, Goals, BuddyNew, BuddyPending, BuddyAsk, Buddy, Graduation, Unpair, Unpaired, PrivacyPolicy, ExportScreen, DeleteAccount } from './features/profile'
import { QuietExit, SafetyHub, PrivateResources, PauseRequest, PauseView, GoingSlower, LifeEvent, LifeHard, LifeCelebrate, LifeList, NudgeCards, NudgeCompose, NudgeReceived, StillWaiting, CheckIn, Unresolved, Digest } from './features/care'
import { Games, GameRoute, BuildCard, KitSend, StateHistory, WeatherMonth } from './features/games'
import { Vault, VaultAddon, VaultSettings } from './features/vault'
import { Solo } from './features/solo'
import { ChapterMap, StyleSettings, DatingHome, LookingFor, DateLog, DateDebrief, PeaceMonitor, SafetyCheck, Journal, WhereGoing, MakeItOfficial, WeeklyReset, NextChapter, ProposalPlanner, EngagedUnlock, MarriedUnlock, Playbook, PlaybookRead, PathPick, ForCouples, ForDating } from './features/chapters'
import { LockSettings } from './features/lock'
import { ConciergePlace } from './features/places'
import { ConciergeHome, ConciergeIntake, ConciergeReady, ConciergeInvite, ConciergeReceive, ConciergeSoon, ConciergeIdeas, ConciergeNotebook, ConciergeItem, ConciergePlan, ConciergeAfter, ConciergeAsk, ConciergeSettings, ConciergeSees, Days } from './features/concierge'
import { Partners } from './features/partners'
import { ForConcierge } from './features/concierge'
import { ConciergeFinds, ConciergeGuide } from './features/guides'
import { ConciergeUsuals, ConciergeScan, ReceiptOpen } from './features/receipts'
import { AccountantPick } from './features/onboarding'
import './features/plus'

export const routes: [string, ReactNode][] = [
  ['/signup', <SignUp />], ['/login', <LogIn />], ['/signup/email', <SignUpEmail />], ['/login/email', <LogInEmail />], ['/code', <PhoneCode />], ['/forgot', <Forgot />], ['/join', <JoinCode />], ['/join/welcome', <JoinWelcome />],
  ['/start', <StartPath />], ['/start/path', <StartPath />], ['/start/couple', <StartCouple />], ['/start/style', <StyleOnb />], ['/start/names', <Names />], ['/start/receive', <Receive />], ['/start/give', <Give />],
  ['/start/hopes', <Hopes />], ['/start/privacy', <Privacy />], ['/start/accountant', <AccountantPick />],
  ['/setup/style', <StyleOnb />], ['/setup/receive', <Receive />], ['/setup/give', <Give />], ['/setup/hopes', <Hopes />], ['/setup/privacy', <Privacy />], ['/setup/accountant', <AccountantPick />],
  ['/invite', <Invite />], ['/invite/sent', <InviteSent />], ['/paired', <ForCouples><Paired /></ForCouples>], ['/paired-b', <ForCouples><PairedB /></ForCouples>], ['/notifications/opt-in', <PushOptIn />],
  ['/', <HomeScreen />], ['/settings/score', <ForCouples><ScoreSetting /></ForCouples>],
  ['/log/deposit', <ForCouples><LogDeposit /></ForCouples>], ['/log/sent/:id', <ForCouples><AfterLog /></ForCouples>], ['/confirm/:id', <ForCouples><ConfirmScreen /></ForCouples>], ['/confirmed/:id', <ForCouples><Confirmed /></ForCouples>],
  ['/didnt-land/:id', <ForCouples><DidntLand /></ForCouples>], ['/didnt-land-sent', <ForCouples><DidntLandSent /></ForCouples>],
  ['/log/withdrawal', <ForCouples><LogWithdrawal /></ForCouples>], ['/log/withdrawal/sent', <ForCouples><WithdrawalSent /></ForCouples>],
  ['/reply/:id', <ForCouples><Reply /></ForCouples>], ['/reply/:id/later', <ForCouples><ReplyLater /></ForCouples>], ['/reply/:id/:kind', <ForCouples><ReplyWords /></ForCouples>], ['/reply-sent', <ForCouples><ReplySent /></ForCouples>],
  ['/repair/:id', <ForCouples><RepairScreen /></ForCouples>], ['/repair-sent', <ForCouples><RepairSent /></ForCouples>], ['/repair-received/:id', <ForCouples><RepairReceived /></ForCouples>],
  ['/history', <ForCouples><History /></ForCouples>], ['/history/:type/:id', <ForCouples><EntryDetail /></ForCouples>], ['/trend', <ForCouples><Trend /></ForCouples>], ['/stats', <ForCouples><Stats /></ForCouples>],
  ['/profile', <ForCouples><Profile /></ForCouples>], ['/settings', <Settings />], ['/settings/what-partner-sees', <ForCouples><WhatPartnerSees /></ForCouples>], ['/privacy/partner', <Navigate to="/settings/what-partner-sees" replace />], ['/settings/accountant', <AccountantPick fromSettings />],
  ['/notifications', <ForCouples><Notifications /></ForCouples>], ['/notifications/settings', <NotifSettings />],
  ['/goals', <ForCouples><Goals /></ForCouples>], ['/buddy/new', <ForCouples><BuddyNew /></ForCouples>], ['/buddy/pending', <ForCouples><BuddyPending /></ForCouples>], ['/buddy/ask', <ForCouples><BuddyAsk /></ForCouples>], ['/buddy', <ForCouples><Buddy /></ForCouples>],
  ['/graduation', <ForCouples><Graduation /></ForCouples>], ['/unpair', <ForCouples><Unpair /></ForCouples>], ['/unpaired', <ForCouples><Unpaired /></ForCouples>],
  ['/leave', <QuietExit />], ['/privacy', <PrivacyPolicy />], ['/safety', <SafetyHub />], ['/safety/resources', <PrivateResources />],
  ['/pause', <ForCouples><PauseRequest /></ForCouples>], ['/pause/:id', <ForCouples><PauseView /></ForCouples>], ['/going-slower', <ForCouples><GoingSlower /></ForCouples>],
  ['/life', <ForCouples><LifeList /></ForCouples>], ['/life/new', <ForCouples><LifeEvent /></ForCouples>], ['/life/hard', <ForCouples><LifeHard /></ForCouples>], ['/life/celebrate', <ForCouples><LifeCelebrate /></ForCouples>],
  ['/cards', <ForCouples><NudgeCards /></ForCouples>], ['/cards/:kind', <ForCouples><NudgeCompose /></ForCouples>], ['/nudge/:id', <ForCouples><NudgeReceived /></ForCouples>],
  ['/still-waiting', <ForCouples><StillWaiting /></ForCouples>], ['/check-in', <ForCouples><CheckIn /></ForCouples>], ['/unresolved', <ForCouples><Unresolved /></ForCouples>], ['/digest', <ForCouples><Digest /></ForCouples>],
  ['/games', <ForCouples><Games /></ForCouples>], ['/games/state_of_us/history', <ForCouples><StateHistory /></ForCouples>], ['/games/weather/month', <ForCouples><WeatherMonth /></ForCouples>],
  ['/games/card/:game', <ForCouples><BuildCard /></ForCouples>], ['/games/kit/send', <ForCouples><KitSend /></ForCouples>], ['/games/:key', <ForCouples><GameRoute /></ForCouples>],
  ['/vault', <ForConcierge><Vault /></ForConcierge>], ['/vault/:key', <ForCouples><VaultAddon /></ForCouples>], ['/vault/:key/settings', <ForCouples><VaultSettings /></ForCouples>],
  ['/solo', <ForCouples><Solo /></ForCouples>],
  ['/chapters', <ChapterMap />], ['/chapters/engaged', <ForCouples><EngagedUnlock /></ForCouples>], ['/chapters/married', <ForCouples><MarriedUnlock /></ForCouples>], ['/settings/style', <StyleSettings />], ['/settings/path', <PathPick />], ['/settings/lock', <LockSettings />], ['/settings/export', <ExportScreen />], ['/settings/delete', <DeleteAccount />],
  ['/dating', <DatingHome />], ['/dating/list', <LookingFor />], ['/dating/new', <ForDating><DateLog /></ForDating>], ['/dating/peace', <ForDating><PeaceMonitor /></ForDating>], ['/dating/safety', <ForDating><SafetyCheck /></ForDating>],
  ['/dating/where', <ForDating><WhereGoing /></ForDating>], ['/dating/official', <ForDating><MakeItOfficial /></ForDating>], ['/dating/:id', <ForDating><DateDebrief /></ForDating>],
  ['/journal', <Journal />], ['/reset', <WeeklyReset />], ['/next-chapter', <ForCouples><NextChapter /></ForCouples>], ['/proposal', <ForCouples><ProposalPlanner /></ForCouples>],
  ['/playbook', <Playbook />], ['/playbook/:id', <PlaybookRead />], ['/join/waiting', <JoinWaiting />], ['/invite/confirm', <InviteConfirm />], ['/gifts', <ForConcierge><ConciergeHome /></ForConcierge>],
  ['/concierge', <ForConcierge><ConciergeHome /></ForConcierge>], ['/concierge/start', <ForConcierge><ConciergeIntake /></ForConcierge>], ['/concierge/ready', <ForConcierge><ConciergeReady /></ForConcierge>],
  ['/concierge/invite', <ForConcierge><ConciergeInvite /></ForConcierge>], ['/concierge/receive', <ForConcierge><ConciergeReceive /></ForConcierge>], ['/concierge/soon', <ForConcierge><ConciergeSoon /></ForConcierge>],
  ['/concierge/ideas', <ForConcierge><ConciergeIdeas /></ForConcierge>], ['/concierge/notebook', <ForConcierge><ConciergeNotebook /></ForConcierge>], ['/concierge/place/:id', <ForConcierge><ConciergePlace /></ForConcierge>], ['/concierge/item/:id', <ForConcierge><ConciergeItem /></ForConcierge>],
  ['/concierge/plan', <ForConcierge><ConciergePlan /></ForConcierge>], ['/concierge/plan/:id', <ForConcierge><ConciergePlan /></ForConcierge>], ['/concierge/after', <ForConcierge><ConciergeAfter /></ForConcierge>], ['/concierge/after/:id', <ForConcierge><ConciergeAfter /></ForConcierge>],
  ['/concierge/find', <ForConcierge><ConciergeFinds /></ForConcierge>], ['/concierge/usuals', <ForConcierge><ConciergeUsuals /></ForConcierge>], ['/concierge/scan', <ForConcierge><ConciergeScan /></ForConcierge>], ['/r/:id', <ForConcierge><ReceiptOpen /></ForConcierge>], ['/concierge/find/:id', <ForConcierge><ConciergeGuide /></ForConcierge>], ['/concierge/ask', <ForConcierge><ConciergeAsk /></ForConcierge>], ['/concierge/settings', <ForConcierge><ConciergeSettings /></ForConcierge>], ['/concierge/sees', <ForConcierge><ConciergeSees /></ForConcierge>], ['/concierge/days', <ForCouples><Days /></ForCouples>],
  ['/partners', <Partners />],
]
