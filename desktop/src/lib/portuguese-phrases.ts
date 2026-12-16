/**
 * Added: everyday phrases the free engine gets wrong into Portuguese, word for word instead of
 * what people say: "I'm so sorry" → "Estou muito desculpado", "You're welcome" → "Você é
 * bem-vindo". Each rule is a whole phrase, so nothing else in a sentence changes.
 */

const END = '(?![\\p{L}-])'
const START = '(?<![\\p{L}-])'

/** [what the engine wrote, European Portuguese, Brazilian Portuguese]. */
const PHRASES: [string, string, string][] = [
	// "I'm so sorry", "I'm sorry": an apology, never "desculpado" or "sou arrependido".
	['(?:eu\\s+)?(?:estou|sou)\\s+(?:muito|tão|mesmo)\\s+desculpad[oa]s?', 'peço imensa desculpa', 'peço muitas desculpas'],
	['(?:eu\\s+)?(?:estou|sou)\\s+desculpad[oa]s?', 'peço desculpa', 'peço desculpas'],
	['(?:nós\\s+)?(?:estamos|somos)\\s+(?:muito|tão)\\s+desculpad[oa]s', 'pedimos imensa desculpa', 'pedimos muitas desculpas'],
	['(?:eu\\s+)?sou\\s+(?:muito|tão)\\s+arrependid[oa]', 'lamento imenso', 'sinto muito'],
	// The engine picks "obrigada" at random; without knowing who speaks, the usual form.
	['obrigada(?=\\s*(?:[.,;!?…]|$))', 'obrigado', 'obrigado'],
	['tão\\s+desculpe', 'peço imensa desculpa', 'sinto muito'],
	// "I'm so sorry" as "Eu sinto muito" is Brazilian; Portugal says "lamento muito". Not "sinto muito a falta".
	['(?:eu\\s+)?sinto\\s+muito(?=\\s*(?:[.,;!?…]|$|por\\b|pelo\\b|pela\\b|pelos\\b|pelas\\b|que\\b|mas\\b))', 'lamento muito', ''],
]

/** "You're welcome", said on its own after a thank you. */
const WELCOME = /^(\s*)(?:você\s+é|vocês\s+são|é|são)\s+(?:muito\s+)?bem-vind[oa]s?(\s*[.!]?\s*)$/iu

function withCaseOf(original: string, replacement: string) {
	return /^\p{Lu}/u.test(original) ? replacement.charAt(0).toLocaleUpperCase() + replacement.slice(1) : replacement
}

/** The engine's Portuguese with these phrases said the way people say them, in Portugal or Brazil. */
export function fixPortuguesePhrases(text: string, european: boolean): string {
	let result = text.replace(WELCOME, (_whole, lead: string, end: string) => `${lead}De nada${end.trim() ? end : ''}`)
	for (const [pattern, portugal, brazil] of PHRASES) {
		const replacement = european ? portugal : brazil
		if (!replacement) continue
		result = result.replace(new RegExp(`${START}${pattern}${END}`, 'giu'), (whole) => withCaseOf(whole, replacement))
	}
	return result
}
