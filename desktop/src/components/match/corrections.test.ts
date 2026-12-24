import { describe, expect, it } from 'vitest'
import type { MatchAnalysis, MatchCorrections, MatchEvent, MatchSetup } from '~/lib/match/types'
import {
	addClock,
	addEvent,
	changeEvent,
	clockOf,
	knownNames,
	lacksTeam,
	manualEvent,
	markCourse,
	offsetOfMinute,
	removeClock,
	removeEvent,
	restoreEvent,
	valuesOf,
} from './corrections'

const none: MatchCorrections = { removed: [], changed: {}, added: [], clock: [] }
const shot: MatchEvent = {
	id: 'shot-12',
	kind: 'shot',
	side: 'home',
	phase: 'first',
	minute: 23,
	added: null,
	offsetMs: 60_000,
	player: 'Pavlidis',
	otherPlayer: null,
	manner: 'header',
	outcome: 'wide',
	quote: 'cabeceia Pavlidis ao lado',
}
const own = manualEvent({ ...valuesOf(shot), kind: 'goal', manner: undefined }, { offsetMs: 70_000, phase: 'first' }, 'manual-1')

describe('corrections', () => {
	it('removes a detected event and brings it back', () => {
		const removed = removeEvent(none, shot)
		expect(removed.removed).toEqual(['shot-12'])
		expect(removeEvent(removed, shot)).toBe(removed)
		expect(restoreEvent(removed, shot)).toEqual(none)
	})

	it('removes an event of the user and brings it back', () => {
		const added = addEvent(none, own)
		expect(removeEvent(added, own)).toEqual(none)
		expect(restoreEvent(none, own)).toEqual(added)
	})

	it('keeps only what differs, on top of what was corrected before', () => {
		const first = changeEvent(none, shot, { ...valuesOf(shot), player: 'Aursnes' })
		expect(first.changed).toEqual({ 'shot-12': { player: 'Aursnes' } })
		const corrected = { ...shot, player: 'Aursnes', manual: true }
		const second = changeEvent(first, corrected, { ...valuesOf(corrected), minute: 24, player: null })
		expect(second.changed).toEqual({ 'shot-12': { player: null, minute: 24 } })
		expect(changeEvent(none, shot, valuesOf(shot))).toBe(none)
	})

	it('replaces the event when something heard is taken away, so the correction survives JSON', () => {
		const next = changeEvent(none, shot, { ...valuesOf(shot), kind: 'goal' }, 'manual-2')
		expect(next.removed).toEqual(['shot-12'])
		expect(next.changed).toEqual({})
		expect(next.added).toEqual([
			{
				id: 'manual-2',
				kind: 'goal',
				side: 'home',
				phase: 'first',
				minute: 23,
				added: null,
				offsetMs: 60_000,
				player: 'Pavlidis',
				otherPlayer: null,
				manner: 'header',
				quote: 'cabeceia Pavlidis ao lado',
				manual: true,
			},
		])
		expect(JSON.parse(JSON.stringify(next))).toEqual(next)
	})

	it('drops the fields a kind does not have', () => {
		const corner = manualEvent({ ...valuesOf(shot), kind: 'corner' }, { offsetMs: 1, phase: 'first' }, 'manual-3')
		expect(corner).toEqual({
			id: 'manual-3',
			kind: 'corner',
			side: 'home',
			phase: 'first',
			minute: 23,
			added: null,
			offsetMs: 1,
			player: null,
			otherPlayer: null,
			quote: '',
			manual: true,
		})
	})

	it('changes an event of the user in place', () => {
		const next = changeEvent(addEvent(none, own), own, { ...valuesOf(own), player: 'Bah', ownGoal: true })
		expect(next.added).toHaveLength(1)
		expect(next.added[0]).toMatchObject({ id: 'manual-1', player: 'Bah', ownGoal: true, offsetMs: 70_000 })
		expect(next.changed).toEqual({})
	})

	it('keeps the clock in the order of the recording', () => {
		const late = { offsetMs: 90, phase: 'second', minute: 46 } as const
		const early = { offsetMs: 10, phase: 'first', minute: 1 } as const
		const clock = addClock(addClock(none, late), early)
		expect(clock.clock).toEqual([early, late])
		expect(removeClock(clock, late).clock).toEqual([early])
	})
})

describe('marking the course of the match', () => {
	const whistle = manualEvent({ ...valuesOf(shot), kind: 'halftime', minute: 45, added: 2 }, { offsetMs: 90_000, phase: 'halftime' }, 'manual-9')

	it('sets the clock with the event, and knows it again', () => {
		const marked = markCourse(none, whistle)
		expect(marked.added).toEqual([whistle])
		expect(marked.clock).toEqual([{ offsetMs: 90_000, phase: 'halftime', minute: 45 }])
		expect(clockOf(marked, whistle)).toEqual(marked.clock[0])
		expect(clockOf(marked, { ...whistle, manual: undefined })).toBeUndefined()
	})

	it('starts a half from its first second', () => {
		const second = manualEvent({ ...valuesOf(shot), kind: 'secondHalf', minute: 46 }, { offsetMs: 95_000, phase: 'second' }, 'manual-10')
		expect(markCourse(none, second).clock).toEqual([{ offsetMs: 95_000, phase: 'second', minute: 45 }])
	})

	it('is not what a goal does', () => {
		expect(markCourse(none, own).clock).toEqual([])
	})

	it('asks for the team only where it matters', () => {
		expect(lacksTeam({ ...shot, side: null })).toBe(true)
		expect(lacksTeam(shot)).toBe(false)
		expect(lacksTeam({ ...whistle, side: null })).toBe(false)
		expect(lacksTeam({ ...shot, kind: 'var', side: null })).toBe(false)
	})
})

describe('placing an event added later', () => {
	const analysis: MatchAnalysis = {
		phase: 'second',
		score: { home: 0, away: 0 },
		events: [shot],
		stats: {} as MatchAnalysis['stats'],
		attendance: null,
		momentum: [],
		// Kick-off at 0, half-time from 47 to 62 minutes of the recording.
		minuteAt: (offsetMs) => {
			const minutes = offsetMs / 60_000
			if (minutes < 45) return { minute: Math.floor(minutes) + 1, added: null, phase: 'first' }
			if (minutes < 47) return { minute: 45, added: Math.floor(minutes) - 44, phase: 'first' }
			if (minutes < 62) return { minute: 45, added: null, phase: 'halftime' }
			return { minute: Math.floor(minutes) - 62 + 46, added: null, phase: 'second' }
		},
	}

	it('finds the minute in the recording', () => {
		expect(offsetOfMinute(analysis, 23, null, 120 * 60_000)).toBe(22 * 60_000)
		expect(offsetOfMinute(analysis, 45, 2, 120 * 60_000)).toBe(46 * 60_000)
		expect(offsetOfMinute(analysis, 60, null, 120 * 60_000)).toBe(76 * 60_000)
	})

	it('goes by the other events without a clock', () => {
		const lost = { ...analysis, minuteAt: () => null }
		expect(offsetOfMinute(lost, 30, null, 500_000)).toBe(60_001)
		expect(offsetOfMinute(lost, 3, null, 500_000)).toBe(500_000)
	})
})

describe('names to suggest', () => {
	it('starts with the squad and adds who was named, each once and on their own side', () => {
		const setup: MatchSetup = { home: { name: 'A', players: ['Pavlidis', 'Bah'] }, away: { name: 'B', players: [] }, competition: '', stadium: '' }
		const events: MatchEvent[] = [
			shot,
			{ ...shot, id: '2', player: 'Aursnes', outcome: 'saved', otherPlayer: 'Rui Silva' },
			{ ...shot, id: '3', kind: 'goal', player: 'Diomande', ownGoal: true },
			{ ...shot, id: '4', player: 'PAVLIDIS' },
		]
		expect(knownNames(setup, events)).toEqual({ home: ['Pavlidis', 'Bah', 'Aursnes'], away: ['Rui Silva', 'Diomande'] })
	})
})
