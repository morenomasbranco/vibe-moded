/**
 * Added: reads the events as a story. It cuts the match into paragraphs (a goal, a red card, a spell
 * of play, half-time…) and gives each one what was known at that moment: the score, who had led, who
 * had already hit the post. A paragraph never looks ahead, so it does not change when more happens.
 */
import { plainName } from '../teams'
import type { MatchAnalysis, MatchEvent, MatchPhase, Score, Side } from '../types'

export const rivalOf = (side: Side): Side => (side === 'home' ? 'away' : 'home')

export interface GoalTold {
	event: MatchEvent
	side: Side
	score: Score
}

/** What has happened up to a point of the match. */
export interface State {
	score: Score
	goals: GoalTold[]
	/** Who was last in front, for "comeback" and "back in front". */
	lastLeader: Side | null
	/** The most each team was behind by. */
	worst: Record<Side, number>
	reds: Record<Side, number>
	/** Shots, chances, goals and missed penalties: who tried more. */
	attempts: Record<Side, number>
	halfAttempts: Record<Side, number>
	corners: Record<Side, number>
	posts: MatchEvent[]
	missedPenalties: MatchEvent[]
	disallowed: MatchEvent[]
	substitutions: MatchEvent[]
	/** Heard from the start: a quiet half can only be called quiet if all of it was heard. */
	fromKickoff: boolean
	extraTime: boolean
	shootout: Shootout | null
}

export interface Shootout {
	scored: Record<Side, number>
	taken: Record<Side, number>
	missed: MatchEvent[]
	saved: MatchEvent[]
}

export type VarAbout = 'goal' | 'disallowedGoal' | 'penalty' | 'penaltyAlone' | 'redCard' | 'other'

/** How long a VAR check and what came of it are the same story, in minutes. */
const SAME_STORY = 6
/** The events a review can have been about. */
const LOOKED_AT: Record<NonNullable<MatchEvent['about']>, string[]> = { goal: ['goal', 'disallowedGoal'], penalty: ['penaltyAwarded'], card: ['redCard'] }

interface UnitBase {
	id: string
	/** Before what the paragraph tells; for the end of a half, everything up to it. */
	state: State
	open: boolean
	/** The event of the paragraph before, when it is close enough to refer to. */
	previous: MatchEvent | null
	attendance: number | null
}

export type Unit = UnitBase &
	(
		| { type: 'opening'; kickoff: boolean; midway: boolean }
		| { type: 'goal'; event: MatchEvent; side: Side; after: Score; byVar: boolean }
		| { type: 'disallowedGoal'; event: MatchEvent; byVar: boolean }
		| { type: 'penaltyMissed'; event: MatchEvent; byVar: boolean }
		| { type: 'redCard'; event: MatchEvent; byVar: boolean }
		| { type: 'var'; event: MatchEvent; about: VarAbout; subject: MatchEvent | null }
		| { type: 'spell'; events: MatchEvent[]; startsHalf: boolean; varPenalty: MatchEvent | null }
		| { type: 'halftime' }
		| { type: 'extraTime' }
		| { type: 'shootout' }
		| { type: 'fulltime' }
		| { type: 'closing' }
	)

export type UnitOf<T extends Unit['type']> = Extract<Unit, { type: T }>

const SPELL_MINUTES = 12

/** Match minutes between two events, or minutes of the recording while the clock is unknown. */
export function elapsed(from: MatchEvent, to: MatchEvent) {
	if (from.minute !== null && to.minute !== null) return to.minute + (to.added ?? 0) - from.minute - (from.phase === to.phase ? (from.added ?? 0) : 0)
	return (to.offsetMs - from.offsetMs) / 60_000
}

/** The clock may jump when somebody says the minute; the recording does not. */
const apart = (from: MatchEvent, to: MatchEvent) => Math.min(Math.abs(elapsed(from, to)), Math.abs(to.offsetMs - from.offsetMs) / 60_000)

export const samePlayer = (a: string | null, b: string | null) => a !== null && b !== null && plainName(a) === plainName(b)

/** Nobody commands a doubtful corner to be told; a doubtful goal counts in the score, so it is. */
const told = (event: MatchEvent) => !event.provisional && !(event.uncertain && !event.manual && MINOR.has(event.kind))

const MINOR = new Set(['shot', 'chance', 'corner', 'offside', 'injury', 'substitution', 'yellowCard', 'penaltyAwarded', 'addedTime', 'attendance'])

/** How much a minor event is worth telling. */
export function weightOf(event: MatchEvent): number {
	const named = event.player ? 1.5 : 0
	switch (event.kind) {
		case 'penaltyAwarded':
			return event.side ? 10 : 0
		case 'var':
			return 8
		case 'shot':
			if (!event.side && !event.player) return 0
			return (event.outcome === 'post' ? 8 : event.outcome === 'saved' ? 5 : 3) + named + (event.manner ? 0.5 : 0)
		case 'chance':
			return event.side || event.player ? 5.5 + named : 0
		case 'injury':
			return event.player ? 4 : 0
		case 'yellowCard':
			return event.player ? 3 : event.side ? 1.5 : 0
		case 'substitution':
			return event.player && event.side ? 1 : 0
		case 'corner':
			return event.side ? 0.9 : 0
		case 'addedTime':
			return event.count ? 1 : 0
		default:
			return 0
	}
}

/** Enough in it for a paragraph: a shot, a siege of corners, a handful of bookings. */
function worthTelling(events: MatchEvent[]) {
	if (events.some((event) => weightOf(event) >= 5.5) || events.filter(({ kind, side }) => side && (kind === 'shot' || kind === 'chance')).length > 1)
		return true
	const count = (kind: MatchEvent['kind'], side?: Side) =>
		events.filter((event) => event.kind === kind && (event.player !== null) === (kind !== 'corner') && (!side || event.side === side)).length
	return count('yellowCard') > 2 || (['home', 'away'] as const).some((side) => count('corner', side) > 3 || count('substitution', side) > 2)
}

const emptyState = (): State => ({
	score: { home: 0, away: 0 },
	goals: [],
	lastLeader: null,
	worst: { home: 0, away: 0 },
	reds: { home: 0, away: 0 },
	attempts: { home: 0, away: 0 },
	halfAttempts: { home: 0, away: 0 },
	corners: { home: 0, away: 0 },
	posts: [],
	missedPenalties: [],
	disallowed: [],
	substitutions: [],
	fromKickoff: false,
	extraTime: false,
	shootout: null,
})

const copy = (state: State): State => ({
	...state,
	score: { ...state.score },
	goals: [...state.goals],
	worst: { ...state.worst },
	reds: { ...state.reds },
	attempts: { ...state.attempts },
	halfAttempts: { ...state.halfAttempts },
	corners: { ...state.corners },
	posts: [...state.posts],
	missedPenalties: [...state.missedPenalties],
	disallowed: [...state.disallowed],
	substitutions: [...state.substitutions],
	shootout: state.shootout && {
		scored: { ...state.shootout.scored },
		taken: { ...state.shootout.taken },
		missed: [...state.shootout.missed],
		saved: [...state.shootout.saved],
	},
})

export const leaderOf = (score: Score): Side | null => (score.home === score.away ? null : score.home > score.away ? 'home' : 'away')

/** The end of the match that was: a "full time" with extra time after it was only the ninety. */
function endOf(events: MatchEvent[]) {
	const last = events.map(({ kind }) => kind).lastIndexOf('fulltime')
	return last >= 0 && !events.slice(last + 1).some(({ kind }) => kind === 'extraTime' || kind === 'shootout') ? last : -1
}

export interface Story {
	units: Unit[]
	/** Everything told so far: for the title and the lead. */
	state: State
	finished: boolean
	started: boolean
}

/** Whose a player is, once an event has said it: the shot of somebody who scored earlier has a team. */
function whoseIsWho(events: MatchEvent[]) {
	const sides = new Map<string, Side>()
	return events.map((event) => {
		const player = event.player && plainName(event.player)
		if (!player || event.ownGoal) return event
		if (event.side) sides.set(player, event.side)
		const side = event.side ?? (event.kind === 'goal' ? undefined : sides.get(player))
		return side && !event.side ? { ...event, side } : event
	})
}

/** The score there was already when the recording began. */
function scoreBefore({ score }: MatchAnalysis, events: MatchEvent[]): Score {
	const first = events.find((event) => event.kind === 'goal' && event.side && event.phase !== 'shootout')
	const known = first ? first.score : score
	const before = { home: known?.home ?? 0, away: known?.away ?? 0 }
	if (first?.side && known) before[first.side]--
	return { home: Math.max(0, before.home), away: Math.max(0, before.away) }
}

export function tellStory(analysis: MatchAnalysis): Story {
	const all = analysis.events.filter(told)
	const end = endOf(all)
	const events = whoseIsWho(end >= 0 ? all.slice(0, end + 1) : all)
	const finished = end >= 0 || analysis.phase === 'finished'
	const state = emptyState()
	state.score = scoreBefore(analysis, all)
	const ahead = leaderOf(state.score)
	if (ahead) {
		state.lastLeader = ahead
		state.worst[rivalOf(ahead)] = Math.abs(state.score.home - state.score.away)
	}
	const units: Unit[] = []
	let spell: MatchEvent[] = []
	let spellStartsHalf = false
	let attendance: number | null = null
	/** Said once, however many times it was heard. */
	let attendanceHeard = false
	let previous: MatchEvent | null = null
	let halftimeTold = false
	let phase: MatchPhase | null = null
	/** The last penalty that was given only after the pictures were seen. */
	let varPenalty: MatchEvent | null = null
	/** The state when the spell began: what a paragraph knows. */
	let spellState = copy(state)

	const push = (unit: Partial<UnitBase> & Record<string, unknown>) => {
		// Something else came first in this half: no more "no regresso dos balneários".
		if (unit.type !== 'spell') spellStartsHalf = false
		units.push({ state: copy(state), open: false, previous, attendance: null, ...unit } as unknown as Unit)
	}
	const closeSpell = (next: MatchEvent | null) => {
		const kept = spell.filter((event) => !resolvedBy(event, next, spell))
		if (kept.length && worthTelling(kept)) {
			push({
				type: 'spell',
				id: `spell-${kept[0].id}`,
				events: kept,
				startsHalf: spellStartsHalf,
				varPenalty,
				open: next === null,
				state: spellState,
				attendance,
			})
			attendance = null
			previous = kept[kept.length - 1]
			spellStartsHalf = false
		}
		spell = []
	}
	const halftime = () => {
		if (halftimeTold) return
		halftimeTold = true
		push({ type: 'halftime', id: 'halftime', attendance })
		attendance = null
		state.halfAttempts = { home: 0, away: 0 }
		spellStartsHalf = true
		previous = null
	}

	const first = events.find(({ kind }) => kind !== 'attendance')
	if (first) {
		// A figure heard before anything else happens still fits in the opening.
		const beforePlay = events.slice(0, events.findIndex(({ kind }) => kind !== 'attendance' && kind !== 'kickoff') >>> 0)
		const early = beforePlay.find(({ kind }) => kind === 'attendance')
		state.fromKickoff = first.kind === 'kickoff'
		push({
			type: 'opening',
			id: 'opening',
			kickoff: state.fromKickoff,
			midway: first.phase === 'second' || (first.minute ?? 0) > 15,
			attendance: early ? (analysis.attendance ?? early.count ?? null) : null,
			open: beforePlay.length === events.length && !finished,
		})
		attendanceHeard = Boolean(early)
		for (const event of events) {
			if (event.kind === 'attendance' && event.count && !attendanceHeard) {
				// The last figure said is the one that counts, wherever the first was told.
				attendance = analysis.attendance ?? event.count
				attendanceHeard = true
			}
			// The second half has begun and nobody said half-time.
			if (event.kind !== 'halftime' && phase === 'first' && event.phase === 'second') {
				closeSpell(event)
				halftime()
			}
			if (event.phase !== 'halftime') phase = event.phase
			tellEvent(event)
		}
		closeSpell(finished ? events[events.length - 1] : null)
		if (state.shootout) push({ type: 'shootout', id: 'shootout', open: !finished })
		if (finished) {
			previous = null
			push({ type: 'fulltime', id: 'fulltime', attendance })
			push({ type: 'closing', id: 'closing' })
		}
	}
	return { units, state, finished, started: events.some(({ kind }) => kind !== 'attendance') || analysis.phase !== 'before' }

	function tellEvent(event: MatchEvent) {
		if (event.phase === 'shootout' || event.kind === 'shootout') {
			closeSpell(event)
			shootout(event)
			return
		}
		switch (event.kind) {
			case 'kickoff':
			case 'attendance':
			case 'fulltime':
				return
			case 'halftime':
				closeSpell(event)
				halftime()
				return
			case 'secondHalf':
				closeSpell(event)
				// Recorded from the second half on: there was no half-time to tell.
				if (units.length > 1 || state.fromKickoff) halftime()
				spellStartsHalf = true
				return
			case 'extraTime':
				closeSpell(event)
				if (!state.extraTime) {
					state.extraTime = true
					push({ type: 'extraTime', id: 'extra-time' })
				}
				previous = null
				return
			case 'goal':
				if (event.side) goal(event, event.side)
				return
			case 'disallowedGoal': {
				const byVar = event.decision === 'overturned' || overturnedNear(event)
				closeSpell(event)
				push({ type: 'disallowedGoal', id: event.id, event, byVar })
				state.disallowed.push(event)
				previous = event
				return
			}
			case 'penaltyMissed':
				closeSpell(event)
				push({ type: 'penaltyMissed', id: event.id, event, byVar: fromPictures(event) })
				state.missedPenalties.push(event)
				if (event.side) countAttempt(event.side)
				previous = event
				return
			case 'redCard':
				closeSpell(event)
				if (event.side) state.reds[event.side]++
				push({ type: 'redCard', id: event.id, event, byVar: overturnedNear(event, -1) })
				previous = event
				return
			case 'var':
				if (event.decision === 'confirmed' || event.decision === 'overturned') varDecision(event)
				else minor(event)
				return
			case 'penaltyAwarded':
				if (event.decision === 'overturned') {
					closeSpell(event)
					push({ type: 'var', id: event.id, event, about: overturnedNear(event) ? 'penalty' : 'penaltyAlone', subject: event })
					previous = event
					return
				}
				if (overturnedNear(event, -1)) varPenalty = event
				minor(event)
				return
			default:
				minor(event)
		}
	}

	/** The VAR changed a decision close to this event: before it (-1), or on either side of it. */
	function overturnedNear(event: MatchEvent, direction: -1 | 0 = 0) {
		const at = events.indexOf(event)
		return events.some(
			(other, index) => other.kind === 'var' && other.decision === 'overturned' && (index < at || direction === 0) && apart(other, event) <= SAME_STORY,
		)
	}

	/** From a penalty that only the pictures gave. */
	function fromPictures(event: MatchEvent) {
		return varPenalty !== null && varPenalty.side === event.side && apart(varPenalty, event) <= SAME_STORY
	}

	function varDecision(event: MatchEvent) {
		const at = events.indexOf(event)
		// What came of it tells the whole story: the goal that did not count, the penalty, the card.
		const came = (other: MatchEvent, index: number) =>
			other.kind === 'disallowedGoal' ||
			(other.kind === 'penaltyAwarded' && (index > at || other.decision === 'overturned')) ||
			(other.kind === 'redCard' && index > at)
		if (event.decision === 'overturned' && events.some((other, index) => came(other, index) && apart(other, event) <= SAME_STORY)) return
		const looked = event.about ? LOOKED_AT[event.about] : ['goal', 'disallowedGoal', 'penaltyAwarded', 'redCard']
		const subject =
			events
				.slice(0, at)
				.reverse()
				.find((earlier) => looked.includes(earlier.kind) && apart(earlier, event) <= SAME_STORY) ?? null
		const about =
			({ goal: 'goal', disallowedGoal: 'disallowedGoal', penaltyAwarded: 'penalty', redCard: 'redCard' } as Record<string, VarAbout>)[
				subject?.kind ?? ''
			] ?? 'other'
		closeSpell(event)
		if (event.decision === 'overturned' && subject?.kind === 'redCard' && subject.side && state.reds[subject.side] > 0) state.reds[subject.side]--
		push({ type: 'var', id: event.id, event, about, subject, open: events[at + 1] === undefined && !finished })
		previous = event
	}

	function countAttempt(side: Side) {
		state.attempts[side]++
		state.halfAttempts[side]++
	}

	function goal(event: MatchEvent, side: Side) {
		closeSpell(event)
		const before = { ...state.score }
		const after = event.score ? { ...event.score } : { ...before, [side]: before[side] + 1 }
		push({ type: 'goal', id: event.id, event, side, after, byVar: event.manner === 'penalty' && fromPictures(event) })
		state.score = after
		state.goals.push({ event, side, score: after })
		const leader = leaderOf(after)
		if (leader) {
			state.lastLeader = leader
			state.worst[rivalOf(leader)] = Math.max(state.worst[rivalOf(leader)], Math.abs(after.home - after.away))
		}
		if (!event.ownGoal) countAttempt(side)
		previous = event
	}

	function minor(event: MatchEvent) {
		if (spell.length && spell[0].phase !== event.phase && spell[0].phase !== 'halftime') closeSpell(event)
		if (spell.length && elapsed(spell[0], event) > SPELL_MINUTES) {
			if (worthTelling(spell)) closeSpell(event)
			// Not enough for a paragraph yet: what is recent waits for company.
			else spell = spell.filter((earlier) => elapsed(earlier, event) <= SPELL_MINUTES)
		}
		if (!spell.length) spellState = copy(state)
		spell.push(event)
		if ((event.kind === 'shot' || event.kind === 'chance') && event.side) countAttempt(event.side)
		if (event.kind === 'shot' && event.outcome === 'post') state.posts.push(event)
		if (event.kind === 'corner' && event.side) state.corners[event.side]++
		if (event.kind === 'substitution') state.substitutions.push(event)
	}

	function shootout(event: MatchEvent) {
		const kicks = (state.shootout ??= { scored: { home: 0, away: 0 }, taken: { home: 0, away: 0 }, missed: [], saved: [] })
		if (!event.side) return
		if (event.kind === 'goal') {
			kicks.scored[event.side]++
			kicks.taken[event.side]++
		} else if (event.kind === 'penaltyMissed') {
			kicks.taken[event.side]++
			kicks.missed.push(event)
			if (event.outcome === 'saved') kicks.saved.push(event)
		}
	}
}

/** A penalty given is told by the goal or the miss that comes of it; a VAR check, by its decision. */
function resolvedBy(event: MatchEvent, next: MatchEvent | null, spell: MatchEvent[]) {
	if (event.kind === 'var') {
		if (event.decision === 'overturned') return true
		return next !== null && apart(event, next) <= SAME_STORY && ['var', 'disallowedGoal', 'goal', 'penaltyMissed', 'redCard'].includes(next.kind)
	}
	if (event.kind !== 'penaltyAwarded') return false
	// Said twice: the last one stands.
	if (spell.some((later) => later !== event && later.kind === 'penaltyAwarded' && spell.indexOf(later) > spell.indexOf(event) && elapsed(event, later) <= 6))
		return true
	if (next === null || elapsed(event, next) > 8) return false
	return next.kind === 'penaltyMissed' || next.kind === 'var' || (next.kind === 'goal' && (next.manner === 'penalty' || next.side === event.side))
}
