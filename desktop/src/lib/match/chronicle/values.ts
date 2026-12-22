/** Added: the values the phrases ask for, worked out from an event and the state of the match. */
import type { MatchEvent, Score, Side } from '../types'
import type { Cast } from './cast'
import { groupedNumber, inAddedTime, joinNames, minutePhrases, numberWord } from './grammar'
import { rivalOf, samePlayer, type State } from './story'
import type { Scene, Values } from './template'

export const flag = (condition: boolean | undefined | null) => (condition ? 'sim' : null)

export const scoreText = (score: Score) => `${score.home}-${score.away}`

const ORDINALS = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono', 'décimo']
export const ordinal = (count: number) => ORDINALS[count] ?? null

/** {min} and {m}. */
export function minuteValues(event: MatchEvent): Values {
	if (event.minute === null) return {}
	const moment = { minute: event.minute, added: event.added, phase: event.phase }
	const added = event.added !== null && event.added > 0
	return { min: minutePhrases(moment), m: added || inAddedTime(moment) || event.minute < 7 ? null : String(event.minute) }
}

export function playersLeft(state: State, side: Side, women: boolean) {
	const count = 11 - state.reds[side]
	return count >= 11 || count < 6 ? null : { word: numberWord(count), players: `${numberWord(count)} ${women ? 'jogadoras' : 'jogadores'}` }
}

/** How the match stands for the team the sentence is about. */
export function standing(state: State, side: Side | null): Values {
	const nil = state.score.home === 0 && state.score.away === 0
	const values: Values = { placar: scoreText(state.score), nil: flag(nil) }
	if (!side) return values
	const difference = state.score[side] - state.score[rivalOf(side)]
	return {
		...values,
		level: flag(difference === 0),
		ahead: flag(difference > 0),
		behind: flag(difference < 0),
		behindByOne: flag(difference === -1),
		far: flag(difference < -1),
	}
}

export function menValues(state: State, side: Side | null, women: boolean): Values {
	if (!side) return {}
	const [ours, theirs] = [playersLeft(state, side, women), playersLeft(state, rivalOf(side), women)]
	return {
		dez: ours?.word,
		jogadores: ours?.players,
		jogadoresR: theirs?.players,
		fewer: flag(state.reds[side] > state.reds[rivalOf(side)]),
		fewerR: flag(state.reds[rivalOf(side)] > state.reds[side]),
		evenMen: flag(state.reds[side] > 0 && state.reds[side] === state.reds[rivalOf(side)]),
	}
}

export function sceneOf(cast: Cast, team: Side | null, values: Values): Scene {
	return { team, women: cast.women, values: { women: cast.values.women, ...values } }
}

/** "54 321 espetadores". */
export function spectators(count: number | null) {
	if (count === null || count < 2) return null
	return `${groupedNumber(count)} espetadores`
}

export interface Scorer {
	name: string
	goals: number
}

/** Who scored for a team, the first first; null when any of its goals has no name or is an own goal. */
export function scorersOf(state: State, side: Side): Scorer[] | null {
	const scorers: Scorer[] = []
	for (const { event, side: scoring } of state.goals) {
		if (scoring !== side) continue
		if (!event.player || event.ownGoal) return null
		const known = scorers.find(({ name }) => samePlayer(name, event.player))
		if (known) known.goals++
		else scorers.push({ name: event.player, goals: 1 })
	}
	return scorers.length === 0 || scorers.reduce((sum, { goals }) => sum + goals, 0) !== state.score[side] ? null : scorers
}

const HAULS = ['', '', 'um bis', 'um hat-trick', 'um póquer', 'uma mão-cheia de golos']

/** "golos de Pote e Trincão", "um bis de Pote e um golo de Trincão". */
export function goalsBy(scorers: Scorer[]) {
	const single = scorers.filter(({ goals }) => goals === 1).map(({ name }) => name)
	const pairs = scorers.filter(({ goals }) => goals === 2)
	// Two of them: "bis de Pote e de Suárez", without counting them again.
	const together = pairs.length > 1 ? [`bis ${pairs.map(({ name }) => `de ${name}`).join(' e ')}`] : []
	const parts = scorers
		.filter((scorer) => scorer.goals > 1 && !(together.length && scorer.goals === 2))
		.map(({ name, goals }) => `${HAULS[goals] ?? `${numberWord(goals)} golos`} de ${name}`)
	if (single.length) parts.push(`${single.length === 1 ? 'um golo' : 'golos'} de ${joinNames(single)}`)
	return joinNames([...together, ...parts])
}
