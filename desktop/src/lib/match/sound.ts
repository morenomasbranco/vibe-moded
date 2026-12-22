/**
 * Added: how close two names sound in Portuguese. A speech engine writes a foreign name the way it
 * hears it ("Pavlidis" → "Paulides", "Gyökeres" → "Iocares") and may cut one word in two ("bem fica").
 */

const RULES: [RegExp, string][] = [
	// McBurnie, McTominay.
	[/^mc(?=[^aeiou])/g, 'mak'],
	[/ç/g, 's'],
	[/tch|sch|sh|ch/g, 'x'],
	[/ph/g, 'f'],
	[/ck/g, 'k'],
	[/qu(?=[ei])/g, 'k'],
	[/gu(?=[ei])/g, 'g'],
	[/gy/g, 'ji'],
	[/g(?=[eiy])/g, 'j'],
	[/c(?=[eiy])/g, 's'],
	[/[cq]/g, 'k'],
	[/h/g, ''],
	[/y/g, 'i'],
	[/w/g, 'v'],
	[/z/g, 's'],
	[/mm/g, 'm'],
	[/m(?=[^aeiou]|$)/g, 'n'],
	[/(.)\1+/g, '$1'],
	[/^e(?=s[^aeiou])/g, ''],
	[/ng$/g, 'n'],
]

/** A spelling that is the same for words that sound the same; `text` in lower case, words joined. */
export function soundOf(text: string) {
	let sound = text
		.toLowerCase()
		.replace(/ç/g, '\u0001')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/\u0001/g, 'ç') // eslint-disable-line no-control-regex
	sound = sound
		.replace(/ø/g, 'o')
		.replace(/ł/g, 'l')
		.replace(/[đð]/g, 'd')
		.replace(/ı/g, 'i')
		.replace(/ß/g, 's')
		.replace(/æ/g, 'e')
		.replace(/[^a-zç]/g, '')
	for (const [pattern, replacement] of RULES) sound = sound.replace(pattern, replacement)
	return sound
}

const VOWELS = 'aeiou'
const NEAR: Record<string, number> = {}
for (const [pair, cost] of [
	['ie', 0.3], ['ou', 0.3], ['ij', 0.3], ['sx', 0.4], ['jx', 0.4], ['sj', 0.5], ['bv', 0.4], ['vf', 0.4], ['vu', 0.3], ['pb', 0.5],
	['td', 0.5], ['kg', 0.5], ['lr', 0.6], ['mn', 0.3], ['gj', 0.4], ['ul', 0.5],
] as [string, number][]) {
	NEAR[pair] = cost
	NEAR[pair[1] + pair[0]] = cost
} // prettier-ignore

function swapCost(a: string, b: string) {
	if (a === b) return 0
	const near = NEAR[a + b]
	if (near !== undefined) return near
	return VOWELS.includes(a) && VOWELS.includes(b) ? 0.5 : 1
}

function dropCost(letter: string, at: number, length: number) {
	if (VOWELS.includes(letter)) return 0.6
	if (letter === 'j' && at === 0) return 0.5
	return letter === 's' && at === length - 1 ? 0.5 : 1
}

/** How different two sounds are: about 1 for each letter, less for the ones easily confused. Infinity above `limit`. */
export function soundDistance(a: string, b: string, limit: number): number {
	if (a === b) return 0
	if (Math.abs(a.length - b.length) * 0.5 > limit) return Infinity
	let previous = [0]
	for (let j = 1; j <= b.length; j += 1) previous[j] = previous[j - 1] + dropCost(b[j - 1], j - 1, b.length)
	for (let i = 1; i <= a.length; i += 1) {
		const drop = dropCost(a[i - 1], i - 1, a.length)
		const row = [previous[0] + drop]
		let best = row[0]
		for (let j = 1; j <= b.length; j += 1) {
			row[j] = Math.min(previous[j] + drop, row[j - 1] + dropCost(b[j - 1], j - 1, b.length), previous[j - 1] + swapCost(a[i - 1], b[j - 1]))
			if (row[j] < best) best = row[j]
		}
		if (best > limit) return Infinity
		previous = row
	}
	return previous[b.length] <= limit ? previous[b.length] : Infinity
}

/** How different a word may sound and still be a name of this length; short names must be exact. */
export function nameTolerance(length: number) {
	if (length <= 3) return 0
	if (length === 4) return 0.5
	return length === 5 ? 0.8 : length * 0.22
}
