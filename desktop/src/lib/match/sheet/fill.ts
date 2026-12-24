/** Added: what a match sheet says, put in the form. What it does not say stays as it was. */
import { emptySetup } from '../session'
import type { MatchSetup, MatchTeam, Side } from '../types'
import { isStageOnly } from './facts'
import { sameTeam } from './names'
import type { MatchSheet, SheetTeam } from './read'

export type SheetField = 'teams' | 'players' | 'bench' | 'competition' | 'stadium' | 'referee' | 'assistants' | 'fourth' | 'var' | 'avar'

/** Whether anything at all was understood. */
export function isEmptySheet(sheet: MatchSheet) {
	return !sheet.home && !sheet.away && !sheet.competition && !sheet.stadium && Object.keys(sheet.officials).length === 0
}

function fillTeam(team: MatchTeam, read: SheetTeam | null): MatchTeam {
	if (!read) return team
	const name = read.name ?? team.name
	if (read.players.length + read.bench.length === 0) return { ...team, name }
	return { name, players: read.players, bench: read.bench }
}

export function fillSetup(setup: MatchSetup, sheet: MatchSheet): MatchSetup {
	const { home, away } = sheet
	let base = setup
	let sides: Record<Side, SheetTeam | null> = { home, away }
	if (sheet.lone && home) {
		const isAway =
			!sameTeam(setup.home.name, home.name) && (sameTeam(setup.away.name, home.name) || (Boolean(setup.home.name.trim()) && !setup.away.name.trim()))
		const known = sameTeam(setup.home.name, home.name) || sameTeam(setup.away.name, home.name)
		// Neither of the two in the form: this is the first sheet of another match.
		if (home.name && !known && setup.home.name.trim() && setup.away.name.trim()) base = emptySetup()
		sides = isAway && base === setup ? { home: null, away: home } : { home, away: null }
	} else if (home?.name && away?.name && !(sameTeam(setup.home.name, home.name) && sameTeam(setup.away.name, away.name))) {
		// Another match: the referees and the ground of the last one are not its own.
		base = emptySetup()
	}
	return {
		...base,
		home: fillTeam(base.home, sides.home),
		away: fillTeam(base.away, sides.away),
		competition: sheet.competition ?? base.competition,
		stadium: sheet.stadium ?? base.stadium,
		officials: { ...base.officials, ...sheet.officials },
	}
}

/** Whether two say the same, whatever the order they were stored in. */
export function sameSetup(a: MatchSetup, b: MatchSetup) {
	const said = ({ home, away, competition, stadium, officials = {} }: MatchSetup) =>
		JSON.stringify([
			...[home, away].map(({ name, players, bench = [] }) => [name, players, bench]),
			competition,
			stadium,
			Object.entries(officials).sort(([one], [other]) => (one < other ? -1 : 1)),
		])
	return said(a) === said(b)
}

/** What is still to be written by hand. */
export function missingFields(setup: MatchSetup): SheetField[] {
	const { home, away, officials = {} } = setup
	const missing: SheetField[] = []
	const check = (field: SheetField, given: unknown) => {
		if (!given) missing.push(field)
	}
	check('teams', home.name.trim() && away.name.trim())
	check('players', home.players.length > 0 && away.players.length > 0)
	check('bench', home.bench?.length && away.bench?.length)
	check('competition', setup.competition.trim() && !isStageOnly(setup.competition))
	check('stadium', setup.stadium.trim())
	check('referee', officials.referee)
	check('assistants', officials.assistant1 && officials.assistant2)
	check('fourth', officials.fourth)
	check('var', officials.var)
	check('avar', officials.avar)
	return missing
}
