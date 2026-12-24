import type { ClockAnchor, EventPatch, MatchAnalysis, MatchCorrections, MatchEvent, MatchEventKind, MatchPhase, MatchSetup, Side } from '~/lib/match/types'
import { squadOf } from '~/lib/match/names'
import { nameKey } from '~/lib/match/squad'

/**
 * What the user puts right in the summary, as pure functions over `MatchCorrections`. Each takes
 * the corrections of the moment, not a copy from when a button was drawn: the match goes on while
 * a dialog is open or an undo is on offer.
 */

export type EventField = 'side' | 'minute' | 'player' | 'otherPlayer' | 'manner' | 'outcome' | 'decision' | 'ownGoal' | 'secondYellow' | 'count'

/** What there is to say about each kind; the rest is hidden and cleared. */
export const EVENT_FIELDS: Record<MatchEventKind, EventField[]> = {
	kickoff: ['minute'],
	halftime: ['minute'],
	secondHalf: ['minute'],
	extraTime: ['minute'],
	shootout: ['minute'],
	fulltime: ['minute'],
	addedTime: ['minute', 'count'],
	goal: ['side', 'minute', 'player', 'otherPlayer', 'manner', 'ownGoal'],
	disallowedGoal: ['side', 'minute', 'player'],
	penaltyAwarded: ['side', 'minute', 'player'],
	penaltyMissed: ['side', 'minute', 'player', 'outcome', 'otherPlayer'],
	yellowCard: ['side', 'minute', 'player'],
	redCard: ['side', 'minute', 'player', 'secondYellow'],
	var: ['side', 'minute', 'decision'],
	shot: ['side', 'minute', 'player', 'manner', 'outcome', 'otherPlayer'],
	chance: ['side', 'minute', 'player', 'manner', 'outcome', 'otherPlayer'],
	corner: ['side', 'minute'],
	offside: ['side', 'minute', 'player'],
	injury: ['side', 'minute', 'player'],
	substitution: ['side', 'minute', 'player', 'otherPlayer'],
	attendance: ['minute', 'count'],
}

/** Whose event it is matters to the score, the numbers or the story, and is not known. */
export function lacksTeam(event: MatchEvent) {
	return event.side === null && event.kind !== 'var' && EVENT_FIELDS[event.kind].includes('side')
}

/** The goalkeeper only matters when there was a save. */
export function hasField(kind: MatchEventKind, field: EventField, outcome: EventPatch['outcome']) {
	if (!EVENT_FIELDS[kind].includes(field)) return false
	return !(field === 'otherPlayer' && EVENT_FIELDS[kind].includes('outcome')) || outcome === 'saved'
}

/** Everything the editor can set, spelled out: a field that does not apply is null, false or undefined. */
export type EventValues = Required<Pick<EventPatch, 'kind' | 'side' | 'minute' | 'added' | 'player' | 'otherPlayer'>> &
	Pick<EventPatch, 'manner' | 'ownGoal' | 'outcome' | 'decision' | 'secondYellow' | 'count'>

export function valuesOf(event: MatchEvent): EventValues {
	const { kind, side, minute, added, player, otherPlayer, manner, ownGoal, outcome, decision, secondYellow, count } = event
	return { kind, side, minute, added, player, otherPlayer, manner, ownGoal, outcome, decision, secondYellow, count }
}

/** Drops what does not apply to the kind of event it now is. */
export function applicable(values: EventValues): EventValues {
	const has = (field: EventField) => hasField(values.kind, field, values.outcome)
	return {
		kind: values.kind,
		side: has('side') ? values.side : null,
		minute: values.minute,
		added: values.minute === null ? null : values.added || null,
		player: has('player') ? values.player?.trim() || null : null,
		otherPlayer: has('otherPlayer') ? values.otherPlayer?.trim() || null : null,
		manner: has('manner') ? values.manner : undefined,
		ownGoal: has('ownGoal') && values.ownGoal ? true : undefined,
		outcome: has('outcome') ? values.outcome : undefined,
		decision: has('decision') ? values.decision : undefined,
		secondYellow: has('secondYellow') && values.secondYellow ? true : undefined,
		count: has('count') ? values.count : undefined,
	}
}

export function manualId() {
	return `manual-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

function withoutUndefined<T extends object>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined)) as T
}

/** An event of the user's own. */
export function manualEvent(values: EventValues, place: { offsetMs: number; phase: MatchPhase }, id = manualId()): MatchEvent {
	return withoutUndefined({ id, ...applicable(values), ...place, quote: '', manual: true })
}

export function addEvent(corrections: MatchCorrections, event: MatchEvent): MatchCorrections {
	return { ...corrections, added: [...corrections.added.filter((other) => other.id !== event.id), event] }
}

const isAdded = (corrections: MatchCorrections, id: string) => corrections.added.some((event) => event.id === id)

export function removeEvent(corrections: MatchCorrections, event: MatchEvent): MatchCorrections {
	if (isAdded(corrections, event.id)) return { ...corrections, added: corrections.added.filter((other) => other.id !== event.id) }
	if (corrections.removed.includes(event.id)) return corrections
	return { ...corrections, removed: [...corrections.removed, event.id] }
}

/** Undoes `removeEvent`: a corrected event comes back as it was corrected. */
export function restoreEvent(corrections: MatchCorrections, event: MatchEvent): MatchCorrections {
	if (corrections.removed.includes(event.id)) return { ...corrections, removed: corrections.removed.filter((id) => id !== event.id) }
	return event.id.startsWith('manual-') ? addEvent(corrections, event) : corrections
}

/** Changes an event as it is on screen (earlier corrections included) into what the editor says. */
export function changeEvent(corrections: MatchCorrections, event: MatchEvent, edited: EventValues, id = manualId()): MatchCorrections {
	const values = applicable(edited)
	const before = valuesOf(event)
	const fields = (Object.keys(values) as (keyof EventValues)[]).filter((field) => (values[field] ?? null) !== (before[field] ?? null))
	if (fields.length === 0) return corrections

	if (isAdded(corrections, event.id)) {
		const place = { offsetMs: event.offsetMs, phase: event.phase }
		return {
			...corrections,
			added: corrections.added.map((other) => (other.id === event.id ? { ...manualEvent(values, place, event.id), quote: other.quote } : other)),
		}
	}

	// Saved as JSON, a field set to undefined is a field left alone. So where something heard is
	// taken away ("not a header after all"), the event is replaced by one of the user's own.
	if (fields.some((field) => values[field] === undefined && field !== 'ownGoal' && field !== 'secondYellow')) {
		const own = { ...manualEvent(values, { offsetMs: event.offsetMs, phase: event.phase }, id), quote: event.quote }
		return addEvent(removeEvent(corrections, event), own)
	}

	const patch: EventPatch = Object.fromEntries(
		fields.map((field) => [field, values[field] ?? (field === 'ownGoal' || field === 'secondYellow' ? false : null)]),
	)
	return { ...corrections, changed: { ...corrections.changed, [event.id]: { ...corrections.changed[event.id], ...patch } } }
}

/** "Yes, that is what happened": a correction that changes nothing. */
export function confirmEvent(corrections: MatchCorrections, event: MatchEvent): MatchCorrections {
	return { ...corrections, changed: { ...corrections.changed, [event.id]: { ...corrections.changed[event.id], kind: event.kind } } }
}

export function addClock(corrections: MatchCorrections, anchor: ClockAnchor): MatchCorrections {
	return {
		...corrections,
		clock: [...corrections.clock.filter((other) => other.offsetMs !== anchor.offsetMs), anchor].sort((a, b) => a.offsetMs - b.offsetMs),
	}
}

export function removeClock(corrections: MatchCorrections, anchor: ClockAnchor): MatchCorrections {
	return { ...corrections, clock: corrections.clock.filter((other) => other.offsetMs !== anchor.offsetMs || other.phase !== anchor.phase) }
}

/** What the match clock says at each event that starts or ends a part of the match. */
export const COURSE_STARTS: Partial<Record<MatchEventKind, Omit<ClockAnchor, 'offsetMs'>>> = {
	kickoff: { phase: 'first', minute: 0 },
	halftime: { phase: 'halftime', minute: 45 },
	secondHalf: { phase: 'second', minute: 45 },
	extraTime: { phase: 'extraFirst', minute: 90 },
	shootout: { phase: 'shootout', minute: 120 },
	fulltime: { phase: 'finished', minute: 90 },
}

/** Marks a moment of the match where it is now: the event, and the clock set by it. */
export function markCourse(corrections: MatchCorrections, event: MatchEvent): MatchCorrections {
	const start = COURSE_STARTS[event.kind]
	const added = addEvent(corrections, event)
	if (!start) return added
	// A half that begins now is in its first minute (1', 46'), and nothing of it has been played yet.
	const beginning = event.minute === null || event.minute === start.minute + 1
	return addClock(added, { offsetMs: event.offsetMs, phase: start.phase, minute: beginning ? start.minute : event.minute! })
}

/** The clock that came with an event of the user's, to go when it goes. */
export function clockOf(corrections: MatchCorrections, event: MatchEvent): ClockAnchor | undefined {
	const start = event.manual ? COURSE_STARTS[event.kind] : undefined
	return start && corrections.clock.find((anchor) => anchor.offsetMs === event.offsetMs && anchor.phase === start.phase)
}

const PHASE_ORDER: MatchPhase[] = ['before', 'first', 'halftime', 'second', 'extraFirst', 'extraSecond', 'shootout', 'finished']

/** Which part of the match a minute belongs to. */
export function phaseOfMinute(minute: number): MatchPhase {
	if (minute <= 45) return 'first'
	if (minute <= 90) return 'second'
	return minute <= 105 ? 'extraFirst' : 'extraSecond'
}

/**
 * Where in the recording the match was at this minute, so an event added later falls into its
 * place among the others. Without a clock, after the last event known to be earlier.
 */
export function offsetOfMinute(analysis: MatchAnalysis, minute: number, added: number | null, endMs: number): number {
	const rank = (phase: MatchPhase, at: number, extra: number | null) => PHASE_ORDER.indexOf(phase) * 1_000_000 + at * 1_000 + (extra ?? 0)
	const target = rank(phaseOfMinute(minute), minute, added)
	for (let offsetMs = 0; offsetMs <= endMs; offsetMs += 5_000) {
		const clock = analysis.minuteAt(offsetMs)
		if (clock && clock.phase !== 'before' && rank(clock.phase, clock.minute, clock.added) >= target) return offsetMs
	}
	const earlier = analysis.events.filter((event) => event.minute !== null && rank(event.phase, event.minute, event.added) <= target)
	return earlier.length > 0 ? earlier[earlier.length - 1].offsetMs + 1 : endMs
}

/** Names to suggest for each side: the squad as given, then whoever the summary has already named. */
export function knownNames(setup: MatchSetup, events: MatchEvent[]): Record<Side, string[]> {
	const names = (side: Side) => {
		const heard = events.flatMap((event) => {
			if (event.provisional || !event.side) return []
			// In an own goal the scorer plays for the other side; so does the goalkeeper who saved a shot.
			const scorerSide = event.ownGoal ? opposite(event.side) : event.side
			const secondSide = event.outcome === 'saved' ? opposite(event.side) : event.side
			return [scorerSide === side ? event.player : null, secondSide === side ? event.otherPlayer : null]
		})
		const seen = new Set<string>()
		return [...squadOf(setup[side]), ...heard].filter((name): name is string => {
			const key = name ? nameKey(name) : ''
			if (!key || seen.has(key)) return false
			seen.add(key)
			return true
		})
	}
	return { home: names('home'), away: names('away') }
}

export const opposite = (side: Side): Side => (side === 'home' ? 'away' : 'home')

const MAIN = new Set<MatchEventKind>([
	'kickoff',
	'halftime',
	'secondHalf',
	'extraTime',
	'shootout',
	'fulltime',
	'addedTime',
	'goal',
	'disallowedGoal',
	'penaltyAwarded',
	'penaltyMissed',
	'yellowCard',
	'redCard',
	'var',
	'chance',
	'injury',
	'substitution',
	'attendance',
])

/** Shown under "Principais": everything but shots, corners and offsides. */
export const isMain = (event: MatchEvent) => MAIN.has(event.kind)

/** Announced to screen readers as it is heard. */
export const isMajor = (event: MatchEvent) =>
	['goal', 'disallowedGoal', 'penaltyAwarded', 'penaltyMissed', 'redCard', 'kickoff', 'halftime', 'secondHalf', 'extraTime', 'shootout', 'fulltime'].includes(
		event.kind,
	)
