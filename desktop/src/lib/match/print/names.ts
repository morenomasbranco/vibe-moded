/** Added: the names in a print: people, and the teams they play for. */
import { plainName, teamProfile } from '../teams'
import { bareWord } from './settle'

const SMALL = new Set('de da do dos das di del della van von der den ter ten el al la las los le bin ben e y'.split(' '))

/** Lower case and without accents, for looking for words. */
export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Names whose accent stands on the narrowest letter, where a print of a small screen shows it least,
 * and which are hardly ever written without it.
 */
const ACCENTED = new Set('luis vitor vinicius ilidio patricio diaz rodriguez martinez gutierrez yildiz ilkay italo'.split(' '))

/** "lancu" is Iancu and "IIlia" is Illia: in many letterings a capital i and a small L look the same. */
function straighten(word: string, index: number) {
	const small = SMALL.has(word) && index > 0
	return word
		.replace(/^[Il|]{2}(?=l\p{Ll})/u, 'Il')
		.replace(/^\|/, 'I')
		.replace(/^I[I|](?=\p{Ll})/u, 'Il')
		.replace(/^l(?=\p{Ll})/u, (letter) => (small ? letter : 'I'))
		.replace(/(?<=\p{Ll})[|!]/gu, 'l')
		.replace(/(?<=\p{L})0(?=\p{L}|$)/gu, 'o')
}

/** Joined words, figures, letters of no name here, or a name without its capital. */
function isOdd(word: string, index: number) {
	const bare = bareWord(word)
	if (!bare) return false
	if (/\d|[|!?@#%&+/]|[āēīōūĀĒĪŌŪ]/u.test(bare)) return true
	if (/\p{Ll}\p{Lu}/u.test(bare.replace(/^(?:Mc|Mac|De|Di|La|Le|Van|O['’])(?=\p{Lu})/u, ''))) return true
	if (/^\p{Ll}/u.test(bare) && !(index > 0 && SMALL.has(bare))) return true
	return ACCENTED.has(bare.toLowerCase().replace(/ı/g, 'i')) && !/^Yıldız$/.test(bare)
}

export interface PersonRead {
	name: string
	/** Worth a look by whoever knows the name. */
	doubtful: boolean
}

/** "Tharlley ." → "Tharlley"; null when there is no name in it. */
export function personOf(text: string, doubts: Set<string>): PersonRead | null {
	const words = text
		.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
		.replace(/^[^\p{L}|]+|[^\p{L}.|!0]+$/gu, '')
		.replace(/(?<=\p{L}{3})\.$/u, '')
		.split(/\s+/)
		.filter(Boolean)
	if (words.length === 0 || words.length > 8 || !/\p{L}{2}/u.test(words.join(''))) return null
	const name = words.map(straighten)
	const doubtful = words.some((word) => doubts.has(bareWord(word))) || name.some(isOdd)
	return {
		name: name.map((word, index) => (index === 0 ? word.replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase('pt-PT')) : word)).join(' '),
		doubtful,
	}
}

/** "Brian Araújo, Ricardinho, Dylan Collard": a list as a page writes it. */
export function peopleOf(text: string, doubts: Set<string>): PersonRead[] {
	return (
		text
			// A comma read as a full stop, but not the one of an initial.
			.replace(/(?<=\p{L}{3})\.(?=\s+\p{Lu}\p{Ll})/gu, ',')
			.split(/[,;]/)
			.flatMap((piece) => personOf(piece, doubts) ?? [])
	)
}

/** The two of "José Pereira e André Ferreira". */
export const pairOf = (text: string, doubts: Set<string>) => text.split(/\s+e\s+|[,;/]/).flatMap((piece) => personOf(piece, doubts) ?? [])

export const cleanTeam = (text: string) =>
	text
		.replace(/\s+/g, ' ')
		.replace(/^[^\p{L}\d]+|[^\p{L}\d.)]+$/gu, '')
		.replace(/(?<=\p{L}{4})\.+$/u, '')
		// "AvS": initials are all capitals.
		.replace(/(?<!\p{L})\p{Lu}\p{Ll}\p{Lu}+(?!\p{L})/gu, (initials) => initials.toLocaleUpperCase('pt-PT'))
		.trim()

export function sameTeam(a: string | null | undefined, b: string | null | undefined) {
	if (!a?.trim() || !b?.trim()) return false
	const plain = (name: string) => plainName(teamProfile(cleanTeam(name)).name)
	return plain(a) === plain(b)
}
