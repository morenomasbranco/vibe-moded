/** Added: the title and the lead, always about the state the match is in now. */
import type { MatchAnalysis, Side } from '../types'
import type { Cast } from './cast'
import { endingOf, endingValues } from './ends'
import { capitalize, joinNames, numberWord } from './grammar'
import * as headlines from './phrases/headlines'
import { leaderOf, rivalOf, type State, type Story } from './story'
import type { Values } from './template'
import { flag, goalsBy, sceneOf, scorersOf, scoreText, type Scorer } from './values'
import { Draft, Memory } from './writer'

type NewDraft = (id: string, memory: Memory) => Draft

/** Changes when the score or the half does, and not with every corner. */
function stateKey({ state, finished }: Story, phase: MatchAnalysis['phase']) {
	const stage = finished ? 'end' : phase === 'halftime' ? 'half' : 'play'
	return `${stage}:${scoreText(state.score)}`
}

const bothHaveNames = (cast: Cast) => !cast.teams.home.name.text.startsWith('equipa') || !cast.teams.away.name.text.startsWith('equipa')

function headlineValues(cast: Cast, state: State, team: Side | null): Values {
	const rival = team && rivalOf(team)
	return {
		...cast.values,
		nomeT: team && cast.values[team === 'home' ? 'nomeH' : 'nomeA'],
		nomeR: rival && cast.values[rival === 'home' ? 'nomeH' : 'nomeA'],
		placar: scoreText(state.score),
		iguais: numberWord(state.score.home),
	}
}

/** Titles that say what kind of match it was come first, most of the time. */
function pickTitle(draft: Draft, bank: string[], animals: string[], scene: Parameters<Draft['pick']>[1]) {
	const telling = bank.filter((text) => /\{\?(?:late|comeback|hatTrick|shootout|wide|five|escaped)\}/u.test(text))
	const special = bank.filter((text) => /\{\?(?!casa|first|lastWasT|homeWon|awayWon)/u.test(text))
	const chance = draft.chance('kind')
	const order =
		chance < 30
			? [animals, special, bank]
			: chance < 60
				? [telling, special, animals, bank]
				: chance < 75
					? [special, animals, bank]
					: [[...bank, ...animals]]
	for (const list of order) {
		const rendered = draft.pick(list, scene, 'title')
		if (rendered) return rendered.text
	}
	return null
}

export function writeTitle(story: Story, analysis: MatchAnalysis, cast: Cast, newDraft: NewDraft): string {
	const { state, finished, started } = story
	const names = `${cast.values.nomeH} – ${cast.values.nomeA}`
	if (!started) return bothHaveNames(cast) ? names : 'Crónica do jogo'
	const draft = newDraft(`title:${stateKey(story, analysis.phase)}`, new Memory())
	const nil = state.score.home + state.score.away === 0
	const ending = endingOf(state)
	const team = finished ? (ending.winner ?? ending.decider?.side ?? null) : (leaderOf(state.score) ?? state.goals[state.goals.length - 1]?.side ?? null)
	const last = state.goals[state.goals.length - 1]?.event
	const animal = team && cast.animals[team] && !cast.women ? headlines.ANIMAL_TITLES[cast.animals[team]] : null
	const withPlace = draft.chance('place') < 45
	const base = { ...headlineValues(cast, state, team), ...(withPlace ? {} : { curto: null }) }

	if (finished) {
		const values: Values = { ...endingValues(state, ending, cast), ...base }
		if (!ending.winner) {
			const escaped = !nil && team !== null && state.goals[state.goals.length - 2]?.side === rivalOf(team)
			const loser = escaped ? rivalOf(team) : null
			const bank = nil ? headlines.TITLE_NIL : headlines.TITLE_DREW
			const drawn = {
				...values,
				busy: flag(state.attempts.home + state.attempts.away >= 8),
				oneEach: flag(state.score.home === 1 && state.score.away === 1),
				many: flag(state.score.home + state.score.away >= 4),
			}
			// "Deixa fugir a vitória" is about the team that was in front, not the one that drew level.
			const about =
				loser && draft.chance('escaped') < 25
					? sceneOf(cast, loser, { ...drawn, ...headlineValues(cast, state, loser), P: null, escaped: 'sim' })
					: null
			const rendered = about && draft.pick(bank, about, 'escaped', { must: ['escaped'] })
			return rendered?.text ?? pickTitle(draft, bank, [], sceneOf(cast, team, drawn)) ?? names
		}
		const { figure } = ending
		const shootout = flag(ending.byShootout)
		const won: Values = {
			...values,
			// The name in the title: who scored most, or who decided it.
			P: figure?.name ?? (values.narrow || values.single ? values.P : null),
			late: figure || !values.narrow ? null : values.late,
			brace: flag(figure?.goals === 2),
			hatTrick: flag((figure?.goals ?? 0) > 2),
			five: flag(state.score[ending.winner] === 5),
			ten: flag(state.reds[ending.winner] === 1 && state.reds[rivalOf(ending.winner)] === 0),
			homeWon: flag(Boolean(cast.values.casa) && ending.winner === 'home'),
			awayWon: flag(Boolean(cast.values.casa) && ending.winner === 'away'),
			calm: flag(!ending.comeback && Math.abs(state.score.home - state.score.away) >= 2),
			many: flag(state.score.home + state.score.away >= 5),
			efficient: flag(state.attempts[rivalOf(ending.winner)] >= 4 && state.attempts[rivalOf(ending.winner)] >= 2 * state.attempts[ending.winner]),
			shootout,
		}
		const bank = shootout ? headlines.TITLE_WON.filter((text) => text.includes('{?shootout}')) : headlines.TITLE_WON
		return pickTitle(draft, bank, shootout ? [] : (animal?.won ?? []), sceneOf(cast, team, won)) ?? names
	}

	if (nil) {
		const minute = analysis.events[analysis.events.length - 1]?.minute ?? 0
		const scene = sceneOf(cast, null, { ...base, later: flag(minute >= 60), interval: flag(analysis.phase === 'halftime') })
		return pickTitle(draft, headlines.TITLE_SCORELESS, [], scene) ?? names
	}
	const leader = leaderOf(state.score)
	const difference = Math.abs(state.score.home - state.score.away)
	const scored = last?.player && !last.ownGoal && last.side === team ? last.player : null
	const scorers = leader && scorersOf(state, leader)
	const best = scorers?.find(({ goals }) => goals > 1)
	const values: Values = {
		...base,
		P: best?.name ?? scored,
		first: flag(state.goals.length === 1),
		lastWasT: flag(last?.side === team && difference === 1),
		narrow: flag(difference === 1),
		two: flag(difference >= 2),
		wide: flag(difference >= 3),
		comeback: flag(leader !== null && state.worst[leader] > 0),
		brace: flag(best?.goals === 2),
		hatTrick: flag(best?.goals === 3),
	}
	return pickTitle(draft, leader ? headlines.TITLE_LEADING : headlines.TITLE_LEVEL, (leader && animal?.leading) || [], sceneOf(cast, team, values)) ?? names
}

/** "Marcaram Pote, para o Sporting, e Samu, para o FC Porto". */
function bothScorers(cast: Cast, home: Scorer[] | null, away: Scorer[] | null) {
	if (!home || !away) return null
	const names = (scorers: Scorer[]) => joinNames(scorers.map(({ name, goals }) => (goals > 1 ? `${name} (${numberWord(goals)} vezes)` : name)))
	const team = (side: Side) => {
		const { article, text } = cast.teams[side].name
		return `para ${article ? `${article} ` : ''}${text}`
	}
	return `Marcaram ${names(home)}, ${team('home')}, e ${names(away)}, ${team('away')}`
}

export function writeLead(story: Story, analysis: MatchAnalysis, cast: Cast, newDraft: NewDraft): string | null {
	const { state, finished, started } = story
	if (!started) return null
	const draft = newDraft(`lead:${stateKey(story, analysis.phase)}`, new Memory())
	const nil = state.score.home + state.score.away === 0
	const ending = endingOf(state)
	const winner = finished ? ending.winner : leaderOf(state.score)
	const scorers = { home: scorersOf(state, 'home'), away: scorersOf(state, 'away') }
	const made = winner && scorers[winner] ? `com ${goalsBy(scorers[winner])}` : null
	const values: Values = {
		...endingValues(state, ending, cast),
		...headlineValues(cast, state, winner),
		autores: made,
		Autores: made && capitalize(made),
		marcaram: bothScorers(cast, scorers.home, scorers.away),
		interval: flag(analysis.phase === 'halftime'),
		homeWon: flag(winner === 'home'),
		awayWon: flag(winner === 'away'),
		extra: flag(state.extraTime),
		late: flag(ending.late && winner !== null && !ending.byShootout && Math.abs(state.score.home - state.score.away) === 1),
		bothFeminine: flag((['home', 'away'] as const).every((side) => /^as?$/u.test(cast.teams[side].name.article))),
	}
	const scene = sceneOf(cast, winner, values)
	const pick = (bank: string[], must: string[] = []) => draft.add(draft.pick(bank, scene, 'lead', { must }))
	if (!finished) {
		const bank = nil ? headlines.LEAD_SCORELESS : winner ? headlines.LEAD_LEADING : headlines.LEAD_LEVEL
		if (!pick(bank, ['interval'])) pick(bank)
	} else if (ending.byShootout) pick(headlines.LEAD_SHOOTOUT)
	else if (winner) {
		if (!pick(headlines.LEAD_WON, ['estadio'])) pick(headlines.LEAD_WON)
		draft.add(draft.pick(headlines.LEAD_WON_AFTER, scene, 'after'))
	} else pick(nil ? headlines.LEAD_NIL : headlines.LEAD_DREW)
	return draft.text || null
}
