/** Small, fast and the same on every machine: what makes a chronicle read the same when reopened. */
export function hashText(text: string) {
	let hash = 0x811c9dc5
	for (let at = 0; at < text.length; at++) hash = Math.imul(hash ^ text.charCodeAt(at), 0x01000193)
	return mix(hash)
}

/** Stirs the bits, so that neighbouring seeds do not give neighbouring choices. */
export function mix(value: number) {
	let hash = value | 0
	hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
	hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b)
	return (hash ^ (hash >>> 16)) >>> 0
}

export const combine = (a: number, b: number) => mix(Math.imul(a, 0x9e3779b1) ^ b)

/** The items in an order that depends only on `key` and on each of them: leaving one out moves no other. */
export function shuffled<T>(items: readonly T[], key: number, text: (item: T) => string): T[] {
	return items
		.map((item) => ({ item, rank: combine(key, hashText(text(item))) }))
		.sort((a, b) => a.rank - b.rank)
		.map(({ item }) => item)
}
