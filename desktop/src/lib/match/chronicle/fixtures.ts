/** Added, for the tests and the samples in `plans/jogo`: matches made by hand and matches drawn at random. */
import type { Manner, MatchAnalysis, MatchEvent, MatchEventKind, MatchPhase, MatchSetup, Score, ShotOutcome, Side } from '../types'

type Extra = Partial<Omit<MatchEvent, 'kind'>>

const PHASE_START: Partial<Record<MatchPhase, number>> = { first: 0, halftime: 47, second: 62, extraFirst: 115, extraSecond: 133, shootout: 152, finished: 170 }

/** `on(23, 'goal', 'home', 'Pote')`, `on('45+2', …)`, `on(null, …)`. */
export class MatchBuilder {
	events: MatchEvent[] = []
	private phase: MatchPhase = 'before'
	private score: Score = { home: 0, away: 0 }
	private offset = 0

	kickoff() {
		this.phase = 'first'
		return this.on(0, 'kickoff')
	}

	halftime() {
		this.phase = 'halftime'
		return this.on(45, 'halftime')
	}

	secondHalf() {
		this.phase = 'second'
		return this.on(45, 'secondHalf')
	}

	extraTime() {
		this.phase = 'extraFirst'
		return this.on(90, 'extraTime')
	}

	shootout() {
		this.phase = 'shootout'
		return this.on(120, 'shootout')
	}

	fulltime() {
		this.phase = 'finished'
		return this.on(null, 'fulltime')
	}

	in(phase: MatchPhase) {
		this.phase = phase
		return this
	}

	on(at: number | string | null, kind: MatchEventKind, side: Side | null = null, player: string | null = null, extra: Extra = {}) {
		const [minute, added] = at === null ? [null, null] : typeof at === 'number' ? [at, null] : at.split('+').map(Number)
		if (minute !== null) {
			const half = this.phase === 'second' ? 45 : this.phase === 'extraFirst' ? 90 : this.phase === 'extraSecond' ? 105 : 0
			this.offset = Math.max(this.offset + 1000, ((PHASE_START[this.phase] ?? 0) + minute - half + (added ?? 0)) * 60_000)
		} else this.offset += 60_000
		if (kind === 'goal' && side && this.phase !== 'shootout' && !extra.provisional) this.score = { ...this.score, [side]: this.score[side] + 1 }
		this.events.push({
			id: `${kind}-${this.events.length}`,
			kind,
			side,
			phase: this.phase,
			minute,
			added: added ?? null,
			offsetMs: this.offset,
			player,
			otherPlayer: null,
			quote: '',
			...(kind === 'goal' && this.phase !== 'shootout' ? { score: this.score } : {}),
			...extra,
		})
		return this
	}

	goal(at: number | string | null, side: Side | null, player: string | null = null, extra: Extra = {}) {
		return this.on(at, 'goal', side, player, extra)
	}

	shot(at: number | string | null, side: Side | null, player: string | null, outcome?: ShotOutcome, extra: Extra = {}) {
		return this.on(at, 'shot', side, player, { outcome, ...extra })
	}

	analysis() {
		return analysisOf(this.events)
	}
}

const LIVE_PHASE: Partial<Record<MatchEventKind, MatchPhase>> = { fulltime: 'finished', halftime: 'halftime' }

export function analysisOf(events: MatchEvent[]): MatchAnalysis {
	const last = events[events.length - 1]
	const goals = events.filter(({ kind, side, phase, provisional }) => kind === 'goal' && side && phase !== 'shootout' && !provisional)
	const stats = { shots: 0, shotsOnTarget: 0, chances: 0, corners: 0, offsides: 0, yellowCards: 0, redCards: 0, substitutions: 0 }
	return {
		phase: last ? (LIVE_PHASE[last.kind] ?? last.phase) : 'before',
		score: { home: goals.filter(({ side }) => side === 'home').length, away: goals.filter(({ side }) => side === 'away').length },
		events,
		stats: { home: { ...stats }, away: { ...stats } },
		attendance: events.filter(({ kind }) => kind === 'attendance').pop()?.count ?? null,
		momentum: [],
		minuteAt: () => null,
	}
}

export function setupOf(home: string, away: string, competition = '', stadium = ''): MatchSetup {
	return { home: { name: home, players: [] }, away: { name: away, players: [] }, competition, stadium }
}

/** A repeatable source of numbers between 0 and 1. */
export function dice(seed: number) {
	let state = seed >>> 0
	return () => {
		state = (state + 0x6d2b79f5) >>> 0
		let value = Math.imul(state ^ (state >>> 15), 1 | state)
		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
		return ((value ^ (value >>> 14)) >>> 0) / 4294967296
	}
}

/** Masculine, feminine, plural, without an article, unknown and missing teams. */
const TEAMS = [
	'Benfica', 'Sporting CP', 'FC Porto', 'SC Braga', 'Vitória SC', 'Académica', 'União de Leiria', 'Juventus', 'Roma', 'Portugal', 'Espanha', 'Estados Unidos',
	'Países Baixos', 'Angola', 'Ilhas Faroé', 'Águias do Moradal', '', 'Real Sociedad', 'Benfica B', 'Sporting Feminino', 'Portugal (F)', 'Real Madrid', 'Estoril Praia', 'Marrocos',
] // prettier-ignore
const COMPETITIONS = [
	'',
	'Liga Portugal',
	'Liga Portugal, 14.ª jornada',
	'Taça de Portugal',
	'Liga dos Campeões',
	'Final da Taça de Portugal',
	'Mundial 2026',
	'amigável',
	'Torneio do Guadiana',
	'xpto',
]
const GROUNDS = ['', 'Estádio da Luz', 'Alvalade', 'estádio municipal de Braga', 'Old Trafford', 'Allianz Arena', 'Jamor', 'Campo da Mata']
const HOME = ['Pavlidis', 'Di María', 'Kökçü', 'António Silva', 'Aktürkoğlu', 'Otamendi']
const AWAY = ['Samu', 'Pepê', 'Rodrigo Mora', 'Gül', 'De Jong', 'Varela']
const MANNERS: Manner[] = ['penalty', 'header', 'freeKick', 'longRange', 'volley', 'overhead', 'counter', 'corner', 'solo', 'tapIn', 'chip']
const OUTCOMES: ShotOutcome[] = ['saved', 'post', 'wide', 'over', 'blocked']
const MINOR: MatchEventKind[] = [
	'shot',
	'shot',
	'shot',
	'shot',
	'chance',
	'chance',
	'corner',
	'corner',
	'corner',
	'yellowCard',
	'offside',
	'injury',
	'substitution',
	'substitution',
	'attendance',
	'penaltyAwarded',
	'var',
	'addedTime',
]
const MAJOR: MatchEventKind[] = ['goal', 'goal', 'goal', 'goal', 'goal', 'disallowedGoal', 'redCard', 'penaltyMissed', 'var']

/** Any match at all, with holes where a real commentary would have them. */
export function randomMatch(seed: number, options: { events?: number } = {}): { setup: MatchSetup; analysis: MatchAnalysis } {
	const roll = dice(seed)
	const one = <T>(items: readonly T[]) => items[Math.floor(roll() * items.length)]
	const maybe = <T>(value: T, chance: number) => (roll() < chance ? value : null)
	const home = one(TEAMS)
	const setup = setupOf(home, one(TEAMS.filter((team) => team !== home || !team)), one(COMPETITIONS), one(GROUNDS))
	const match = new MatchBuilder()
	const clock = roll() < 0.88
	const named = roll() < 0.85 ? 0.92 : 0.3
	const extra = roll() < 0.1
	const stop = roll() < 0.12
	const halves: [MatchPhase, number, number][] = [['first', 0, 45], ['second', 45, 90]] // prettier-ignore
	if (extra) halves.push(['extraFirst', 90, 105], ['extraSecond', 105, 120])
	if (roll() < 0.9) match.kickoff()
	else halves.splice(0, roll() < 0.4 ? 1 : 0)
	const share = Math.max(2, Math.round((options.events ?? 6 + roll() * 50) / halves.length))
	for (const [phase, from, to] of halves) {
		if (phase === 'second' && roll() < 0.9) match.secondHalf()
		if (phase === 'extraFirst' && roll() < 0.9) match.extraTime()
		match.in(phase)
		const minutes = Array.from({ length: share }, () => from + 1 + Math.floor(roll() * (to - from + 4))).sort((a, b) => a - b)
		for (const minute of minutes) {
			const at = !clock || roll() < 0.02 ? null : minute > to ? `${to}+${minute - to}` : minute
			const kind = roll() < 0.24 ? one(MAJOR) : one(MINOR)
			const side = maybe(one(['home', 'away'] as const), 0.94)
			const ownGoal = kind === 'goal' && roll() < 0.06
			const squad = (side === 'home') !== ownGoal ? HOME : AWAY
			const rivals = squad === HOME ? AWAY : HOME
			const outcome = kind === 'shot' || kind === 'penaltyMissed' ? (maybe(one(OUTCOMES), 0.85) ?? undefined) : undefined
			match.on(
				at,
				kind,
				kind === 'attendance' || kind === 'addedTime' ? null : side,
				kind === 'attendance' || kind === 'addedTime' ? null : maybe(one(squad), named),
				{
					otherPlayer: outcome === 'saved' ? maybe(rivals[5], 0.5) : kind === 'goal' || kind === 'substitution' ? maybe(one(squad), 0.6) : null,
					manner: ['goal', 'shot', 'chance', 'disallowedGoal'].includes(kind) ? (maybe(one(MANNERS), 0.5) ?? undefined) : undefined,
					outcome,
					...(ownGoal ? { ownGoal } : {}),
					...(kind === 'redCard' && roll() < 0.4 ? { secondYellow: true } : {}),
					...(kind === 'var' ? { decision: one(['review', 'confirmed', 'overturned'] as const) } : {}),
					...(kind === 'attendance' ? { count: Math.floor(roll() * 65_000) } : kind === 'addedTime' ? { count: 1 + Math.floor(roll() * 9) } : {}),
					...(roll() < 0.05 ? { uncertain: true } : {}),
					...(roll() < 0.02 ? { provisional: true } : {}),
				},
			)
		}
		if (phase === 'first' && roll() < 0.9) match.halftime()
	}
	if (extra && roll() < 0.5) {
		match.shootout()
		for (let kick = 0; kick < 10; kick++) {
			const side = kick % 2 ? 'away' : 'home'
			const player = maybe(one(side === 'home' ? HOME : AWAY), 0.9)
			if (roll() < 0.75) match.goal(null, side, player, { manner: 'penalty' })
			else match.on(null, 'penaltyMissed', side, player, { outcome: one(OUTCOMES) })
		}
	}
	if (!stop) match.fulltime()
	return { setup, analysis: match.analysis() }
}
