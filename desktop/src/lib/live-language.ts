/**
 * Added: a guard against the engine guessing the wrong language for a live piece.
 *
 * Live, each piece is transcribed with automatic language detection, so a recording can switch
 * language. On a few seconds of audio the engine sometimes guesses a language nobody speaks
 * (English heard as Greek) and writes nonsense in it. A piece in a language that is neither
 * expected nor already heard is transcribed again in the language heard last; the same new
 * language twice in a row is taken as real, and kept from then on.
 */

/** The language a piece of text is written in (ISO 639-1); null when it is too short to tell. */
export async function detectSpokenLanguage(text: string): Promise<string | null> {
	const sample = text.replace(/\s+/g, ' ').trim()
	if (sample.length < 12) return null
	const { eld } = await import('eld/small')
	const result = eld.detect(sample.slice(0, 1_000))
	return result.language && result.isReliable() ? base(result.language) : null
}

function base(language: string) {
	return language.trim().toLowerCase().split(/[-_]/)[0]
}

export function createLanguageGuard(expected: (string | null | undefined)[]) {
	const trusted = new Set(expected.filter((language): language is string => Boolean(language && language !== 'auto')).map(base))
	const preferred = [...trusted][0] ?? null
	let lastHeard: string | null = null
	let suspect: string | null = null
	return {
		/** The language heard last, if any. */
		lastHeard: () => lastHeard,
		/** null: keep the piece as it is. Otherwise, the language to transcribe it again in. */
		judge(language: string | null): string | null {
			if (!language) return null
			const heard = base(language)
			if (trusted.has(heard) || suspect === heard) {
				trusted.add(heard)
				lastHeard = heard
				suspect = null
				return null
			}
			suspect = heard
			return lastHeard ?? preferred
		},
	}
}
