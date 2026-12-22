/**
 * Added: the shorthand the rules are written in, over text marked by `names.ts` ("golo do T0, P1").
 * In a rule, `<P>` is a player with the words that may introduce them ("o jovem avançado P1"), `<p>`
 * the same without those words, `<T>` a team, `<of>` de/do/da, `<score>` a result. The numbers of
 * the marks are captured, in order.
 */

const STOP =
	'nao|nem|para|por|pelo|pela|com|sem|e|de|do|da|dos|das|que|em|no|na|nos|nas|a|ao|as|aos|o|os|mas|ou|se|sobre|contra|quando|depois|apos|antes|ate|ja|foi|era|passe|cruzamento|assistencia|centro|erro|defesa|defende|falta'

const SHORT: [RegExp, string][] = [
	[/<P>/g, `(?:(?:o|a|os|as) )?(?:(?!(?:${STOP})\\b)[a-z]+ ){0,3}P(\\d+)`],
	[/<p>/g, '(?:(?:o|a) )?P(\\d+)'],
	[/<T>/g, '(?:(?:o|a|os|as) )?(?:(?:equipa|conjunto|formacao|turma|lado|ataque|jogadores|jogador) (?:do|da|de|dos|das) )?T(\\d+)'],
	[/<of>/g, '(?:de|do|da|dos|das)'],
	[/<to>/g, '(?:para|a|ao|aos)'],
	[/<score>/g, '(?:\\d{1,2}|um|uma)(?:-| a )(?:\\d{1,2}|um|uma)\\b'],
	[/<end>/g, '(?=$|,)'],
]

export function rule(source: string, flags = ''): RegExp {
	// A rule begins at the beginning of a word.
	let expanded = /^\(\?:[a-z]/.test(source) ? `\\b${source}` : source
	for (const [short, long] of SHORT) expanded = expanded.replace(short, long)
	return new RegExp(expanded, flags)
}

/** The first mark a rule captures: the number of the mention. */
export function captured(match: RegExpExecArray | null): number | undefined {
	if (!match) return undefined
	for (let at = 1; at < match.length; at += 1) if (match[at] !== undefined) return Number(match[at])
	return undefined
}

/** The mention found by the first of these rules that matches. */
export function firstMark(text: string, rules: RegExp[]): number | undefined {
	for (const pattern of rules) {
		const mark = captured(pattern.exec(text))
		if (mark !== undefined) return mark
	}
	return undefined
}

/** Players who only receive what is told: "falta sobre P1", "passe de P1", "defesa de P1". */
const NOT_THE_ACTOR =
	/\b(?:(?:passe|cruzamento|centro|assistencia|defesa|corte|falta|marcacao|oposicao|carga|entrada|pressao|erro|nas costas|canto|livre|lancamento|batido|cobrado|marcado|apontado|servido|assistido|substituido|desarmado|travado)(?: [a-z]+){0,2} (?:de|do|da|por|pelo)|sobre|por|pelo|contra|frente a|(?:ganha|ganhou|rouba|roubou|tira|tirou)(?: a bola)? a|para cima d[eoa]|(?:na|a) cara d[eoa]|batido|diante de|perante|com|passa por|a passe de|entre|defende|segura|agarra|encaixa|afasta|corta)(?: o| a)? $/

/** Who is doing something at `at`: the closest player named before it who is not on the receiving end. */
export function actorBefore(text: string, at: number, reach = 70): number | undefined {
	const start = Math.max(0, at - reach)
	const before = text.slice(start, at)
	const marks = [...before.matchAll(/P(\d+)/g)]
	for (let step = marks.length - 1; step >= 0; step -= 1) {
		const place = start + (marks[step].index ?? 0)
		if (!NOT_THE_ACTOR.test(text.slice(Math.max(0, place - 40), place))) return Number(marks[step][1])
	}
	return undefined
}

/** The clause a word is in: what comes before it and after it, up to a comma. */
export function clauseAround(text: string, start: number, end: number) {
	const from = text.lastIndexOf(',', start - 1) + 1
	const to = text.indexOf(',', end)
	return { before: text.slice(from, start).trim(), after: text.slice(end, to < 0 ? text.length : to).trim() }
}
