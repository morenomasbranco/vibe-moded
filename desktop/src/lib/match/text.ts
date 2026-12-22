/**
 * Added: the commentary as the rules read it: lower case, without accents, cut into sentences. A
 * speech engine is not consistent with any of the three, so nothing in this mode depends on them.
 */

const SPECIAL: Record<string, string> = {
	ø: 'o',
	ł: 'l',
	đ: 'd',
	ð: 'd',
	ı: 'i',
	ß: 's',
	æ: 'a',
	œ: 'o',
	þ: 't',
	'’': "'",
	'‘': "'",
	'´': "'",
	'–': '-',
	'—': '-',
	'−': '-',
}
const folded = new Map<string, string>()

function foldCharacter(character: string) {
	let plain = folded.get(character)
	if (plain === undefined) {
		const lower = character.toLowerCase()
		plain = SPECIAL[lower] ?? lower.normalize('NFD').charAt(0)
		if (/\s/u.test(plain)) plain = ' '
		// The length must not change: positions are shared with the words as heard.
		if (plain.length !== 1) plain = character
		folded.set(character, plain)
	}
	return plain
}

/** Lower case and without accents, one character for each of `text`, which must be NFC. */
export function fold(text: string) {
	if (!/[^ -~]/.test(text)) return text.toLowerCase()
	let result = ''
	for (let at = 0; at < text.length; at += 1) result += foldCharacter(text[at])
	return result
}

export interface Word {
	/** As heard. */
	raw: string
	plain: string
	start: number
	end: number
	capital: boolean
}

const WORD = /\d{1,3}(?:[ .\u00a0\u202f]\d{3})+(?!\d)|\d+,\d+(?=\s+mil)|\d+|\p{L}+(?:['’]\p{L}+)*/gu

export function wordsOf(raw: string, plain: string): Word[] {
	const words: Word[] = []
	for (const match of raw.matchAll(WORD)) {
		const start = match.index ?? 0
		const end = start + match[0].length
		const first = raw[start]
		words.push({ raw: match[0], plain: plain.slice(start, end), start, end, capital: first !== first.toLowerCase() })
	}
	return words
}

export interface Sentence {
	raw: string
	plain: string
	/** Where it starts in the line. */
	start: number
	/** Ends in an exclamation, or in a question. */
	exclaimed: boolean
	asked: boolean
	/** The line stops before the sentence does. */
	open: boolean
}

/** "Sr.", "n.º", "St." and an initial do not end a sentence; neither does the dot of "58.432". */
const ABBREVIATION = /(?:^|[^\p{L}])(?:sr|sra|dr|dra|eng|prof|st|sto|sta|vs|\p{L})$/iu

export function sentencesOf(raw: string, plain: string): Sentence[] {
	const sentences: Sentence[] = []
	let start = 0
	const push = (end: number, marks: string, open: boolean) => {
		const text = raw.slice(start, end)
		if (/[\p{L}\d]/u.test(text)) {
			const lead = text.length - text.trimStart().length
			sentences.push({
				raw: (text + marks).trim(),
				plain: plain.slice(start + lead, end).trimEnd(),
				start: start + lead,
				exclaimed: marks.includes('!') && !marks.includes('?'),
				asked: marks.includes('?'),
				open,
			})
		}
	}
	const boundary = /[.!?…;\n]+/gu
	let match: RegExpExecArray | null
	while ((match = boundary.exec(raw))) {
		const at = match.index
		const after = at + match[0].length
		if (match[0] === '.') {
			if (/\d/.test(raw[at - 1] ?? '') && /\d/.test(raw[after] ?? '')) continue
			if (/[º\p{Ll}]/u.test(raw[after] ?? '')) continue
			if (ABBREVIATION.test(raw.slice(Math.max(start, at - 6), at)) && after < raw.length) continue
		}
		push(at, match[0], false)
		start = after
	}
	if (start < raw.length) push(raw.length, '', true)
	return sentences
}
