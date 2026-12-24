import { BASE, LENGTH } from '~/lib/match/clock'
import type { MatchEvent, MatchPhase, MomentumPoint, Side } from '~/lib/match/types'

/** The geometry of the momentum chart, in minutes and pixels: nothing here draws. */

type Timed = Pick<MomentumPoint, 'phase' | 'minute' | 'added'>

export interface Half {
	phase: MatchPhase
	/** Where it starts on the axis, in minutes played: added time takes its own room. */
	from: number
	length: number
}

const HALVES: MatchPhase[] = ['first', 'second', 'extraFirst', 'extraSecond']
const EXTRA = new Set<MatchPhase>(['extraFirst', 'extraSecond'])

/**
 * The whole match from the start, so that what is still to come is seen as well: the added time as soon
 * as it is given (`now` is the half being played), and extra time only when there is one.
 */
export function halvesOf(timed: Timed[], given: Pick<MatchEvent, 'phase' | 'count'>[] = [], now: MatchPhase | null = null): Half[] {
	const halves: Half[] = []
	const extra = timed.some(({ phase }) => EXTRA.has(phase))
	for (const phase of HALVES) {
		if (EXTRA.has(phase) && !extra) continue
		const last = halves[halves.length - 1]
		const played = timed.filter((one) => one.phase === phase).map(({ minute, added }) => minute + (added ?? 0) - BASE[phase]!)
		const promised = given.filter((one) => one.phase === phase && phase === now).map(({ count }) => LENGTH[phase]! + (count ?? 0))
		halves.push({ phase, from: last ? last.from + last.length : 0, length: Math.max(LENGTH[phase]!, ...played, ...promised) })
	}
	return halves
}

/** Minutes from the left end of the axis; null for what happened outside play. */
export function placeOf(halves: Half[], { phase, minute, added }: Timed): number | null {
	const half = halves.find((one) => one.phase === phase)
	return half ? half.from + minute + (added ?? 0) - BASE[phase]! : null
}

export interface Tick {
	label: string
	at: number
	/** With a line of its own; the end of each half has another. */
	line: boolean
}

/** 0', 15', 30', 45' and +3' where the half ended; just 45+1' when there is no room (in minutes) for the two. */
export function ticksOf(halves: Half[], room: number): Tick[] {
	const ticks: Tick[] = [{ label: "0'", at: 0, line: false }]
	for (const { phase, from, length } of halves) {
		const whole = LENGTH[phase]!
		const added = length - whole
		for (let minute = 15; minute < whole; minute += 15) ticks.push({ label: `${BASE[phase]! + minute}'`, at: from + minute, line: true })
		const end = BASE[phase]! + whole
		if (added === 0 || added >= room) ticks.push({ label: `${end}'`, at: from + whole, line: added > 0 })
		if (added > 0) ticks.push({ label: added >= room ? `+${added}'` : `${end}+${added}'`, at: from + length, line: false })
	}
	return ticks
}

export interface Spot {
	x: number
	y: number
}

/**
 * A smooth line through every point that never goes past one (Fritsch–Carlson): a curve that did
 * would show attacks nobody made, and cross to the other team's side.
 */
export function curveThrough(spots: Spot[]): string {
	if (spots.length === 0) return ''
	const n = spots.length
	const slopes = spots.slice(1).map((spot, at) => (spot.y - spots[at].y) / (spot.x - spots[at].x))
	const tangents = spots.map((_, at) => {
		if (at === 0) return slopes[0] ?? 0
		if (at === n - 1) return slopes[n - 2]
		const [before, after] = [slopes[at - 1], slopes[at]]
		return before * after <= 0 ? 0 : (2 * before * after) / (before + after)
	})
	const say = (value: number) => String(Math.round(value * 100) / 100)
	let path = `M${say(spots[0].x)} ${say(spots[0].y)}`
	for (let at = 1; at < n; at += 1) {
		const [a, b] = [spots[at - 1], spots[at]]
		const third = (b.x - a.x) / 3
		path += `C${say(a.x + third)} ${say(a.y + tangents[at - 1] * third)} ${say(b.x - third)} ${say(b.y - tangents[at] * third)} ${say(b.x)} ${say(b.y)}`
	}
	return path
}

/**
 * One stretch for each half, and for each time the recording left some minutes out: what was not
 * heard is flat, so each grows from nothing and goes back to it. The last one ends where the match is.
 */
export function stretchesOf(points: MomentumPoint[], halves: Half[]): { at: number; value: number }[][] {
	const stretches: { at: number; value: number }[][] = []
	let last: { phase: MatchPhase; at: number } | null = null
	for (const point of points) {
		const at = placeOf(halves, point)
		if (at === null) continue
		const same = last?.phase === point.phase
		if (!last || !same || at - last.at > 1) {
			if (last && same) stretches[stretches.length - 1].push({ at: last.at + 1, value: 0 })
			stretches.push([{ at: at - 1, value: 0 }])
		}
		stretches[stretches.length - 1].push({ at, value: point.value })
		last = { phase: point.phase, at }
	}
	return stretches
}

export interface GoalMark {
	event: MatchEvent
	/** Where it happened, and where there is room to say so. */
	at: number
	x: number
	width: number
}

const BALL = 14
const LETTER = 6.4
const ROOM = 8

/** Goals close to each other stand side by side, each with a line to its own minute. */
export function goalMarks(events: MatchEvent[], side: Side, halves: Half[], scale: (at: number) => number, right: number): GoalMark[] {
	const marks: GoalMark[] = []
	for (const event of events) {
		if (event.kind !== 'goal' || event.side !== side || event.minute === null || event.provisional) continue
		const place = placeOf(halves, { phase: event.phase, minute: event.minute, added: event.added })
		if (place === null) continue
		const at = scale(place)
		const label = String(event.minute).length + 1 + (event.added ? String(event.added).length + 1 : 0)
		const last = marks[marks.length - 1]
		marks.push({ event, at, x: Math.max(at - BALL / 2, last ? last.x + last.width + ROOM : 0), width: BALL + 3 + label * LETTER })
	}
	for (let index = marks.length - 1, end = right; index >= 0; index -= 1) {
		marks[index].x = Math.min(marks[index].x, end - marks[index].width)
		end = marks[index].x - ROOM
	}
	return marks
}
