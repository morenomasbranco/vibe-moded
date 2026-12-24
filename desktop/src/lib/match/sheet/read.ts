/**
 * Added: a match sheet, read. The official ones (UEFA, FIFA, the leagues) and those a newsroom or a
 * club makes are all laid out in their own way, so nothing here expects a certain one: the players are
 * found by their shirt numbers, and everything else by the word that introduces it.
 *
 *   PDF ──pdf.ts──▶ SheetPage[] ──readSheet──▶ MatchSheet ──fill.ts──▶ MatchSetup
 */
import { inOrder } from '../squad'
import type { MatchOfficials, Side } from '../types'
import { Facts } from './facts'
import { rowsOf, type Row, type SheetPage } from './layout'
import { isKnownTeam, sameTeam, teamOf, withoutInitials } from './names'
import { withoutMenus } from './pages'
import { squadsOf, type SheetSquad } from './players'
import { countOf, squadsInProse } from './prose'

export interface SheetTeam {
	name: string | null
	players: string[]
	bench: string[]
}

export interface MatchSheet {
	home: SheetTeam | null
	away: SheetTeam | null
	/** It is about one team only, and does not say on which side it plays. */
	lone: boolean
	/** It is about several matches, and none of them is the one in the form. */
	several: boolean
	competition: string | null
	stadium: string | null
	officials: MatchOfficials
}

/** A paper with the referees of a whole round: only the lines about this match. */
function onlyMatch(rows: Row[], teams: Record<Side, string>): Row[] | null {
	const titles = rows.flatMap((row, at) => {
		const title = new Facts([row]).title()
		return title && isKnownTeam(title.home) && isKnownTeam(title.away) ? [{ ...title, at }] : []
	})
	const matches = titles.filter((title, index) => titles.findIndex(({ home, away }) => sameTeam(home, title.home) && sameTeam(away, title.away)) === index)
	if (matches.length < 2) return rows
	const mine = matches.findIndex(({ home, away }) => sameTeam(home, teams.home) && sameTeam(away, teams.away))
	// What stands before the first match, the competition and the round, is about them all.
	return mine < 0 ? null : [...rows.slice(0, matches[0].at), ...rows.slice(matches[mine].at, matches[mine + 1]?.at)]
}

function squadNames({ players, bench }: Pick<SheetSquad, 'players' | 'bench'> = { players: [], bench: [] }) {
	const names = withoutInitials(inOrder([...players, ...bench]))
	return { players: names.slice(0, players.length), bench: names.slice(players.length) }
}

/** `teams` are the ones already in the form, for a paper about several matches; `file` may say the competition. */
export function readSheet(pages: SheetPage[], teams: Record<Side, string> = { home: '', away: '' }, file = ''): MatchSheet {
	const written = pages.flatMap((page, index) => rowsOf(page, index))
	const all = withoutMenus(written)
	let squads = squadsOf(all)
	if (squads.length < 2 || countOf(squads) < 14) {
		const told = squadsInProse(all)
		if (countOf(told) > countOf(squads)) squads = told
	}
	// The matches of a round, one above another, are what such a paper is about.
	const mine = squads.length > 0 ? all : onlyMatch(written, teams)
	if (!mine) return { home: null, away: null, lone: false, several: true, competition: null, stadium: null, officials: {} }

	const facts = new Facts(withoutMenus(mine))
	const labelled = facts.teams()
	const above = squads.map((squad) => squad.team ?? (squad.top ? facts.teamAbove(squad.top) : null))
	if (above.length === 2 && sameTeam(above[0], above[1])) above.fill(null)
	const title = labelled.home && labelled.away ? { home: labelled.home, away: labelled.away } : facts.title(above)

	const named = (squad: SheetSquad | undefined, name: string | null | undefined): SheetTeam | null =>
		squad || name ? { name: name ? teamOf(name) : null, ...squadNames(squad) } : null
	let [home, away]: (SheetTeam | null)[] = [null, null]
	let lone = false
	if (squads.length === 1) {
		// The sheet of one team, perhaps with the name of the other in its title.
		const isAway = title !== null && sameTeam(above[0], title.away)
		lone = title === null
		home = named(isAway ? undefined : squads[0], title?.home ?? above[0])
		away = named(isAway ? squads[0] : undefined, title?.away)
	} else {
		const swapped = title !== null && (sameTeam(above[0], title.away) || sameTeam(above[1], title.home))
		const [first, second] = swapped ? [1, 0] : [0, 1]
		home = named(squads[first], title?.home ?? above[first])
		away = named(squads[second], title?.away ?? above[second])
	}
	return { home, away, lone, several: false, competition: facts.competition(file), stadium: facts.stadium(home?.name ?? null), officials: facts.officials() }
}
