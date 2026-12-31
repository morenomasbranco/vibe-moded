/**
 * Added: the live commentary of zerozero.live. Before the match it says, one entry above another:
 *
 *   Onze do Lusitânia de Lourosa: Brian Araújo, Ricardinho, …
 *   No banco de suplentes do UD Leiria: Christian Sánchez, Quilma, …
 *   Arsénio Nunes é o capitão do Lusitânia de Lourosa.
 *   Árbitro: Iancu Vasilica / Assistentes: José Pereira e André Ferreira / 4.º árbitro: Carla Pinhão
 *   No VAR e AVAR vão estar Hélder Malheiro e Pedro Sancho, respetivamente.
 */
import type { MatchOfficials, OfficialRole } from '../types'
import { cleanTeam, fold, pairOf, peopleOf, personOf, sameTeam, type PersonRead } from './names'
import type { Print, PrintTeam } from './read'
import type { Piece, Settled } from './settle'

const OF = String.raw`\s+(?:d[aeo]s?|de)\s+`
const COLON = String.raw`\s*[:;]\s*`

/** Where an entry, or a line of one, begins. Tried on the text without accents, which has the same length. */
const STARTS: [RegExp, string][] = [
	[new RegExp(String.raw`^onze(?: inicial| titular)?${OF}([^:;]+)${COLON}`), 'eleven'],
	[new RegExp(String.raw`^(?:no )?banco(?: de suplentes)?${OF}([^:;]+)${COLON}`), 'bench'],
	[new RegExp(String.raw`^suplentes${OF}([^:;]+)${COLON}`), 'bench'],
	[new RegExp(String.raw`^treinadora?(?: principal)?${OF}([^:;]+)${COLON}`), 'coach'],
	[new RegExp(String.raw`^()arbitr[oa](?: principal)?${COLON}`), 'referee'],
	[new RegExp(String.raw`^()(?:arbitros )?assistentes?${COLON}`), 'assistants'],
	[new RegExp(String.raw`^()(?:4|quart[oa])\W{0,3}[ºo°]?\s*arbitr[oa]${COLON}`), 'fourth'],
	[new RegExp(String.raw`^()var${COLON}`), 'var'],
	[new RegExp(String.raw`^()avar${COLON}`), 'avar'],
	[new RegExp(String.raw`^()estadio${COLON}`), 'stadium'],
]
/** The entries that are sentences; the first two groups are who and of which team. */
const COACHED = new RegExp(String.raw`^(.+?) e [oa] treinadora?(?: principal)?${OF}(.+?)\.?$`)
const VIDEO = /^no var(?: e (?:no )?avar)? (?:vao|vai) estar (.+?)(?:,? respetivamente|,? respectivamente)?\.?$/
/** A sentence of the commentary: whatever it says, it is not the rest of the entry above. */
const SENTENCE = / e [oa] capita|^no var\b/

const SCORE = /^\d{1,2}\s*[-–:]\s*\d{1,2}$/
const SEASON = /\b20\d\d\/(?:20)?\d\d\b/

interface Entry {
	kind: string
	/** Of whom, as written. */
	team: string
	text: string
}

/** Pieces side by side make a row. */
export function rowsOf(pieces: Piece[]): Piece[][] {
	const rows: Piece[][] = []
	for (const piece of [...pieces].sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2))) {
		const row = rows[rows.length - 1]
		const beside = row?.[row.length - 1]
		if (beside && Math.abs(beside.y + beside.height / 2 - (piece.y + piece.height / 2)) < 0.4 * Math.min(beside.height, piece.height)) row.push(piece)
		else rows.push([piece])
	}
	return rows.map((row) => row.sort((a, b) => a.x - b.x))
}

/** What the fold of a text took away is at the same place in the text itself. */
const partOf = (text: string, plain: string, part: string) => text.slice(plain.indexOf(part), plain.indexOf(part) + part.length)

const flat = (text: string) => {
	const plain = [...text].map((letter) => fold(letter) || ' ').join('')
	// A letter that folds into two would move the rest: "ß", "æ" stay as they are, so this does not happen.
	return plain.length === text.length ? plain : text.toLowerCase()
}

function startOf(text: string): Entry | null {
	const plain = flat(text)
	for (const [pattern, kind] of STARTS) {
		const match = pattern.exec(plain)
		if (match) return { kind, team: match[1] ? partOf(text, plain, match[1]) : '', text: text.slice(match[0].length) }
	}
	const coached = COACHED.exec(plain)
	if (coached) return { kind: 'coach', team: text.slice(plain.lastIndexOf(coached[2])), text: text.slice(0, coached[1].length) }
	const video = VIDEO.exec(plain)
	if (video) return { kind: /\bavar\b/.test(plain) ? 'video' : 'var', team: '', text: partOf(text, plain, video[1]) }
	return SENTENCE.test(plain) ? { kind: 'other', team: '', text: '' } : null
}

/** The entries of the column of text, each with the lines it goes on in. */
function entriesOf(pieces: Piece[]): { entries: Entry[]; top: number } {
	const starts = pieces.filter(({ text }) => startOf(text))
	if (starts.length === 0) return { entries: [], top: 0 }
	const size = starts.map(({ height }) => height).sort((a, b) => a - b)[Math.floor(starts.length / 2)]
	const column = Math.min(...starts.map(({ x }) => x))
	const entries: Entry[] = []
	let below = -Infinity
	for (const row of rowsOf(pieces)) {
		// Not the drawings before the text, nor the buttons after it.
		const first = row.findIndex(({ x }) => Math.abs(x - column) < size)
		if (first < 0) continue
		const mine = row.slice(first).filter((piece, index, line) => index === 0 || piece.x - (line[index - 1].x + line[index - 1].width) < 2 * size)
		const text = mine.map((piece) => piece.text).join(' ')
		const { y, height } = mine[0]
		const start = startOf(text)
		if (start) entries.push(start)
		// Lines of one entry follow each other closely.
		else if (entries.length > 0 && y - below < 0.6 * size) entries[entries.length - 1].text += ` ${text}`
		else if (entries.length > 0) entries.push({ kind: 'other', team: '', text: '' })
		below = y + height
	}
	return { entries, top: Math.min(...starts.map(({ y }) => y)) }
}

/** How much of "LFCL" is in the initials of "Lusitânia de Lourosa", in order, from 0 to 1. */
function fits(short: string, team: string) {
	const letters = fold(short).replace(/[^a-z]/g, '')
	const initials = team
		.split(/\s+/)
		.filter((word) => !/^(?:de|da|do|dos|das|e)$/.test(fold(word)))
		.map((word) => (word === word.toUpperCase() ? fold(word) : fold(word)[0]))
		.join('')
	const start = fold(team.split(/\s+/).pop() ?? '').slice(0, 3)
	const shared = (name: string) => {
		let at = 0
		for (const letter of letters) if (letter === name[at]) at += 1
		return name && letters ? at / Math.max(name.length, letters.length) : 0
	}
	return Math.max(shared(initials), shared(start))
}

/** The names of both teams beside the score, shortened: home on the left. */
function headOf(rows: Piece[][], top: number): { home: string; away: string } | null {
	const above = rows.flat().filter(({ y }) => y < top)
	const score = above.filter(({ text }) => SCORE.test(text.trim())).sort((a, b) => b.height - a.height)[0]
	if (!score) return null
	const beside = above.filter((piece) => /\p{L}{2}/u.test(piece.text) && Math.abs(piece.y - score.y) < score.height && piece.height < 1.6 * score.height)
	const left = beside.filter(({ x }) => x < score.x).sort((a, b) => b.x - a.x)[0]
	const right = beside.filter(({ x }) => x > score.x).sort((a, b) => a.x - b.x)[0]
	return left && right ? { home: left.text, away: right.text } : null
}

export function readLive({ pieces, doubts }: Settled): Print | null {
	const { entries, top } = entriesOf(pieces)
	if (!entries.some(({ kind }) => kind !== 'other')) return null

	const doubtful: string[] = []
	const keep = (people: PersonRead[]) =>
		people.map((person) => {
			if (person.doubtful && !doubtful.includes(person.name)) doubtful.push(person.name)
			return person.name
		})
	const teams: PrintTeam[] = []
	const teamOf = (written: string) => {
		const name = cleanTeam(written)
		let team = teams.find((other) => sameTeam(other.name, name))
		if (!team) teams.push((team = { name, players: [], bench: [], coach: null }))
		return team
	}
	const officials: MatchOfficials = {}
	const appoint = (role: OfficialRole, person: PersonRead | null | undefined) => {
		if (person && !officials[role]) officials[role] = keep([person])[0]
	}
	let stadium: string | null = null

	for (const { kind, team, text } of entries) {
		if (kind === 'eleven') teamOf(team).players = keep(peopleOf(text, doubts))
		else if (kind === 'bench') teamOf(team).bench = keep(peopleOf(text, doubts))
		else if (kind === 'coach') teamOf(team).coach = keep(peopleOf(text, doubts))[0] ?? null
		else if (kind === 'assistants') {
			const [first, second] = pairOf(text, doubts)
			appoint('assistant1', first)
			appoint('assistant2', second)
		} else if (kind === 'video') {
			const [first, second] = pairOf(text, doubts)
			appoint('var', first)
			appoint('avar', second)
		} else if (kind === 'stadium') stadium ??= cleanTeam(text) || null
		else if (kind !== 'other') appoint(kind as OfficialRole, personOf(text, doubts))
	}

	const rows = rowsOf(pieces)
	let [home, away]: (PrintTeam | null)[] = [teams[0] ?? null, teams[1] ?? null]
	const head = headOf(rows, top)
	// The entries are not always in the order of the scoreboard.
	if (head && home) {
		const straight = fits(head.home, home.name) + (away ? fits(head.away, away.name) : 0)
		const crossed = fits(head.away, home.name) + (away ? fits(head.home, away.name) : 0)
		if (crossed > straight + 0.2) [home, away] = [away, home]
	}
	const above = pieces.filter(({ y }) => y < top)
	const competition = above.find(({ text }) => SEASON.test(text))?.text
	return {
		home,
		away,
		competition: competition ? competition.replace(SEASON, '').replace(/\s+/g, ' ').trim() || null : null,
		stadium,
		officials,
		date: /\b(20\d\d-[01]\d-[0-3]\d)/.exec(above.map(({ text }) => text).join('\n'))?.[1] ?? null,
		doubtful,
	}
}
