import { describe, expect, it } from 'vitest'
import type { MatchEvent, MatchPhase, MomentumPoint } from '~/lib/match/types'
import { curveThrough, goalMarks, halvesOf, placeOf, stretchesOf, ticksOf } from './momentum-shape'

const point = (phase: MatchPhase, minute: number, value = 0, added: number | null = null): MomentumPoint => ({ phase, minute, added, value })
const goal = (minute: number, side: 'home' | 'away' = 'home', more: Partial<MatchEvent> = {}): MatchEvent => ({
	id: `goal-${minute}`,
	kind: 'goal',
	side,
	phase: minute > 45 ? 'second' : 'first',
	minute,
	added: null,
	offsetMs: 0,
	player: null,
	otherPlayer: null,
	quote: '',
	...more,
})

describe('the axis', () => {
	it('is the whole match from the first minute', () => {
		const halves = halvesOf([point('first', 1)])
		expect(halves).toEqual([
			{ phase: 'first', from: 0, length: 45 },
			{ phase: 'second', from: 45, length: 45 },
		])
		expect(ticksOf(halves, 3).map(({ label }) => label)).toEqual(["0'", "15'", "30'", "45'", "60'", "75'", "90'"])
	})

	it('gives added time its own room', () => {
		const halves = halvesOf([point('first', 45, 0, 3), point('second', 90, 0, 6)])
		expect(placeOf(halves, point('first', 45, 0, 3))).toBe(48)
		expect(placeOf(halves, point('second', 46))).toBe(49)
		expect(halves[1]).toEqual({ phase: 'second', from: 48, length: 51 })
	})

	it('says how much was added to each half', () => {
		const halves = halvesOf([point('first', 45, 0, 1), point('second', 90, 0, 7)])
		expect(ticksOf(halves, 3).slice(3)).toEqual([
			{ label: "45+1'", at: 46, line: false },
			{ label: "60'", at: 61, line: true },
			{ label: "75'", at: 76, line: true },
			{ label: "90'", at: 91, line: true },
			{ label: "+7'", at: 98, line: false },
		])
	})

	it('makes room for the added time as soon as it is given, for as long as that half goes on', () => {
		const given = [{ phase: 'second' as const, count: 6 }]
		expect(halvesOf([point('second', 90)], given, 'second')[1].length).toBe(51)
		expect(halvesOf([point('second', 90, 0, 8)], given, 'second')[1].length).toBe(53)
		expect(halvesOf([point('second', 90, 0, 4)], given, 'finished')[1].length).toBe(49)
	})

	it('has extra time only when there is one', () => {
		const ticks = ticksOf(halvesOf([point('second', 90), point('extraFirst', 91)]), 3)
		expect(ticks.map(({ label }) => label).slice(-4)).toEqual(["75'", "90'", "105'", "120'"])
	})

	it('has no place for what happens outside play', () => {
		expect(placeOf(halvesOf([]), point('halftime', 45))).toBeNull()
	})
})

describe('the curve', () => {
	it('starts each half from nothing, and is flat where minutes are missing', () => {
		const points = [point('first', 1, 0.2), point('first', 2, 0.4), point('first', 30, -0.1), point('second', 46, 0.3)]
		const stretches = stretchesOf(points, halvesOf(points))
		expect(stretches.map((one) => one.map(({ at }) => at))).toEqual([
			[0, 1, 2, 3],
			[29, 30],
			[45, 46],
		])
		expect(stretches.map((one) => one[0].value)).toEqual([0, 0, 0])
		expect(stretches[0][3].value).toBe(0)
	})

	it('never goes past the points it goes through', () => {
		const heights = [0, 40, 42, 2, 2, 60, 10]
		const path = curveThrough(heights.map((y, x) => ({ x: x * 10, y })))
		const pieces = [...path.matchAll(/C([-\d. ]+)/g)].map((match) => match[1].split(' ').map(Number))
		expect(pieces).toHaveLength(6)
		for (const [index, [, y1, , y2, , y]] of pieces.entries()) {
			const [low, high] = [Math.min(heights[index], heights[index + 1]), Math.max(heights[index], heights[index + 1])]
			for (const one of [y1, y2, y]) expect(one).toBeGreaterThanOrEqual(low - 0.01)
			for (const one of [y1, y2, y]) expect(one).toBeLessThanOrEqual(high + 0.01)
		}
		expect(path).not.toContain('NaN')
	})

	it('can be a single point, or nothing', () => {
		expect(curveThrough([])).toBe('')
		expect(curveThrough([{ x: 3, y: 4 }])).toBe('M3 4')
	})
})

describe('the goals', () => {
	const halves = halvesOf([])
	const scale = (at: number) => at * 5

	it('are those of the team, with their minute', () => {
		const events = [goal(10), goal(20, 'away'), goal(30, 'home', { minute: null }), goal(35, 'home', { provisional: true })]
		expect(goalMarks(events, 'home', halves, scale, 450).map(({ event }) => event.minute)).toEqual([10])
	})

	it('do not cover each other, nor leave the chart', () => {
		const marks = goalMarks([goal(86), goal(87), goal(90)], 'home', halves, scale, 450)
		for (const [index, mark] of marks.entries()) {
			expect(mark.x + mark.width).toBeLessThanOrEqual(marks[index + 1]?.x ?? 450)
			expect(mark.at).toBe(scale(mark.event.minute!))
		}
	})
})
