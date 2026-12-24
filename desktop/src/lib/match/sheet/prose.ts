/**
 * Added: line-ups written without shirt numbers: one name under another, or as newspapers do,
 * "Benfica (4-3-3): Trubin; Bah, António Silva, Otamendi e Carreras; …  Suplentes: …".
 */
import { parseSquad } from '../squad'
import { isPersonName, partsOf, type LabelKey } from './labels'
import type { Row } from './layout'
import { isKnownTeam, properName, teamOf } from './names'
import type { SheetSquad } from './players'

const FORMATION = /\s*\(?\b\d(?:-\d){2,4}\b\)?\s*/
const ENDS_IT = new Set<LabelKey>([
	'other',
	'events',
	'referee',
	'assistants',
	'assistant1',
	'assistant2',
	'fourth',
	'var',
	'avar',
	'competition',
	'round',
	'stadium',
])

interface Written {
	team: string | null
	players: string
	bench: string
}

function read(rows: Row[]): SheetSquad[] {
	const teams: Written[] = []
	let role: 'players' | 'bench' | null = null
	const begin = (team: string | null) => {
		const last = teams[teams.length - 1]
		if (last && !last.players && !last.bench) last.team = team ?? last.team
		else if (!last || team === null || last.team !== team) teams.push({ team, players: '', bench: '' })
		role = 'players'
	}
	const write = (text: string) => {
		const team = teams[teams.length - 1]
		if (!role || !team || !text) return
		const listed = /[,;]/.test(text) || /[,;]/.test(team[role])
		if (!listed && !isPersonName(text)) role = null
		// A list goes on in the next line, in the middle of a name if need be.
		else team[role] += `${listed ? ' ' : '\n'}${text}`
	}
	for (const row of rows) {
		for (const { label, text } of partsOf(row)) {
			if (label === 'starters') {
				const last = teams[teams.length - 1]
				if (!last || last.bench || last.players) begin(null)
				role = 'players'
				write(text)
			} else if (label === 'bench') {
				if (teams.length === 0) begin(null)
				role = 'bench'
				write(text)
			} else if (label === 'team' || label === 'home' || label === 'away') {
				if (text) begin(teamOf(text))
			} else if (label && ENDS_IT.has(label)) role = null
			else {
				const named = /^(.{2,60}?)\s*:\s*(.*)$/.exec(text.replace(FORMATION, ' ').trim())
				if (named && isKnownTeam(named[1])) {
					begin(teamOf(named[1]))
					write(named[2])
				} else if (isKnownTeam(text.replace(FORMATION, ' ')) && !/[,;]/.test(text)) begin(teamOf(text.replace(FORMATION, ' ')))
				else write(text)
			}
		}
	}
	const names = (text: string) => parseSquad(text.replace(/\.\s*$/, '')).map(properName)
	return teams
		.map(({ team, players, bench }) => ({ team, players: names(players), bench: names(bench), top: null }))
		.filter(({ players, bench }) => players.length + bench.length >= 7)
		.slice(0, 2)
}

export const countOf = (squads: SheetSquad[]) => squads.reduce((sum, { players, bench }) => sum + players.length + bench.length, 0)

/** Read down the whole page, and down its left and right halves; the fuller of the two stands. */
export function squadsInProse(rows: Row[]): SheetSquad[] {
	const right = Math.max(0, ...rows.flatMap(({ cells }) => cells.map(({ x1 }) => x1)))
	const left = Math.min(right, ...rows.flatMap(({ cells }) => cells.map(({ x0 }) => x0)))
	const half = (left + right) / 2
	const side = (first: boolean) =>
		rows.map((row) => ({ ...row, cells: row.cells.filter((cell) => cell.x0 < half - 2 * cell.size === first) })).filter(({ cells }) => cells.length > 0)
	const [whole, halves] = [read(rows), [...read(side(true)), ...read(side(false))].slice(0, 2)]
	const complete = (squads: SheetSquad[]) => squads.filter(({ players }) => players.length >= 7 && players.length <= 30).length
	return complete(halves) > complete(whole) || (complete(halves) === complete(whole) && countOf(halves) > countOf(whole)) ? halves : whole
}
