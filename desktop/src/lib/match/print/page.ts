/**
 * Added: the page of a match in zerozero.pt: the two teams at the top and, at the side, the ground. The
 * last line-ups of each team, which it shows before the match, are of other matches and are left alone.
 */
import type { MatchOfficials } from '../types'
import { cleanTeam, fold, personOf, sameTeam, type PersonRead } from './names'
import type { Print } from './read'
import { bareWord, type Piece, type Settled } from './settle'

const SEASON = /\s*\b20\d\d\/(?:20)?\d\d\b.*$/
const VERSUS = /^(.+?)\s+vs\.?\s+(.+)$/i
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const middle = ({ y, height }: Piece) => y + height / 2

/** "FC Vizela | vs | Leixões", in the largest letters of the page; after the match, the score is between them. */
function headOf(pieces: Piece[]): { home: string; away: string; at: Piece } | null {
	const between = pieces.filter(({ text }) => /^vs\.?$/i.test(text) || /^\d{1,2}\s*[-–:]\s*\d{1,2}$/.test(text)).sort((a, b) => b.height - a.height)
	for (const at of between) {
		const beside = pieces.filter((piece) => piece !== at && /\p{L}{2}/u.test(piece.text) && Math.abs(middle(piece) - middle(at)) < 0.5 * at.height)
		const left = beside.filter(({ x, width }) => x + width <= at.x + at.height / 2).sort((a, b) => b.x - a.x)[0]
		const right = beside.filter(({ x }) => x >= at.x + at.width - at.height / 2).sort((a, b) => a.x - b.x)[0]
		if (left && right && left.height > 0.7 * at.height && right.height > 0.7 * at.height)
			return { home: cleanTeam(left.text), away: cleanTeam(right.text), at }
	}
	return null
}

/** What stands under a small title of the side panel. */
function under(pieces: Piece[], title: string): string | null {
	for (const label of pieces.filter(({ text }) => fold(text) === title)) {
		const next = pieces
			.filter(
				(piece) =>
					piece.y > middle(label) &&
					piece.y < label.y + 2.6 * label.height &&
					Math.abs(piece.x - label.x) < 1.5 * label.height &&
					/\p{L}{3}/u.test(piece.text),
			)
			.sort((a, b) => a.y - b.y)[0]
		// The menu of the page has the same word, with others beside it.
		const menu = pieces.some((piece) => piece !== label && Math.abs(middle(piece) - middle(label)) < 3 && Math.abs(piece.x - label.x) < 12 * label.height)
		if (next && !menu) return next.text.trim()
	}
	return null
}

/** The coaches, under one title for both teams or a title for each, home on the left. */
function coachesOf(pieces: Piece[], doubts: Set<string>): (PersonRead | null)[] {
	const leftFirst = (a: Piece, b: Piece) => a.x - b.x
	const labels = pieces.filter(({ text }) => /^treinador(?:es|a|as)?$/.test(fold(text))).sort(leftFirst)
	if (labels.length === 0) return [null, null]
	const below = (label: Piece) =>
		pieces.filter((piece) => piece.y > middle(label) && piece.y < label.y + 3 * label.height && personOf(piece.text, doubts)).sort((a, b) => a.y - b.y)
	const level = (a: Piece, b: Piece) => Math.abs(middle(a) - middle(b)) < a.height / 2
	const nearest = (label: Piece) => below(label).find(({ x }) => x > label.x - label.height && x < label.x + 6 * label.height)
	const beside = labels.length === 2 && level(labels[0], labels[1])
	const names = below(labels[0])
	// A pixel higher is still the same line: only left and right say whose each is.
	const found = beside ? labels.map(nearest) : names.filter((piece) => level(piece, names[0])).sort(leftFirst)
	return found.length === 2 ? found.map((piece) => (piece ? personOf(piece.text, doubts) : null)) : [null, null]
}

function dateOf(pieces: Piece[]): string | null {
	const text = pieces.map((piece) => piece.text).join('\n')
	const title = /\((\d\d)-(\d\d)-(20\d\d)\)/.exec(text)
	if (title) return `${title[3]}-${title[2]}-${title[1]}`
	const month = pieces.find((piece) => /^(\p{L}{3})\.? 20\d\d$/iu.test(piece.text))
	const day =
		month && pieces.find(({ text, x, y, height }) => /^\d{1,2}$/.test(text) && y < month.y && month.y - y < 2.5 * height && Math.abs(x - month.x) < 60)
	const number = month ? MONTHS.indexOf(fold(month.text).slice(0, 3)) + 1 : 0
	return month && day && number > 0 ? `${month.text.slice(-4)}-${String(number).padStart(2, '0')}-${day.text.padStart(2, '0')}` : null
}

export function readPage({ pieces, doubts }: Settled): Print | null {
	const stadium = under(pieces, 'estadio')
	const head = headOf(pieces)
	// The title of the window, or the button to bet on it, says the match too.
	const said = pieces.flatMap(
		({ text }) =>
			VERSUS.exec(
				text
					.replace(/^antevisao\s+/i, '')
					.replace(/^antevisão\s+/i, '')
					.replace(/\s*(?:\(\d.*|- .*)$/, ''),
			) ?? [],
	)
	const [, home, away] = head ? ['', head.home, head.away] : said
	if (!home || !away || sameTeam(home, away)) return null
	if (!stadium && !head) return null

	const near = head ? pieces.filter((piece) => Math.abs(middle(piece) - middle(head.at)) < 5 * head.at.height) : pieces
	const league = near
		.find(({ text }) => SEASON.test(text))
		?.text.replace(SEASON, '')
		.trim()
	const round = near.map(({ text }) => /^jornada (\d{1,2})$/.exec(fold(text))?.[1]).find(Boolean)
	const coaches = coachesOf(pieces, doubts)
	const referee = under(pieces, 'arbitro')
	const person = referee ? personOf(referee, doubts) : null
	const officials: MatchOfficials = person ? { referee: person.name } : {}
	const doubtful = [...coaches, person].flatMap((one) => (one?.doubtful ? [one.name] : []))
	const unsure = (text: string) => text.split(' ').some((word) => doubts.has(bareWord(word)))
	if (stadium && unsure(stadium)) doubtful.push(stadium)
	const team = (name: string, coach: PersonRead | null) => ({ name, players: [], bench: [], coach: coach?.name ?? null })
	return {
		home: team(cleanTeam(home), coaches[0]),
		away: team(cleanTeam(away), coaches[1]),
		competition: league ? [league, round && `${Number(round)}.ª jornada`].filter(Boolean).join(', ') : null,
		stadium,
		officials,
		date: dateOf(pieces),
		doubtful,
	}
}
