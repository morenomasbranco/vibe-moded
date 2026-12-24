/**
 * A squad as people paste it: one name per line, a comma separated list, a line-up copied from a
 * newspaper ("Benfica (4-3-3): Trubin; Bah, António Silva, Otamendi e Carreras; …") or a table
 * with shirt numbers and positions. What comes out is the names, one each, in the order given.
 */

const POSITIONS = new Set(
	(
		'GR DD DE DC DLD DLE LD LE LIB MD MDC MC MCO MO ME MOC ED EE EXT PL AV AC DEF MED AVA AVC ' +
		'GK CB RB LB RWB LWB CM DM AM CDM CAM RM LM LW RW ST CF SS FW MF DF'
	).split(' '),
)

/** Lines that say what follows, not who plays. */
const HEADING =
	/^(guarda[- ]?redes|defesas?|defesas centrais|laterais|centrais|m[eé]dios?|extremos|avan[cç]ados?|pontas?[- ]de[- ]lan[cç]a|suplentes(?: n[aã]o utilizados)?|titulares|banco|onze(?: inicial)?|plantel|equipa|n[.ºo°]*|nome|jogador(?:es)?|pos(?:i[cç][aã]o)?|nac(?:ionalidade)?|pa[ií]s|idade|no|name|players?|position|nationality|age|goalkeepers?|defenders?|midfielders?|forwards?|substitutes|subs|bench|starting (?:xi|eleven|line-?up)|squad)$/i

/** Lines about someone who does not play. */
const STAFF = /^(treinador(?:a|es)?|t[eé]cnico|adjuntos?|[aá]rbitro|[aá]rbitros|var|coach|manager|referee)\b/i

const hasLetters = (text: string) => /\p{L}{2,}/u.test(text)
const isCapitals = (text: string) => text === text.toUpperCase()

/** Accents and case do not make another player. */
export function nameKey(name: string) {
	return name
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, ' ')
		.trim()
}

const LAST_INITIAL = /(?<=\p{L}{2}.*) (?:\p{Lu}\. ?)+$/u

/** "Trubin A." → "A. Trubin", as live score pages write it. */
export const initialFirst = (name: string) =>
	name.replace(/^(\p{L}[^.,]+?),? ((?:\p{Lu}\. ?)+)[^\p{L}]*$/u, (_, surname: string, initials: string) => `${initials.trim()} ${surname}`)

/** "10. Kökçü - MC" → "Kökçü"; null when there is no name in it. More words than `longest` are a sentence. */
export function playerName(piece: string, longest = 6): string | null {
	const bare = piece.replace(/["“”«»]/g, '').replace(/\s+/g, ' ')
	// "João S.": the dot goes with the letter.
	const initial = /(?<=\p{L}{2}.*) \p{Lu}\.(?=[^\p{L}]*$)/u.test(bare) ? '.' : ''
	let name = bare
		// Shirt numbers, minutes and bullets around the name.
		.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
		.replace(/\s+/g, ' ')
		.trim()
	if (!hasLetters(name) || HEADING.test(name)) return null

	const words = name.split(' ')
	const isCode = (word: string) => POSITIONS.has(word.replace(/[-–—:.]+$/, ''))
	// A code in capitals beside a name that is not: "GR Trubin", "Trubin GR". In a list all in
	// capitals "DE GEA" is a name, and is left alone.
	if (words.length > 1 && isCode(words[0]) && !isCapitals(words.slice(1).join(' '))) words.shift()
	if (words.length > 1 && isCode(words[words.length - 1]) && !isCapitals(words.slice(0, -1).join(' '))) words.pop()
	name = words.join(' ').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '')
	if (!hasLetters(name) || POSITIONS.has(name)) return null
	return words.length > longest ? null : name + initial
}

/**
 * Most of a squad as "Trubin A.": surnames and then the initial, which goes first. A few of them, as in
 * "João S." beside "F. Lemos", are first names and the initial of the surname, and stay.
 */
export function inOrder(names: string[]): string[] {
	return names.filter((name) => LAST_INITIAL.test(name)).length >= names.length / 2 ? names.map(initialFirst) : names
}

export function parseSquad(text: string): string[] {
	const names: string[] = []
	const seen = new Set<string>()
	const add = (piece: string) => {
		const name = playerName(piece)
		const key = name && nameKey(name)
		if (!name || !key || seen.has(key)) return false
		seen.add(key)
		names.push(name)
		return true
	}

	for (const raw of text.split(/\r?\n/)) {
		// Positions, captains, who came on and when: all of it in brackets.
		let line = raw.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[©®]/g, ' ')
		if (STAFF.test(line.trim())) continue
		// "Suplentes: …", "Benfica: …", "GR: Trubin".
		line = line.replace(/^[^:]*:/, '')

		if (line.includes('\t')) {
			// A row of a table: number, name, position, country. The first cell that is a name.
			line.split('\t').some(add)
			continue
		}
		const pieces = line.split(/[,;|/•·]+/)
		for (const piece of pieces) {
			// The last two of a written list are joined by "e": "…, Otamendi e Carreras; …".
			if (pieces.length > 1) piece.split(/\s+(?:e|and)\s+/).forEach(add)
			else add(piece)
		}
	}
	return inOrder(names)
}

export function squadText(players: string[]) {
	return players.join('\n')
}
