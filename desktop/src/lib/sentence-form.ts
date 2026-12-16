/**
 * Added: the free engine translates sentences, and a live piece is cut wherever the speaker
 * paused: "i'm so sorry" comes out "Eu sinto muito", "I'm so sorry." comes out "Peço imensa
 * desculpa.". Each text is sent as a sentence (capital letter, final stop, English "I"), and
 * the stop added is taken off the translation again.
 */

const ENDS_SENTENCE = /[.!?…:;。！？]["'”’»)\]]*$/u
/** English "i", "i'm", "i've", "i'll", "i'd" said lowercase. */
const ENGLISH_I = /(?<![\p{L}\p{N}'’-])i(?=['’](?:m|ve|ll|d)(?![\p{L}])|(?![\p{L}\p{N}'’-]))/gu

/**
 * English said in a way the engine misreads, as it reads well: "So sorry" comes out "Tão triste",
 * "I'm so sorry" comes out "Peço imensa desculpa".
 */
const ENGLISH: [RegExp, string][] = [
	[/^((?:oh|ah|gosh),?\s+)?(so|really|very|truly|terribly|awfully)\s+sorry(?![\p{L}])/iu, "$1I'm $2 sorry"],
	[/(?<![\p{L}])(so|really|very),\s+\1\s+sorry(?![\p{L}])/iu, '$1 sorry'],
	[/^sorry(?=\s*[!.]?\s*$)/iu, "I'm sorry"],
	[/(?<![\p{L}])(?:I'm\s+|I\s+am\s+)?sorry\s+for\s+being\s+late(?![\p{L}])/iu, "I'm sorry I'm late"],
]

export interface SentenceForm {
	/** What to send to the engine. */
	sentence: string
	/** The translation, shaped like the original text again. */
	restore(translation: string): string
}

export function asSentence(text: string, source: string): SentenceForm {
	const [, lead, body, trail] = /^(\s*)([\s\S]*?)(\s*)$/u.exec(text) ?? ['', '', text, '']
	if (!/\p{L}/u.test(body)) return { sentence: text, restore: (translation) => translation }
	let sentence = body
	if (source === 'en') {
		sentence = sentence.replace(ENGLISH_I, 'I')
		for (const [pattern, replacement] of ENGLISH) sentence = sentence.replace(pattern, replacement)
	}
	sentence = sentence.charAt(0).toLocaleUpperCase() + sentence.slice(1)
	const ended = ENDS_SENTENCE.test(body)
	if (!ended) sentence += '.'
	return {
		sentence,
		restore(translation) {
			// The engine sometimes says a one-word sentence twice: "Obrigado. Obrigado."
			let shaped = translation.trim().replace(/^(.+?[.!?…])\s+\1$/u, '$1')
			// The stop we added, not one the engine chose ("?" stays, "..." stays).
			if (!ended && /[^.]\.$/u.test(shaped)) shaped = shaped.slice(0, -1)
			return lead + shaped + trail
		},
	}
}
