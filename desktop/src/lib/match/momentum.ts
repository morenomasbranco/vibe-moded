/**
 * Added: which team is on top, minute by minute, from three things the commentary tells: who has the
 * ball, how near the goal it is, and what comes of it. The first moves the curve a little, the last
 * a lot. The user's corrections count, as it goes by the events as they are in the end.
 */
import { BASE, LENGTH } from './clock'
import type { ParsedSentence } from './cues'
import { type Ledger, other } from './ledger'
import type { MatchEvent, MatchMinute, MatchPhase, MomentumPoint, Side } from './types'

/** What an event is worth; two or three of them in a minute fill the chart. */
function worth({ kind, outcome }: MatchEvent): number {
	switch (kind) {
		case 'goal':
			return 4
		case 'chance':
		case 'penaltyAwarded':
			return 3
		case 'disallowedGoal':
			return 2.5
		case 'shot':
			return outcome === 'saved' || outcome === 'post' ? 2.5 : 1.8
		case 'corner':
			return 1.4
		case 'penaltyMissed':
			return 1
		case 'offside':
			return 0.6
		default:
			return 0
	}
}

/** All the ball for one team, and no more than that. */
const BALL = 1
/** One attack after another through the whole minute, and how many of them it takes to come near that. */
const ATTACKS = 3.2
const MANY = 9
/** How a minute goes on in the ones around it: an attack grows, and then fades. */
const SPREAD: [minutes: number, share: number][] = [
	[-2, 0.08],
	[-1, 0.28],
	[0, 1],
	[1, 0.16],
]
/** This much makes three quarters of the full height. */
const FULL = 5.5
/** Nobody has the ball that long without another word. */
const HELD = 12_000

interface Mentioned {
	sentence: ParsedSentence
	mention: number
}

interface Heard {
	slot: string
	who: Mentioned
	/** The attack is the other team's. */
	against: boolean
	/** How much of an attack; null for just having the ball. */
	push: number | null
}

interface Slot {
	phase: MatchPhase
	/** Counted through: 45+2 is 47, in the first half. */
	count: number
}

const slotOf = (phase: MatchPhase, count: number) => `${phase}:${count}`

export class Momentum {
	private slots = new Map<string, Slot>()
	private heard: Heard[] = []
	private ball: { who: Mentioned; at: number } | null = null
	private last: (Slot & { at: number }) | null = null

	constructor(private ledger: Ledger) {}

	/** The recording is at this minute: so it was heard, and the quiet ones just before it too. */
	minute({ phase, minute, added }: MatchMinute, at: number) {
		if (BASE[phase] === undefined) return
		const { last } = this
		const count = minute + (added ?? 0)
		const known = last?.phase === phase
		if (known && count <= last.count) return
		const skipped = known ? count - last.count > (at - last.at) / 60_000 + 2.5 : count > BASE[phase] + 3
		for (let one = skipped ? count : known ? last.count + 1 : BASE[phase] + 1; one <= count; one += 1)
			this.slots.set(slotOf(phase, one), { phase, count: one })
		this.last = { phase, count, at }
	}

	hear(sentence: ParsedSentence, now: MatchMinute | null, at: number) {
		if (!now || BASE[now.phase] === undefined || sentence.recap || sentence.past) return
		const slot = slotOf(now.phase, now.minute + (now.added ?? 0))
		for (const mention of sentence.holds) this.heard.push({ slot, who: { sentence, mention }, against: false, push: null })
		for (const { weight, by, against } of sentence.pushes) {
			const mention = by ?? against
			const who = mention !== undefined ? { sentence, mention } : this.ball && at - this.ball.at <= HELD ? this.ball.who : null
			if (who) this.heard.push({ slot, who, against: by === undefined && against !== undefined, push: weight })
		}
		const holder = sentence.holds[sentence.holds.length - 1]
		if (holder !== undefined) this.ball = { who: { sentence, mention: holder }, at }
	}

	/** Whose are asked only now: by the end more is known about who plays for whom. */
	points(events: MatchEvent[]): MomentumPoint[] {
		if (this.slots.size === 0) return []
		const none = () => ({ home: 0, away: 0 })
		const [balls, attacks, outcomes] = [new Map<string, Record<Side, number>>(), new Map<string, Record<Side, number>>(), new Map<string, number>()]
		const known = new Map<string, Side | null>()
		const sideOf = ({ sentence, mention }: Mentioned): Side | null => {
			const { mark, key, side, people } = sentence.mentions[mention]
			if (mark === 'T') return side
			if (people.length > 0) return this.ledger.person(sentence, mention)?.side ?? null
			if (!known.has(key)) known.set(key, this.ledger.person(sentence, mention)?.side ?? null)
			return known.get(key)!
		}
		for (const { slot, who, against, push } of this.heard) {
			const named = sideOf(who)
			if (!named) continue
			const [totals, side] = [push === null ? balls : attacks, against ? other(named) : named]
			const total = totals.get(slot) ?? none()
			total[side] += push ?? 1
			totals.set(slot, total)
		}
		const slots = new Map(this.slots)
		for (const event of events) {
			const value = event.side && event.minute !== null && BASE[event.phase] !== undefined ? worth(event) : 0
			if (value === 0) continue
			const count = event.minute! + (event.added ?? 0)
			const slot = slotOf(event.phase, count)
			// "Golo aos 23 minutos" may be told in another one, or put there by the user: it is seen all the same.
			if (!slots.has(slot)) slots.set(slot, { phase: event.phase, count })
			outcomes.set(slot, (outcomes.get(slot) ?? 0) + (event.side === 'home' ? value : -value))
		}
		const measured = (slot: string) => {
			const ball = balls.get(slot) ?? none()
			const attack = attacks.get(slot) ?? none()
			return (
				(BALL * (ball.home - ball.away)) / (ball.home + ball.away + 1) +
				ATTACKS * Math.tanh((attack.home - attack.away) / MANY) +
				(outcomes.get(slot) ?? 0)
			)
		}
		const raw = new Map([...slots.keys()].map((slot) => [slot, measured(slot)]))
		const inOrder = [...slots.values()].sort((one, two) => BASE[one.phase]! - BASE[two.phase]! || one.count - two.count)
		return inOrder.map(({ phase, count }) => {
			let sum = 0
			for (const [minutes, share] of SPREAD) sum += share * (raw.get(slotOf(phase, count + minutes)) ?? 0)
			const whole = BASE[phase]! + LENGTH[phase]!
			return {
				phase,
				minute: Math.min(count, whole),
				added: count > whole ? count - whole : null,
				value: Math.round(Math.tanh(sum / FULL) * 1000) / 1000,
			}
		})
	}
}
