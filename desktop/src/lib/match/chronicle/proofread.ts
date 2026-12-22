/** Added, for the tests: what no sentence of a chronicle may have, whatever the match. */

const FORBIDDEN: [what: string, pattern: RegExp][] = [
	['a hole', /undefined|\bnull\b|NaN|\[object/u],
	['a slot left open', /[{}[\]<>|‹›~]/u],
	['two spaces', / {2}/u],
	['a space before the punctuation', / [,.;:!?)…]/u],
	['double punctuation', /,[,.;:]|[.:;][,;:]|(?<!\.)\.\.(?!\.)|\( | \)|\(\)/u],
	// "Fez questão de o provar", "depois de o VAR rever" are right.
	[
		'a broken contraction',
		/(?<![\p{L}]|depois )(?:(?:de|em|por) (?:o|a|os|as)(?! \p{L}+r(?!\p{L}))|a (?:o|os|as)|em (?:um|uma)|(?:de|em) (?:ele|ela|este|esta|esse|essa)) /iu,
	],
	['two articles', /(?<!\p{L})(?:o|a|os|as|do|da|dos|das|ao|à|aos|às|no|na|nos|nas|pelo|pela|pelos|pelas) (?:o|os|as) /iu],
	['a small letter after a full stop', /[.!?…] \p{Ll}/u],
	['a word twice', /(?<!\p{L})(\p{L}{2,}) \1(?!\p{L})/u],
	[
		'Brazilian Portuguese',
		/\b(?:time|times|gol|gols|torcida|torcedor(?:es)?|escanteio|goleiro|gramado|zagueiro|atacante|pênalti|pênaltis|esporte|placar|reservas|virada|vestiário|artilheiro|equipe|fato consumado|recepção|registro|planejad[oa]|(?:está|estava|estão|estavam|ia|iam) (?:jogando|ganhando|perdendo|vencendo|atacando))\b/iu,
	],
	[
		'the spelling before 1990',
		/\b(?:acção|acções|recepção|espectadores|espectador|direcção|selecção|eléctric[oa]|óptim[oa]|actual|actuais|objectivo|pára)\b/iu,
	],
	['an exclamation mark', /!/u],
	['a dumb quote', /["“”]/u],
]

export const wordsOf = (text: string) => text.split(/\s+/u).filter(Boolean).length

export const sentencesOf = (text: string) =>
	text
		.split(/(?<=[.!?…])\s+/u)
		.map((sentence) => sentence.trim())
		.filter(Boolean)

/** The faults of a text, in words; none for a clean one. */
export function faultsOf(text: string, { title = false } = {}): string[] {
	const faults = FORBIDDEN.filter(([, pattern]) => pattern.test(text)).map(([what, pattern]) => `${what}: «${pattern.exec(text)?.[0]}» in «${text}»`)
	if (!/^[«\p{Lu}\d]/u.test(text)) faults.push(`no capital at the start of «${text}»`)
	if (title ? /[.,;:]$/u.test(text) : !/[.?…]$/u.test(text)) faults.push(`the end of «${text}»`)
	return faults
}
