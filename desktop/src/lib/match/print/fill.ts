/** Added: what a print says, put in the form. What it does not say stays as it was. */
import { plainName } from '../teams'
import { emptySetup } from '../session'
import type { MatchSetup, MatchTeam } from '../types'
import { sameTeam } from './names'
import type { Print, PrintTeam } from './read'

export type MissingField = 'teams' | 'players' | 'bench' | 'competition' | 'stadium' | 'coaches' | 'referee' | 'assistants' | 'fourth' | 'var' | 'avar'

const isNamed = ({ home, away }: MatchSetup) => Boolean(home.name.trim() && away.name.trim())
const hasPlayers = ({ home, away }: { home: PrintTeam | MatchTeam | null; away: PrintTeam | MatchTeam | null }) =>
	Boolean(home?.players.length || away?.players.length)

function fillTeam(team: MatchTeam, read: PrintTeam | null): MatchTeam {
	if (!read) return team
	return {
		name: read.name || team.name,
		players: read.players.length > 0 ? read.players : team.players,
		...((read.bench.length > 0 || team.bench) && { bench: read.bench.length > 0 ? read.bench : team.bench }),
		...((read.coach || team.coach) && { coach: read.coach ?? team.coach }),
	}
}

/** The one that says more, when both are the same competition: "Liga Portugal 2" and "Liga Portugal 2, 16.ª jornada". */
function fillCompetition(before: string, read: string | null) {
	if (!read) return before
	return plainName(before).startsWith(plainName(read)) ? before : read
}

/**
 * Null when the print is of another match than the one in the form, and does not bring its line-ups to start it
 * over. `leftover`: what is in the form is from the match before, and any print of a new one takes its place.
 */
export function fillSetup(setup: MatchSetup, print: Print, leftover = false): MatchSetup | null {
	const { home, away } = print
	let base = setup
	if (home && away && isNamed(setup) && !(sameTeam(setup.home.name, home.name) && sameTeam(setup.away.name, away.name))) {
		if (!leftover && !hasPlayers(print) && hasPlayers(setup)) return null
		base = emptySetup()
	}
	return {
		...base,
		home: fillTeam(base.home, home),
		away: fillTeam(base.away, away),
		competition: fillCompetition(base.competition, print.competition),
		stadium: print.stadium ?? base.stadium,
		officials: { ...base.officials, ...print.officials },
	}
}

/** Prints of one match: the one with the line-ups says which it is. */
export const inOrder = <T extends { print: Print }>(prints: T[]) =>
	[...prints].sort((a, b) => Number(hasPlayers(b.print)) - Number(hasPlayers(a.print)) || Number(Boolean(b.print.home)) - Number(Boolean(a.print.home)))

/** Whether two say the same, whatever the order they were stored in. */
export function sameSetup(a: MatchSetup, b: MatchSetup) {
	const said = ({ home, away, competition, stadium, officials = {} }: MatchSetup) =>
		JSON.stringify([
			...[home, away].map(({ name, players, bench = [], coach = '' }) => [name, players, bench, coach]),
			competition,
			stadium,
			Object.entries(officials).sort(([one], [other]) => (one < other ? -1 : 1)),
		])
	return said(a) === said(b)
}

/** What is still to be written by hand. */
export function missingFields(setup: MatchSetup): MissingField[] {
	const { home, away, officials = {} } = setup
	const missing: MissingField[] = []
	const check = (field: MissingField, given: unknown) => {
		if (!given) missing.push(field)
	}
	check('teams', isNamed(setup))
	check('players', home.players.length > 0 && away.players.length > 0)
	check('bench', home.bench?.length && away.bench?.length)
	check('competition', setup.competition.trim())
	check('stadium', setup.stadium.trim())
	check('coaches', home.coach?.trim() && away.coach?.trim())
	check('referee', officials.referee)
	check('assistants', officials.assistant1 && officials.assistant2)
	check('fourth', officials.fourth)
	check('var', officials.var)
	check('avar', officials.avar)
	return missing
}
