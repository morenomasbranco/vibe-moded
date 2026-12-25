/** Added: the paragraphs that frame a match: the opening, half-time, extra time, the end. */
import type { MatchEvent, Side } from '../types'
import type { Cast } from './cast'
import { joinNames, numberWord } from './grammar'
import { addIfRoom, ROOM_FOR_LAST, type Context } from './paragraphs'
import * as halves from './phrases/halves'
import { ATTENDANCE } from './phrases/play'
import { leaderOf, rivalOf, type State, type UnitOf } from './story'
import type { Values } from './template'
import { flag, menValues, minuteValues, sceneOf, scorersOf, scoreText, spectators, standing } from './values'
import type { Draft } from './writer'

export function writeOpening(draft: Draft, unit: UnitOf<'opening'>, { cast, voice }: Context) {
	const publico = spectators(unit.attendance)
	if (publico || cast.values.arbitro) draft.reserved = ROOM_FOR_LAST
	const { score } = unit.state
	const already = score.home + score.away > 0 ? scoreText(score) : null
	const scene = sceneOf(cast, null, { ...cast.values, kickoff: flag(unit.kickoff), publico, placar: already })
	const meeting = () => draft.add(draft.pick(halves.OPENING, scene, 'opening'))
	const image = () => addIfRoom(draft, draft.pick(voice.opening, scene, 'image') ?? draft.pick(halves.OPENING_AFTER, scene, 'image'))
	if (unit.midway || already) {
		draft.add(draft.pick(halves.OPENING_MIDWAY, scene, 'opening'))
		if (already) addIfRoom(draft, draft.pick(halves.OPENING_ALREADY, scene, 'score'))
	} else if (draft.chance('image first') < 35) {
		image()
		meeting()
	} else {
		meeting()
		if (draft.chance('voice') < 70) image()
		else addIfRoom(draft, draft.pick(halves.OPENING_AFTER, scene, 'after'))
	}
	if (publico) addIfRoom(draft, draft.pick(halves.OPENING_ATTENDANCE, scene, 'attendance'), 80)
	else if (cast.values.arbitro && draft.chance('referee') < 60) addIfRoom(draft, draft.pick(halves.OPENING_REFEREE, scene, 'referee'), 80)
}

/** Who tried more, only when it was clearly so. */
function moreAttempts(attempts: Record<Side, number>): Side | null {
	const { home, away } = attempts
	if (Math.abs(home - away) < 3) return null
	const side = home > away ? 'home' : 'away'
	return attempts[side] >= 2 * attempts[rivalOf(side)] ? side : null
}

const isEven = ({ home, away }: Record<Side, number>) => home >= 2 && away >= 2 && Math.abs(home - away) <= 1

function placeValues(cast: Cast, { memory }: Context): Values {
	const told = memory.count('estadio') + memory.count('curto')
	return { estadio: told === 0 ? cast.values.estadio : null, curto: told < 2 ? cast.values.curto : null }
}

const goalsApart = (count: number) => (count === 1 ? 'um golo' : `${numberWord(count)} golos`)

export function writeHalftime(draft: Draft, unit: UnitOf<'halftime'>, context: Context) {
	const { cast, voice } = context
	const { state } = unit
	const publico = spectators(unit.attendance)
	if (publico) draft.reserved = ROOM_FOR_LAST
	const { score, halfAttempts } = state
	const leader = leaderOf(score)
	const nil = score.home + score.away === 0
	const difference = Math.abs(score.home - score.away)
	const values: Values = {
		...placeValues(cast, context),
		placar: scoreText(score),
		iguais: numberWord(score.home),
		diferenca: goalsApart(difference),
		wide: flag(difference >= 3),
	}
	draft.add(draft.pick(leader ? halves.HALF_LEAD : nil ? halves.HALF_NIL : halves.HALF_LEVEL, sceneOf(cast, leader, values), 'half'))

	const busy = moreAttempts(halfAttempts)
	const verdict = (): [string[], Side | null] | null => {
		if (busy) return leader === busy ? [halves.HALF_DESERVED, busy] : leader ? [halves.HALF_EFFICIENT, leader] : [halves.HALF_WASTED, busy]
		if (!leader && isEven(halfAttempts)) return [halves.HALF_EVEN, null]
		if (nil && state.posts.length) return [halves.HALF_POST, null]
		if (nil && state.fromKickoff && halfAttempts.home + halfAttempts.away <= 1) return [halves.HALF_QUIET, null]
		return null
	}
	const found = verdict()
	if (found) addIfRoom(draft, draft.pick(found[0], sceneOf(cast, found[1], values), 'verdict'))
	if (!found || draft.chance('image') < 40) addIfRoom(draft, draft.pick(voice.half, sceneOf(cast, leader, values), 'image'))
	if (publico) addIfRoom(draft, draft.pick(ATTENDANCE, sceneOf(cast, null, { publico }), 'attendance'), 80)
}

export function writeExtraTime(draft: Draft, { state }: UnitOf<'extraTime'>, { cast }: Context) {
	const scene = sceneOf(cast, null, { placar: scoreText(state.score), level: flag(!leaderOf(state.score)) })
	draft.add(draft.pick(halves.EXTRA_TIME, scene, 'extra'))
}

/** Who won the penalties: only when somebody scored more. */
export function shootoutWinner({ shootout }: State): Side | null {
	return shootout ? leaderOf(shootout.scored) : null
}

/** The figures of the shootout, only when they settle it: a kick may have gone unheard. */
export function shootoutScore({ shootout }: State) {
	if (!shootout) return null
	const { scored, taken } = shootout
	const settled = (['home', 'away'] as const).some((side) => {
		const rival = rivalOf(side)
		const left = Math.max(0, Math.max(taken[side], 5) - taken[rival])
		return scored[side] > scored[rival] + left && Math.abs(taken.home - taken.away) <= 1
	})
	return settled ? scoreText(scored) : null
}

export function writeShootout(draft: Draft, { state }: UnitOf<'shootout'>, { cast }: Context) {
	draft.add(draft.pick(halves.SHOOTOUT, sceneOf(cast, null, { extra: flag(state.extraTime) }), 'shootout'))
	const missed = [...new Set((state.shootout?.missed ?? []).map(({ player }) => player).filter((name) => name !== null))]
	if (!missed.length) return
	const plural = missed.length > 1
	const values = { falhas: joinNames(missed), falhou: plural ? 'falharam' : 'falhou', tremeu: plural ? 'tremeram' : 'tremeu' }
	addIfRoom(draft, draft.pick(halves.SHOOTOUT_MISSES, sceneOf(cast, null, values), 'misses'))
}

/** What there is to say about how it ended, for the paragraph, the title and the lead. */
export interface Ending {
	winner: Side | null
	byShootout: boolean
	/** The goal that put the winner in front for good, or the one that made it a draw. */
	decider: MatchEvent | null
	late: boolean
	comeback: boolean
	/** Scored twice or more for the winner. */
	figure: { name: string; goals: number } | null
}

export function endingOf(state: State): Ending {
	const byGoals = leaderOf(state.score)
	const byShootout = !byGoals && shootoutWinner(state) !== null
	const winner = byGoals ?? shootoutWinner(state)
	let decider: MatchEvent | null = null
	let leader: Side | null = null
	for (const { event, score } of state.goals) {
		const now = leaderOf(score)
		if (now !== leader) decider = event
		leader = now
	}
	const { minute, phase } = decider ?? { minute: null, phase: 'first' }
	const scorers = byGoals ? scorersOf(state, byGoals) : null
	const best = scorers?.reduce((top, scorer) => (scorer.goals > top.goals ? scorer : top))
	return {
		winner,
		byShootout,
		decider,
		late: minute !== null && ((phase === 'second' && minute >= 85) || (phase === 'extraSecond' && minute >= 115)),
		comeback: byGoals !== null && state.goals.length > 0 && state.worst[byGoals] > 0,
		figure: best && best.goals > 1 ? best : null,
	}
}

const HAUL = ['', '', 'dois golos', 'três golos', 'quatro golos', 'cinco golos']

export function endingValues(state: State, ending: Ending, cast: Cast): Values {
	const { winner, decider, figure } = ending
	const difference = Math.abs(state.score.home - state.score.away)
	const loser = winner && rivalOf(winner)
	const total = state.score.home + state.score.away
	const missed = [...state.missedPenalties].reverse().find((event) => event.player && (!winner || event.side === loser))
	return {
		...standing(state, winner),
		...menValues(state, winner, cast.women),
		...(decider ? minuteValues(decider) : {}),
		P: decider && !decider.ownGoal ? decider.player : null,
		iguais: numberWord(state.score.home),
		narrow: flag(difference === 1),
		wide: flag(difference >= 3),
		comeback: flag(ending.comeback),
		late: flag(ending.late && !ending.byShootout),
		shootout: flag(ending.byShootout),
		tried: flag(loser !== null && state.attempts[loser] >= 4),
		single: flag(total === 1),
		falhou: missed?.player,
		golos: figure ? HAUL[figure.goals] : null,
		penaltis: shootoutScore(state),
	}
}

export function writeFulltime(draft: Draft, unit: UnitOf<'fulltime'>, context: Context) {
	const { cast } = context
	const { state } = unit
	const publico = spectators(unit.attendance)
	if (publico) draft.reserved = ROOM_FOR_LAST
	const ending = endingOf(state)
	const { winner, byShootout, decider, late, figure } = ending
	const values = { ...endingValues(state, ending, cast), ...placeValues(cast, context) }
	const scene = sceneOf(cast, winner, values)
	const nil = state.score.home + state.score.away === 0
	const pick = (bank: string[], slot: string, team: Side | null = winner, more: Values = {}, must: string[] = []) =>
		addIfRoom(draft, draft.pick(bank, sceneOf(cast, team, { ...values, ...more }), slot, { must }))

	if (byShootout) draft.add(draft.pick(halves.FULL_SHOOTOUT, scene, 'full'))
	else if (winner) {
		// The ones that know what kind of win it was, more often than not.
		const special =
			draft.chance('special') < 60 ? halves.FULL_WIN.filter((text) => (ending.comeback ? text.includes('{?comeback}') : text.startsWith('{?'))) : []
		draft.add(draft.pick(special, scene, 'full') ?? draft.pick(halves.FULL_WIN, scene, 'full'))
	} else draft.add(draft.pick(nil ? halves.FULL_NIL : halves.FULL_DRAW, scene, 'full'))

	const busy = moreAttempts(state.attempts)
	const difference = Math.abs(state.score.home - state.score.away)
	const reasons: [boolean, () => boolean][] = []
	if (winner && !byShootout) {
		const loser = rivalOf(winner)
		const brokeTie = (state.goals.find(({ event }) => event === decider)?.score[loser] ?? 0) > 0
		reasons.push(
			[late && decider?.player != null && difference === 1, () => pick(halves.WON_LATE, 'reason', winner, {}, ['P'])],
			[difference === 1 && state.score[loser] === 0 && !late, () => pick(halves.WON_BY_ONE_GOAL, 'reason', winner, {}, ['P'])],
			[
				!late && brokeTie && difference <= 2 && decider?.player != null && figure === null,
				() => pick(halves.WON_BY_DECIDER, 'reason', winner, {}, ['P']),
			],
			[figure !== null, () => pick(halves.WON_WITH_FIGURE, 'reason', winner, { P: figure?.name })],
			[difference === 1 && state.missedPenalties.some(({ side, player }) => side === loser && player), () => pick(halves.LOST_PENALTY, 'reason')],
			[state.reds[winner] > state.reds[loser], () => pick(halves.WON_WITH_FEWER, 'reason')],
			[state.reds[loser] > state.reds[winner], () => pick(halves.LOST_WITH_FEWER, 'reason')],
			[busy === winner, () => pick(halves.WON_DESERVED, 'reason')],
			[busy === loser, () => pick(halves.WON_EFFICIENT, 'reason')],
		)
	} else if (!winner && !nil && decider?.side) {
		const saviour = decider.side
		const goalBefore = state.goals[state.goals.length - 2]
		reasons.push(
			[isLateDraw(decider), () => pick(halves.DREW_LATE, 'reason', saviour, {}, ['P'])],
			[goalBefore?.side === rivalOf(saviour), () => pick(halves.DREW_AFTER_LEADING, 'reason', rivalOf(saviour))],
			[state.missedPenalties.some(({ player }) => player), () => pick(halves.DREW_PENALTY, 'reason')],
			[busy !== null, () => pick(halves.DREW_WASTED, 'reason', busy)],
			[isEven(state.attempts), () => pick(halves.EVEN_MATCH, 'reason')],
		)
	} else if (!winner) {
		reasons.push(
			[state.missedPenalties.length > 0, () => pick(halves.NIL_PENALTY, 'reason')],
			[state.disallowed.length > 0, () => pick(halves.NIL_DISALLOWED, 'reason', null, { one: flag(state.disallowed.length === 1) })],
			[state.posts.length > 0, () => pick(halves.NIL_POST, 'reason')],
			[busy !== null, () => pick(halves.DREW_WASTED, 'reason', busy)],
			[isEven(state.attempts), () => pick(halves.EVEN_MATCH, 'reason')],
		)
	}
	let given = 0
	const most = draft.chance('two reasons') < 45 ? 2 : 1
	for (const [applies, tell] of reasons) if (applies && given < most && tell()) given++
	if (publico) addIfRoom(draft, draft.pick(ATTENDANCE, sceneOf(cast, null, { publico }), 'attendance'), 80)
}

const isLateDraw = ({ minute, phase }: MatchEvent) => minute !== null && ((phase === 'second' && minute >= 80) || (phase === 'extraSecond' && minute >= 112))

export function writeClosing(draft: Draft, unit: UnitOf<'closing'>, { cast, voice }: Context) {
	const { state } = unit
	const ending = endingOf(state)
	const nil = state.score.home + state.score.away === 0
	const scene = sceneOf(cast, ending.winner, { ...endingValues(state, ending, cast), liga: cast.values.liga })
	const [images, general] = ending.winner ? [voice.win, halves.CLOSING_WIN] : nil ? [voice.nil, halves.CLOSING_NIL] : [voice.draw, halves.CLOSING_DRAW]
	const special = general.filter((text) => text.startsWith('{?'))
	const image = () => addIfRoom(draft, draft.pick(images, scene, 'image'))
	const thought = () =>
		addIfRoom(draft, (draft.chance('special') < 55 ? draft.pick(special, scene, 'thought') : null) ?? draft.pick(general, scene, 'thought'))
	const shape = draft.chance('shape')
	if (shape < 35) image()
	else if (shape < 55) thought()
	else if (shape < 80) {
		thought()
		image()
	} else {
		image()
		thought()
	}
	if (!draft.length) thought()
}
