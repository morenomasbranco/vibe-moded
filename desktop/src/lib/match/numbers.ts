/** Added: numbers as a commentator says them: "vinte e três", "um a zero", "41 mil", "58 432". */

const VALUES: Record<string, number> = {
	zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9,
	dez: 10, onze: 11, doze: 12, treze: 13, catorze: 14, quatorze: 14, quinze: 15, dezasseis: 16, dezesseis: 16, dezassete: 17,
	dezessete: 17, dezoito: 18, dezanove: 19, dezenove: 19,
	vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90,
	cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400,
	quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800,
	oitocentas: 800, novecentos: 900, novecentas: 900,
} // prettier-ignore

export interface SpokenNumber {
	value: number
	/** How many words it took. */
	length: number
}

function digits(word: string): number | null {
	if (/^\d+$/.test(word)) return Number(word)
	if (/^\d{1,3}(?:\D\d{3})+$/.test(word)) return Number(word.replace(/\D/g, ''))
	if (/^\d+,\d+$/.test(word)) return Number(word.replace(',', '.'))
	return null
}

/** The number that starts at a word, in digits or written out; words are lower case, without accents. */
export function numberAt(words: string[], at: number): SpokenNumber | null {
	let total = 0
	let group = 0
	let used = 0
	/** The next word must be worth less than this: "vinte" takes a unit, "três" takes nothing. */
	let below = 1000
	let position = at
	while (position < words.length) {
		let step = position
		if (used > 0 && words[step] === 'e') step += 1
		const word = words[step]
		if (word === undefined) break
		const figure = digits(word)
		if (word === 'mil') {
			// "e mil" is another number, and so is "mil mil".
			if (step !== position || total > 0) break
			total = Math.round((used > 0 ? group : 1) * 1000)
			group = 0
			below = 1000
		} else if (figure !== null) {
			if (used > 0 && !(total > 0 && group === 0 && figure < 1000)) break
			group = figure
			below = 0
		} else {
			const value = Object.prototype.hasOwnProperty.call(VALUES, word) ? VALUES[word] : undefined
			if (value === undefined || value >= below || below === 0) break
			group += value
			below = value >= 100 ? 100 : value >= 20 ? 10 : 0
		}
		position = step + 1
		used = position - at
		if (below === 0 && words[position] !== 'mil') break
	}
	return used > 0 ? { value: total + group, length: used } : null
}

/** "vinte e três" → 23, "41 mil" → 41000; null when `text` is not just a number. */
export function spokenNumber(text: string): number | null {
	const words = text
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim()
		.replace(/(\d)[ .\u00a0](?=\d{3}(?!\d))/g, '$1')
		.split(/\s+/)
	const number = numberAt(words, 0)
	return number && number.length === words.length ? number.value : null
}
