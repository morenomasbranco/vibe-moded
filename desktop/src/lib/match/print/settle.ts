/**
 * Added: one text out of the several readings of a line, word by word, keeping in mind the words that
 * are not sure: the ones the readings do not agree on, or with a letter that was hard to make out.
 */
import type { Reading, TextLine } from './picture'

/** Some text of a print, and where it stands in it. */
export interface Piece {
	text: string
	x: number
	y: number
	width: number
	height: number
}

export interface Settled {
	/** From top to bottom, and from left to right in a row. */
	pieces: Piece[]
	/** The words that may be wrong, without the punctuation around them. */
	doubts: Set<string>
}

/** Below this a letter is a guess. */
const SURE = 70

interface Word {
	text: string
	sure: number
}

export const bareWord = (word: string) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')

function wordsOf({ text, sure }: Reading): Word[] {
	const words: Word[] = []
	let word: Word | null = null
	for (let at = 0; at < text.length; at += 1) {
		const letter = text[at]
		if (/\s/.test(letter)) {
			word = null
			continue
		}
		// "Araújo,Ricardinho": the space after a comma is easily lost.
		if (word && /\p{L}/u.test(letter) && /[,;:]$/.test(word.text)) word = null
		if (!word) {
			word = { text: '', sure: 100 }
			words.push(word)
		}
		word.text += letter
		if (/\p{L}/u.test(letter)) word.sure = Math.min(word.sure, sure[at] ?? 100)
	}
	return words
}

/** The word most readings have there; the surest one when they all differ. */
function choose(words: Word[]): Word & { agreed: boolean } {
	const same = (word: Word) => words.filter((other) => bareWord(other.text) === bareWord(word.text))
	const best = words.reduce((one, other) => {
		const [ones, others] = [same(one).length, same(other).length]
		return others > ones || (others === ones && other.sure > one.sure) ? other : one
	})
	return { text: best.text, sure: Math.max(...same(best).map(({ sure }) => sure)), agreed: same(best).length === words.length }
}

function settleLine(line: TextLine): (Word & { agreed: boolean })[] {
	const readings = line.readings.map(wordsOf).filter((words) => words.length > 0)
	if (readings.length === 0) return []
	const alike = (words: Word[]) => readings.filter((other) => other.length === words.length)
	const sure = (words: Word[]) => words.reduce((sum, word) => sum + word.sure, 0) / words.length
	const best = readings.reduce((one, other) => {
		const more = alike(other).length - alike(one).length
		return more > 0 || (more === 0 && sure(other) > sure(one)) ? other : one
	})
	const together = alike(best)
	const others = readings.filter((words) => !together.includes(words)).map((words) => new Set(words.map(({ text }) => bareWord(text))))
	return best.map((_, index) => {
		const word = choose(together.map((words) => words[index]))
		// A reading that joined two words, or lost one, still tells about the rest.
		return { ...word, agreed: word.agreed && (together.length > 1 || others.length === 0) && others.every((words) => words.has(bareWord(word.text))) }
	})
}

export function settle(lines: TextLine[]): Settled {
	const doubts = new Set<string>()
	const certain = new Set<string>()
	const pieces: Piece[] = []
	for (const line of lines) {
		const words = settleLine(line)
		if (words.length === 0) continue
		for (const { text, sure, agreed } of words) (agreed && sure >= SURE ? certain : doubts).add(bareWord(text))
		const { x, y, width, height } = line
		pieces.push({ text: words.map(({ text }) => text).join(' '), x, y, width, height })
	}
	// The same word read well elsewhere in the print, as the captain's name is: it is the word.
	for (const word of certain) doubts.delete(word)
	doubts.delete('')
	return { pieces, doubts }
}
