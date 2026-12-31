import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { toast } from 'sonner'
import { Button } from '~/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '~/components/ui/dialog'
import { usePersisted } from '~/lib/config-store'
import { analyseMatch } from '~/lib/match/analyse'
import { writeChronicle } from '~/lib/match/chronicle/write'
import { useOfferedPrints } from '~/lib/match/print/inbox'
import { remember } from '~/lib/match/print/known'
import { teamProfile } from '~/lib/match/teams'
import type { MatchCorrections, MatchDocument, MatchEvent, MatchPhase, MatchSetup, NarrationLine, Side } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import ChronicleView from './chronicle-view'
import type { PhaseStep } from './clock-control'
import {
	COURSE_STARTS,
	addClock,
	addEvent,
	changeEvent,
	clockOf,
	confirmEvent,
	isMajor,
	knownNames,
	manualEvent,
	markCourse,
	offsetOfMinute,
	phaseOfMinute,
	removeClock,
	removeEvent,
	restoreEvent,
	valuesOf,
	type EventValues,
} from './corrections'
import EventEditor from './event-editor'
import { UNNAMED_TEAMS, describeEvent, minuteLabel, type TeamLabels } from './event-text'
import MatchSetupForm from './match-setup-form'
import MomentumChart from './momentum-chart'
import { Segmented, SHOW_DETAILS } from './parts'
import Scoreboard from './scoreboard'
import Timeline from './timeline'

interface Props {
	document: MatchDocument
	onChange: (document: MatchDocument) => void
	live: boolean
	/** Where the recording is now; it ticks, so nothing heavy may depend on it. */
	nowMs: number | null
	/** The words still being spoken. */
	provisional: NarrationLine | null
}

/**
 * An error here must not take the recording's page with it: the rules read whatever people say, for
 * two hours. It is tried again with the next words, or the next change.
 */
export default function MatchReport(props: Props) {
	return (
		<ErrorBoundary
			resetKeys={[props.document]}
			onError={(error) => console.error('the match report failed:', error)}
			fallback={<p className="rounded-xl border border-border/60 bg-card px-4 py-3 text-sm text-muted-foreground">{m.matchFailed()}</p>}>
			<Report {...props} />
		</ErrorBoundary>
	)
}

/**
 * What is made of a match commentary: the score, what happened, and the chronicle written from it.
 * While recording it fills the height it is given and its two columns scroll by themselves; in a
 * saved project it is as long as it is and scrolls with the page.
 */
function Report({ document, onChange, live, nowMs, provisional }: Props) {
	const { setup, corrections, lines, seed, rerolls } = document
	const [tab, setTab] = useState<'summary' | 'chronicle'>('summary')
	const [editing, setEditing] = useState<MatchEvent | 'new' | null>(null)
	const [editingTeams, setEditingTeams] = useState(false)
	// A print dropped on the window goes to the form, which reads it.
	const prints = useOfferedPrints()
	useEffect(() => {
		if (prints.length > 0) setEditingTeams(true)
	}, [prints])
	const [showDetails] = usePersisted(SHOW_DETAILS, true)

	const analysis = useMemo(() => analyseMatch(lines, setup, corrections, null), [lines, setup, corrections])
	const spoken = useDeferredValue(provisional)
	const hearing = useMemo(
		() => (spoken ? analyseMatch(lines, setup, corrections, spoken).events.filter((event) => event.provisional) : NOTHING),
		[lines, setup, corrections, spoken],
	)
	const chronicle = useMemo(() => writeChronicle(analysis, setup, { seed, rerolls }), [analysis, setup, seed, rerolls])

	const teams = useMemo<TeamLabels>(
		() => ({
			home: setup.home.name.trim() ? teamProfile(setup.home.name) : UNNAMED_TEAMS.home,
			away: setup.away.name.trim() ? teamProfile(setup.away.name) : UNNAMED_TEAMS.away,
		}),
		[setup.home.name, setup.away.name],
	)
	// What the user marked after the last words heard counts as well, so the end is where the later of the two is.
	const clock = analysis.minuteAt(
		Math.max(nowMs ?? 0, lines[lines.length - 1]?.offsetMs ?? 0, corrections.clock[corrections.clock.length - 1]?.offsetMs ?? 0),
	)
	const referee = setup.officials?.referee?.trim()
	const names = useMemo<Record<Side, string>>(
		() => ({ home: setup.home.name.trim() || m.matchHome(), away: setup.away.name.trim() || m.matchAway() }),
		[setup.home.name, setup.away.name],
	)

	// Everything the user does is applied to the match as it is by then: it may have gone on since.
	const latest = useRef({ document, onChange, nowMs, analysis })
	useLayoutEffect(() => {
		latest.current = { document, onChange, nowMs, analysis }
	})
	const change = useCallback((patch: (document: MatchDocument) => Partial<MatchDocument>) => {
		const next = { ...latest.current.document, ...patch(latest.current.document) }
		latest.current.document = next
		latest.current.onChange(next)
	}, [])
	const correct = useCallback(
		(correction: (corrections: MatchCorrections) => MatchCorrections) => change((current) => ({ corrections: correction(current.corrections) })),
		[change],
	)
	const offerUndo = useUndoToast()

	const remove = useCallback(
		(event: MatchEvent) => {
			const anchor = clockOf(latest.current.document.corrections, event)
			correct((current) => (anchor ? removeClock(removeEvent(current, event), anchor) : removeEvent(current, event)))
			offerUndo(m.matchEventRemoved(), () =>
				correct((current) => (anchor ? addClock(restoreEvent(current, event), anchor) : restoreEvent(current, event))),
			)
		},
		[correct, offerUndo],
	)
	const confirm = useCallback((event: MatchEvent) => correct((current) => confirmEvent(current, event)), [correct])
	const add = useCallback(() => setEditing('new'), [])
	const rewrite = useCallback(() => change(() => ({ seed: Math.floor(Math.random() * 0x7fffffff), rerolls: {} })), [change])
	const reword = useCallback((id: string) => change((current) => ({ rerolls: { ...current.rerolls, [id]: (current.rerolls[id] ?? 0) + 1 } })), [change])

	function setClock(phase: MatchPhase, minute: number) {
		if (latest.current.nowMs === null) return
		const anchor = { offsetMs: latest.current.nowMs, phase, minute }
		correct((current) => addClock(current, anchor))
		offerUndo(m.matchClockDone({ minute: String(minute) }), () => correct((current) => removeClock(current, anchor)))
	}

	function markPhase(step: PhaseStep) {
		const offsetMs = latest.current.nowMs
		if (offsetMs === null) return
		// The whistle comes in added time, when the clock knows it: 45+3, not 45.
		const now = latest.current.analysis.minuteAt(offsetMs)
		const values = { ...NEW_EVENT, kind: step.kind, minute: step.minute, added: now?.minute === step.minute ? now.added : null }
		const event = manualEvent(values, { offsetMs, phase: COURSE_STARTS[step.kind]!.phase })
		correct((current) => markCourse(current, event))
		offerUndo(m.matchMarked({ phase: step.label() }), () =>
			correct((current) => {
				const anchor = clockOf(current, event)
				return anchor ? removeClock(removeEvent(current, event), anchor) : removeEvent(current, event)
			}),
		)
	}

	function save(values: EventValues) {
		if (editing && editing !== 'new') correct((current) => changeEvent(current, editing, values))
		else {
			const { analysis, nowMs, document } = latest.current
			const endMs = Math.max(nowMs ?? 0, document.lines[document.lines.length - 1]?.offsetMs ?? 0)
			const now = analysis.minuteAt(endMs)
			const current = values.minute === null || (live && now?.minute === values.minute)
			const offsetMs = current ? endMs : offsetOfMinute(analysis, values.minute!, values.added, endMs)
			const phase = COURSE_STARTS[values.kind]?.phase ?? (current ? (now?.phase ?? analysis.phase) : phaseOfMinute(values.minute!))
			const event = manualEvent(values, { offsetMs, phase })
			// "It is half-time now" sets the clock too; an interval put in its place afterwards does not.
			correct((corrections) => (live && current ? markCourse(corrections, event) : addEvent(corrections, event)))
		}
		setEditing(null)
	}

	const switcher = useMemo(
		() => (
			<Segmented
				label={m.matchTab()}
				value={tab}
				onChange={setTab}
				options={[
					{ value: 'summary', label: m.matchSummary() },
					{ value: 'chronicle', label: m.matchChronicle() },
				]}
			/>
		),
		[tab],
	)

	/** A new event is most likely happening right now. */
	function newEvent(): EventValues {
		const now = live && nowMs !== null ? analysis.minuteAt(nowMs) : null
		return { ...NEW_EVENT, minute: now?.minute ?? null, added: now?.added ?? null }
	}

	return (
		<div className={cn('@container/match w-full min-w-0', live && 'h-full min-h-0 overflow-y-auto')}>
			<div className={cn('flex flex-col gap-3', live && 'h-full')}>
				<Scoreboard
					analysis={analysis}
					names={names}
					about={[setup.competition.trim(), showDetails ? setup.stadium.trim() : '', referee ? `${m.matchReferee()}: ${referee}` : '']}
					coaches={showDetails ? { home: setup.home.coach?.trim(), away: setup.away.coach?.trim() } : {}}
					clock={live && nowMs !== null ? clock : null}
					phase={clock?.phase ?? analysis.phase}
					live={live}
					onEditTeams={() => setEditingTeams(true)}
					onClock={setClock}
					onPhase={markPhase}
				/>
				<MomentumChart analysis={analysis} names={names} teams={teams} live={live} />
				{/* Side by side when there is room for both, one at a time when there is not. */}
				<div
					className={cn(
						'grid grid-cols-1 gap-x-8 @[900px]/match:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]',
						live ? 'min-h-60 flex-1 grid-rows-[minmax(0,1fr)]' : 'items-start pt-2',
					)}>
					<Timeline
						events={analysis.events}
						hearing={hearing}
						teams={teams}
						live={live}
						switcher={switcher}
						onAdd={add}
						onEdit={setEditing}
						onRemove={remove}
						onConfirm={confirm}
						className={cn('@[900px]/match:flex', tab === 'summary' ? 'flex' : 'hidden')}
					/>
					<ChronicleView
						chronicle={chronicle}
						rerolls={rerolls}
						fileName={
							setup.home.name.trim() && setup.away.name.trim() ? `${setup.home.name.trim()} - ${setup.away.name.trim()}` : m.matchChronicle()
						}
						live={live}
						switcher={switcher}
						onRewrite={rewrite}
						onReword={reword}
						className={cn('@[900px]/match:flex', tab === 'chronicle' ? 'flex' : 'hidden')}
					/>
				</div>
			</div>

			{live && <Announcer events={analysis.events} teams={teams} />}
			{editing && (
				<EventEditor
					key={editing === 'new' ? 'new' : editing.id}
					initial={editing === 'new' ? newEvent() : valuesOf(editing)}
					quote={editing === 'new' ? '' : editing.quote.trim()}
					adding={editing === 'new'}
					names={knownNames(setup, analysis.events)}
					teams={{ home: setup.home.name.trim() ? teams.home.name : names.home, away: setup.away.name.trim() ? teams.away.name : names.away }}
					onSave={save}
					onClose={() => setEditing(null)}
				/>
			)}
			{editingTeams && (
				<TeamsDialog
					setup={setup}
					onSave={(edited) => {
						remember(edited)
						change(() => ({ setup: edited }))
						setEditingTeams(false)
					}}
					onClose={() => setEditingTeams(false)}
				/>
			)}
		</div>
	)
}

const NOTHING: MatchEvent[] = []
const NEW_EVENT: EventValues = { kind: 'goal', side: null, minute: null, added: null, player: null, otherPlayer: null }

/** One undo at a time, gone with the match it belongs to. */
function useUndoToast() {
	const shown = useRef<string | number | null>(null)
	useEffect(
		() => () => {
			if (shown.current !== null) toast.dismiss(shown.current)
		},
		[],
	)
	return useCallback((message: string, undo: () => void) => {
		if (shown.current !== null) toast.dismiss(shown.current)
		shown.current = toast(message, { position: 'bottom-center', duration: 7000, action: { label: m.matchUndo(), onClick: undo } })
	}, [])
}

/** Says goals, sendings-off and the like to a screen reader as they come; nothing for the rest. */
const Announcer = memo(function Announcer({ events, teams }: { events: MatchEvent[]; teams: TeamLabels }) {
	const [spoken, setSpoken] = useState('')
	const known = useRef<Set<string> | null>(null)
	useEffect(() => {
		const major = events.filter(isMajor)
		const fresh = known.current ? major.filter((event) => !known.current!.has(event.id) && !event.manual) : []
		known.current = new Set([...(known.current ?? []), ...major.map((event) => event.id)])
		if (fresh.length > 0) setSpoken(fresh.map((event) => [minuteLabel(event), describeEvent(event, teams)].filter(Boolean).join(' ')).join('. '))
	}, [events, teams])
	return (
		<p aria-live="polite" lang="pt-PT" className="sr-only">
			{spoken}
		</p>
	)
})

/** The teams can be named (or their squads pasted) at any time: everything heard is read again. */
function TeamsDialog({ setup, onSave, onClose }: { setup: MatchSetup; onSave: (setup: MatchSetup) => void; onClose: () => void }) {
	// A draft of its own: reading a whole match again on every letter would be slow.
	const [draft, setDraft] = useState(setup)
	return (
		<Dialog open onOpenChange={(open) => !open && onClose()}>
			<DialogContent className="max-w-xl rounded-2xl" aria-describedby={undefined}>
				<DialogHeader>
					<DialogTitle>{m.matchTeams()}</DialogTitle>
				</DialogHeader>
				<form
					onSubmit={(event) => {
						event.preventDefault()
						onSave(draft)
					}}>
					<MatchSetupForm setup={draft} onChange={setDraft} started />
					<DialogFooter className="mt-6">
						<Button type="button" variant="ghost" size="sm" onClick={onClose}>
							{m.cancel()}
						</Button>
						<Button type="submit" size="sm">
							{m.matchSave()}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	)
}
