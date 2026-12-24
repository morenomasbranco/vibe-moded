/** Added: names as a match sheet writes them, turned into names as a newsroom writes them. */
import { initialFirst, playerName } from '../squad'
import { plainName, teamProfile } from '../teams'
import { fold } from './layout'

const SMALL = new Set('de da do dos das e van von der den del dela della la los y bin ibn al el'.split(' '))
const isCapitals = (word: string) => word.length > 1 && word === word.toLocaleUpperCase('pt-PT') && /\p{Lu}{2}/u.test(word)

/** "ZAÏRE-EMERY" → "Zaïre-Emery", "D'AMBROSIO" → "D'Ambrosio", "MCTOMINAY" → "McTominay". */
function lowerWord(word: string) {
	const lower = word.toLocaleLowerCase('pt-PT')
	return lower
		.replace(/(^|[-'’.])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toLocaleUpperCase('pt-PT'))
		.replace(/^Mc(\p{L}{3,})/u, (_, rest: string) => `Mc${rest[0].toLocaleUpperCase('pt-PT')}${rest.slice(1)}`)
}

const lowerWords = (words: string[]) =>
	words.map((word, index) => (index > 0 && index < words.length - 1 && SMALL.has(fold(word)) ? word.toLocaleLowerCase('pt-PT') : lowerWord(word)))

/** "DONNARUMMA Gianluigi", "Donnarumma, Gianluigi" and "GIANLUIGI DONNARUMMA" → "Gianluigi Donnarumma". */
export function properName(text: string): string {
	const name = text.replace(/\s+/g, ' ').trim()
	const comma = /^([^,]+), ?([^,]+)$/.exec(name)
	if (comma && comma[1].split(' ').length <= 3 && comma[2].split(' ').length <= 3) return properName(`${comma[2]} ${comma[1]}`)
	const words = name.split(' ')
	const capitals = words.map((word) => isCapitals(word) || (/^\p{Lu}\.?$/u.test(word) && words.length === 1))
	if (!capitals.some(Boolean) || !words.some((word, index) => capitals[index] && word.replace(/[^\p{L}]/gu, '').length > 2)) return name
	const mixed = words.findIndex((word, index) => !capitals[index] && /\p{Ll}/u.test(word) && !SMALL.has(word))
	if (mixed === -1) return lowerWords(words).join(' ')
	// The surname in capitals, then the first name.
	const surname = (word: string) => (SMALL.has(fold(word)) ? word.toLocaleLowerCase('pt-PT') : lowerWord(word))
	if (capitals[0]) return [...words.slice(mixed), ...words.slice(0, mixed).map(surname)].join(' ')
	return words.map((word, index) => (capitals[index] ? surname(word) : word)).join(' ')
}

/** "Trubin (GR)", "10. KÖKÇÜ - MC", "(C) Otamendi" → the name; null when there is none. */
export function playerOf(text: string): string | null {
	const bare = text
		.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
		// The captain, or the goalkeeper, by a letter after the name.
		.replace(/\s+(?:C|c|K|T|S|GK|GR|CAP|Cap\.?|VC|U21|U23)\s*$/u, '')
		.replace(/\s+/g, ' ')
		.trim()
	// "Gustavo…" is a name cut short, under a little shirt.
	if (!/^[\p{L}'’]/u.test(bare) || /[\d:;!?@%&_=/…]|\.\.\./.test(bare)) return null
	// Beside a shirt number, all the names somebody has are still a name.
	const name = playerName(bare, 10)
	return name && /\p{Lu}/u.test(name) ? properName(name) : null
}

/** "João Pinheiro (AF Braga)", "KOVÁCS István (ROU)", "Luís Godinho - AF Évora" → the name. */
export function officialOf(text: string): string {
	return properName(
		initialFirst(
			text
				.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
				.replace(/\s*(?:[-–,/|]\s*)?\b(?:A\.? ?F\.?|Associação de Futebol)\s+(?:d[aeo]\s+)?\p{Lu}.*$/u, '')
				.replace(/\s*[-–,/|]\s*(?:[A-Z]{3}|internacional|C\d.*)\s*$/u, '')
				.replace(/^[^\p{L}]+|[^\p{L}.]+$/gu, '')
				.trim(),
		),
	)
}

const COMPANY = /[\s,–-]*(?:futebol[\s,–-]*)?\b(?:s\.? ?a\.? ?d\.?|sduq|lda\.?|unipessoal)[\s.,]*(?:lda\.?)?\s*$/i

/** How FIFA and UEFA write the countries that a map calls otherwise. */
const COUNTRIES: Record<string, string> = {
	england: 'Inglaterra',
	scotland: 'Escócia',
	wales: 'País de Gales',
	'northern ireland': 'Irlanda do Norte',
	'republic of ireland': 'República da Irlanda',
	'korea republic': 'Coreia do Sul',
	'korea dpr': 'Coreia do Norte',
	'ir iran': 'Irão',
	'china pr': 'China',
	usa: 'Estados Unidos',
	'united states': 'Estados Unidos',
	turkey: 'Turquia',
	'cote divoire': 'Costa do Marfim',
	'congo dr': 'RD Congo',
	'cape verde': 'Cabo Verde',
	netherlands: 'Países Baixos',
}
let countries: Map<string, string> | null = null

/** "Spain" → "Espanha"; null for what is no country. */
function countryOf(name: string): string | null {
	const plain = plainName(name)
	if (COUNTRIES[plain]) return COUNTRIES[plain]
	if (!countries) {
		countries = new Map()
		const [english, portuguese] = ['en', 'pt-PT'].map((language) => new Intl.DisplayNames([language], { type: 'region', fallback: 'none' }))
		const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
		for (const first of letters) {
			for (const second of letters) {
				const [from, to] = [english.of(first + second), portuguese.of(first + second)]
				if (from && to) countries.set(plainName(from), to)
			}
		}
	}
	return countries.get(plain) ?? null
}

export function bareTeam(text: string) {
	const name = text
		.replace(/\((?:[\d\s-]+|[A-Z]{2,3})\)|\[[^\]]*\]/g, ' ')
		.replace(/\s+/g, ' ')
		.replace(/^[\s:.,–-]+|[\s:,–-]+$/g, '')
		.trim()
	// "AVS Futebol SAD" is all of a name; "Sport Lisboa e Benfica – Futebol, SAD" is a name and a company.
	return teamProfile(name).known ? name : (countryOf(name) ?? (name.replace(COMPANY, '').trim() || name))
}

export const isKnownTeam = (text: string) => {
	const name = bareTeam(text)
	return name.length > 2 && name.length < 60 && teamProfile(name).known
}

/** As a newsroom calls it: "Benfica" for "SPORT LISBOA E BENFICA - FUTEBOL, SAD". */
export function teamOf(text: string): string {
	const name = bareTeam(text)
	const profile = teamProfile(name)
	if (profile.known) return profile.name
	const words = name.split(' ')
	if (!words.every((word) => !/\p{Ll}/u.test(word))) return name
	return words
		.map((word, index) => {
			const plain = fold(word)
			if (index > 0 && /^(?:de|da|do|dos|das|e)$/.test(plain)) return plain
			// "CD", "GDR", "SC": initials stay as they are.
			return word.length <= 3 || !/[aeiou]/.test(plain) ? word : lowerWord(word)
		})
		.join(' ')
}

/** "A. Trubin" is Trubin and "João S." is João, unless the team has another. */
export function withoutInitials(names: string[]): string[] {
	const bare = (name: string) => name.replace(/^(?:\p{Lu}\. ?)+(?=\p{L}{2})/u, '').replace(/(?<=\p{L}{2}.*) (?:\p{Lu}\. ?)+$/u, '')
	const last = (name: string) => plainName(bare(name)).split(' ').pop()
	return names.map((name) => (names.filter((other) => last(other) === last(name)).length === 1 ? bare(name) : name))
}

export function sameTeam(a: string | null | undefined, b: string | null | undefined) {
	if (!a?.trim() || !b?.trim()) return false
	const plain = (name: string) => plainName(teamProfile(bareTeam(name)).name)
	return plain(a) === plain(b)
}
