import type { ReactNode } from 'react'
import { SignUp, LogIn, SignUpEmail, LogInEmail, PhoneCode, Forgot, JoinCode } from './features/auth'
import { StartPath, Names, Receive, Give, Hopes, Privacy, Invite, InviteSent, Paired, JoinWelcome, PairedB, PushOptIn, JoinWaiting, InviteConfirm, StyleOnb } from './features/onboarding'
import { HomeScreen, ScoreSetting } from './features/home'
import { LogDeposit, AfterLog, ConfirmScreen, Confirmed, DidntLand, DidntLandSent, LogWithdrawal, WithdrawalSent, Reply, ReplyWords, ReplyLater, ReplySent, RepairScreen, RepairSent, RepairReceived } from './features/loop'
import { History, EntryDetail, Trend, Stats } from './features/record'
import { Profile, Settings, WhatPartnerSees, Notifications, NotifSettings, Goals, BuddyNew, BuddyPending, BuddyAsk, Buddy, Graduation, Unpair, Unpaired, PrivacyPolicy } from './features/profile'
import { QuietExit, SafetyHub, PrivateResources, PauseRequest, PauseView, GoingSlower, LifeEvent, LifeHard, LifeCelebrate, LifeList, NudgeCards, NudgeCompose, NudgeReceived, StillWaiting, CheckIn, Unresolved, Digest } from './features/care'
import { Games, GameRoute, BuildCard, KitSend, StateHistory, WeatherMonth } from './features/games'
import { Vault, VaultAddon, VaultSettings } from './features/vault'
import { Solo } from './features/solo'
import { ChapterMap, StyleSettings, DatingHome, LookingFor, DateLog, DateDebrief, PeaceMonitor, SafetyCheck, Journal, WhereGoing, MakeItOfficial, WeeklyReset, NextChapter, ProposalPlanner, EngagedUnlock, Playbook, PlaybookRead, PathPick, ForCouples } from './features/chapters'
import { LockSettings } from './features/lock'
import { Gifts } from './features/gifts'
import { AccountantPick } from './features/onboarding'
import './features/plus'

export const routes: [string, ReactNode][] = [
  ['/signup', <SignUp />], ['/login', <LogIn />], ['/signup/email', <SignUpEmail />], ['/login/email', <LogInEmail />], ['/code', <PhoneCode />], ['/forgot', <Forgot />], ['/join', <JoinCode />], ['/join/welcome', <JoinWelcome />],
  ['/start', <StartPath />], ['/start/path', <StartPath />], ['/start/style', <StyleOnb />], ['/start/names', <Names />], ['/start/receive', <Receive />], ['/start/give', <Give />],
  ['/start/hopes', <Hopes />], ['/start/privacy', <Privacy />], ['/start/accountant', <AccountantPick />],
  ['/setup/style', <StyleOnb />], ['/setup/receive', <Receive />], ['/setup/give', <Give />], ['/setup/hopes', <Hopes />], ['/setup/privacy', <Privacy />], ['/setup/accountant', <AccountantPick />],
  ['/invite', <Invite />], ['/invite/sent', <InviteSent />], ['/paired', <Paired />], ['/paired-b', <PairedB />], ['/notifications/opt-in', <PushOptIn />],
  ['/', <HomeScreen />], ['/settings/score', <ScoreSetting />],
  ['/log/deposit', <LogDeposit />], ['/log/sent/:id', <AfterLog />], ['/confirm/:id', <ConfirmScreen />], ['/confirmed/:id', <Confirmed />],
  ['/didnt-land/:id', <DidntLand />], ['/didnt-land-sent', <DidntLandSent />],
  ['/log/withdrawal', <LogWithdrawal />], ['/log/withdrawal/sent', <WithdrawalSent />],
  ['/reply/:id', <Reply />], ['/reply/:id/later', <ReplyLater />], ['/reply/:id/:kind', <ReplyWords />], ['/reply-sent', <ReplySent />],
  ['/repair/:id', <RepairScreen />], ['/repair-sent', <RepairSent />], ['/repair-received/:id', <RepairReceived />],
  ['/history', <History />], ['/history/:type/:id', <EntryDetail />], ['/trend', <Trend />], ['/stats', <Stats />],
  ['/profile', <Profile />], ['/settings', <Settings />], ['/settings/what-partner-sees', <WhatPartnerSees />], ['/settings/accountant', <AccountantPick fromSettings />],
  ['/notifications', <Notifications />], ['/notifications/settings', <NotifSettings />],
  ['/goals', <Goals />], ['/buddy/new', <BuddyNew />], ['/buddy/pending', <BuddyPending />], ['/buddy/ask', <BuddyAsk />], ['/buddy', <Buddy />],
  ['/graduation', <Graduation />], ['/unpair', <Unpair />], ['/unpaired', <Unpaired />],
  ['/leave', <QuietExit />], ['/privacy', <PrivacyPolicy />], ['/safety', <SafetyHub />], ['/safety/resources', <PrivateResources />],
  ['/pause', <PauseRequest />], ['/pause/:id', <PauseView />], ['/going-slower', <GoingSlower />],
  ['/life', <LifeList />], ['/life/new', <LifeEvent />], ['/life/hard', <LifeHard />], ['/life/celebrate', <LifeCelebrate />],
  ['/cards', <NudgeCards />], ['/cards/:kind', <NudgeCompose />], ['/nudge/:id', <NudgeReceived />],
  ['/still-waiting', <StillWaiting />], ['/check-in', <CheckIn />], ['/unresolved', <Unresolved />], ['/digest', <Digest />],
  ['/games', <ForCouples><Games /></ForCouples>], ['/games/state_of_us/history', <ForCouples><StateHistory /></ForCouples>], ['/games/weather/month', <ForCouples><WeatherMonth /></ForCouples>],
  ['/games/card/:game', <ForCouples><BuildCard /></ForCouples>], ['/games/kit/send', <ForCouples><KitSend /></ForCouples>], ['/games/:key', <ForCouples><GameRoute /></ForCouples>],
  ['/vault', <ForCouples><Vault /></ForCouples>], ['/vault/:key', <ForCouples><VaultAddon /></ForCouples>], ['/vault/:key/settings', <ForCouples><VaultSettings /></ForCouples>],
  ['/solo', <Solo />],
  ['/chapters', <ChapterMap />], ['/chapters/engaged', <EngagedUnlock />], ['/settings/style', <StyleSettings />], ['/settings/path', <PathPick />], ['/settings/lock', <LockSettings />],
  ['/dating', <DatingHome />], ['/dating/list', <LookingFor />], ['/dating/new', <DateLog />], ['/dating/peace', <PeaceMonitor />], ['/dating/safety', <SafetyCheck />],
  ['/dating/where', <WhereGoing />], ['/dating/official', <MakeItOfficial />], ['/dating/:id', <DateDebrief />],
  ['/journal', <Journal />], ['/reset', <WeeklyReset />], ['/next-chapter', <NextChapter />], ['/proposal', <ProposalPlanner />],
  ['/playbook', <Playbook />], ['/playbook/:id', <PlaybookRead />], ['/join/waiting', <JoinWaiting />], ['/invite/confirm', <InviteConfirm />], ['/gifts', <ForCouples><Gifts /></ForCouples>],
]
