/** Added: the course of the match in one marked sentence: the whistles, the minutes said, the time added. */
import { soundDistance, soundOf } from './sound'

export type CourseKind = 'kickoff' | 'halftime' | 'secondHalf' | 'extraTime' | 'extraStart' | 'extraHalf' | 'extraSecond' | 'shootout' | 'decided' | 'fulltime'

export interface CourseCue {
	type: 'course'
	kind: CourseKind
	/** 3 for the referee's whistle, 2 for words as plain as that, 1 for words that need the clock to agree. */
	weight: 1 | 2 | 3
}

export interface MinuteCue {
	type: 'minute'
	minute: number
	added: number | null
	half: 'first' | 'second' | 'extra' | null
	/** 2: "estamos com 23 minutos"; 1: "aos 23 minutos", which may be about something else. */
	weight: 0 | 1 | 2
}

export interface AddedCue {
	type: 'added'
	count: number
	weight: 1 | 2
}

export type ClockCue = CourseCue | MinuteCue | AddedCue

// ── The whistles ──────────────────────────────────────────────────────────────

const GAME = '(?:o jogo|a partida|o encontro|o desafio|o classico|o derbi|o derby|a final|o duelo|a contenda)'
const OF_GAME = '(?:do jogo|da partida|do encontro|do desafio|do classico|do derbi|do derby|da final|do duelo)'
const BEGINS =
	'(?:comeca|comecou|arranca|arrancou|inicia-se|iniciou-se|tem inicio|teve inicio|principia|recomeca|recomecou|ai vem|ai esta|ja se joga|joga-se|ja rola|em marcha|esta em (?:jogo|andamento|curso|marcha|movimento))'
const WHISTLE = '(?:apita|apitou|apito|soa o apito|apito do arbitro|ordem do arbitro)(?: [a-zNPT0-9]+){0,7}'
const FEW = '(?: [a-zT0-9]+){0,3}?'
const EXTRA = '(?:do prolongamento|do tempo extra)'

const PHASES: [CourseKind, 1 | 2, RegExp][] = (
	[
		['extraSecond', 2, `\\b${BEGINS}${FEW} (?:a )?(?:segunda|2a) parte ${EXTRA}|\\b(?:segunda|2a) parte ${EXTRA} (?:em (?:jogo|andamento|marcha)|a rolar)`],
		['extraHalf', 2, `\\b(?:fim|final|termina|terminou|intervalo)(?: d?a primeira parte)? ${EXTRA}`],
		['extraStart', 2, `\\b${BEGINS}${FEW} (?:o prolongamento|a primeira parte ${EXTRA})|\\bprolongamento em (?:jogo|andamento|marcha)`],
		['extraTime', 2, '\\b(?:vamos|vai haver|ha|havera|segue-se|teremos|temos|seguimos|vai-se|vamos ter|seguem|seguem-se|vai ser preciso|vai ser necessario|jogo segue|tudo)(?: [a-z]+){0,3} prolongamento\\b|^prolongamento\\b|^e prolongamento\\b'],
		['shootout', 2, '\\b(?:vamos|vai|vao|seguem-se|segue|decide-se|decidid[oa]|decidir-se|tudo|comecam?|arrancam?|chega a hora|e a hora|teremos|temos)(?: [a-z]+){0,5} (?:grandes penalidades|penaltis|pontapes da marca)\\b|\\b(?:desempate|lotaria|decisao) (?:por|d[ao]s|nas|nos|atraves d[aeo]s?) (?:grandes penalidades|penaltis|pontapes)'],
		['secondHalf', 2, `\\b${BEGINS}${FEW} (?:a |para a |com a )?(?:segunda|2a) (?:parte|metade)\\b|\\b${BEGINS}${FEW} (?:o segundo tempo|a etapa complementar)|\\b(?:segunda|2a) (?:parte|metade) (?:em (?:jogo|andamento|curso|marcha|movimento)|a rolar|ja (?:rola|se joga))|${WHISTLE} (?:para )?(?:a |o inicio da |o arranque da |o recomeco)?(?:segunda parte|segundo tempo|recomeco)`],
		['secondHalf', 1, `\\b(?:recomeca|recomecou|reinicia-se|reatad[oa]|esta de volta|ja recomecou)(?: ${GAME})?\\b|\\bem mais (?:a )?segunda parte`],
		['halftime', 2, `\\b${WHISTLE} (?:para |e |e o |o )?(?:o )?(?:intervalo|descanso)\\b|\\b(?:fim|final|termina|terminou|terminada|acaba|acabou|chega ao fim|esta terminada)(?: d?a)? primeira (?:parte|metade)\\b|\\b(?:chega|chegou) (?:o |ao )?(?:intervalo|descanso)|\\bchegamos (?:assim |entao )?ao intervalo|\\b(?:recolhem|vao|seguem|caminho)(?: [a-z]+){0,2} (?:aos|para os|dos) balnearios|${WHISTLE} (?:para )?(?:o )?(?:final|fim) da primeira parte`],
		['halftime', 1, '^(?:e )?(?:o )?(?:intervalo|descanso)\\b|\\b(?:e|temos|ai esta|esta ai) (?:o )?(?:intervalo|descanso)\\b|\\bvamos(?: entao)? (?:para|a|ao) (?:o )?(?:intervalo|descanso)\\b|^ao intervalo\\b|\\bvai(?:-se)?(?: tudo)? para (?:o )?(?:intervalo|descanso)\\b|\\b(?:intervalo|descanso) (?:n[oa]|em) (?:H|estadio|estado)'],
		['fulltime', 2, `\\b${WHISTLE} (?:para )?(?:o )?(?:final|fim)\\b(?! da primeira)|\\b(?:apito final|apitou para o fim)\\b|^(?:e |esta |ja )?(?:o )?(?:fim|final) (?:de jogo|${OF_GAME})|(?<!\\b(?:ao|no|o|do|ate|a|para|pelo|quase|perto) )(?:final|fim) ${OF_GAME} (?:n[oa]|em) (?:H|estadio|estado)|\\b(?:termina|terminou|terminado|acaba|acabou|acabado|finda|findo|concluid[oa]) (?:aqui )?${GAME}(?! para)|\\b(?:chega ao fim|chegou ao fim) ${GAME}|\\bnao ha tempo para mais`],
		['fulltime', 1, `^(?:e )?(?:acabou|terminou|termina|acaba|terminado|esta terminado|esta acabado|esta feito|ja esta|fim)$|\\b(?:e o |ai esta o )?(?:fim|final) (?:de jogo|${OF_GAME})\\b|\\btermina(?:do|da|ou)? (?:tudo )?(?:n[oa]|em) H\\b|^(?:acabou|terminou)\\b(?! (?:por|com|de|a|o|em|na|no|para))`],
		['kickoff', 2, `\\b(?:comeca|comecou|arranca|arrancou|inicia-se|iniciou-se|tem inicio|principia)${FEW} (?:${GAME}|a primeira parte|o primeiro tempo)\\b|${WHISTLE} (?:para )?(?:o )?(?:inicio|comeco|arranque)|\\b(?:esta|foi|ai esta)(?: [a-z]+)? (?:dado )?o (?:pontape de saida|apito inicial)|\\b(?:apito inicial)$|\\b(?:ja )?(?:rola|rola ja|gira) a bola\\b|\\ba bola (?:ja )?(?:rola|gira|esta a rolar)|\\bbola a rolar|\\bja se joga\\b|${GAME} (?:em|esta em) (?:andamento|marcha|curso|movimento)|\\besta em (?:jogo|andamento|marcha|curso|movimento) ${GAME}`],
		['kickoff', 2, '^(?:e )?apit(?:a|ou)\\b.*(?:,| e) (?:sai|saiu)(?: a jogar)? (?:com bola |com a bola )?(?:[oa]s? )?(?:T\\d|equipa|visit|jogar)|^(?:e )?apit(?:a|ou)\\b.* sai a jogar\\b'],
		['kickoff', 1, '(?:^|,|, e|^e) (?:o )?inicio d[oa] (?:jogo|partida|encontro)$|^(?:e )?(?:comecou|comeca|ja comecou|esta em jogo|arrancou)$|\\b(?:da|dado|deu|sai)(?: [a-zT0-9]+){0,3} (?:o )?pontape de saida'],
	] as [CourseKind, 1 | 2, string][]
).map(([kind, weight, source]) => [kind, weight, new RegExp(source)]) // prettier-ignore

/** Who goes through, once the kicks have begun. */
const DECIDED =
	/\b(?:esta|estao|fica|segue|e|sao) (?:apurad|qualificad|eliminad|campe)|\b(?:vence|venceu|ganha|ganhou|vitoria|triunfo|passa|apurad[oa])(?: [a-zT0-9]+){0,5} (?:penaltis|grandes penalidades|desempate)\b|\besta nos? (?:oitavos|quartos|meias finais|meia final|final)\b|\b(?:acabou|terminou|acabaram)\b/

/** Not yet, not here, or long ago. */
const NOT_NOW =
	/\b(?:vai comecar|vao comecar|vai (?:recomecar|arrancar|terminar|acabar)|daqui a|dentro de (?:momentos|instantes|\d+|pouco)|antes d[oae]|prest\w+ a|quase a|esta para|a espera d\w+|aguarda\w*|faltam?|falta-nos|hora marcada|as \d+ (?:horas|e \d+)|\d+ horas|quando|logo que|assim que|ate a[o]?|ate|desde o|desde a|ja a seguir|para (?:comecar|o arranque|recomecar)|depois d[oae]|apos|perto d[oae]|a chegar a[o]?|proximo d[oae]|a caminho d[oae]|se (?:houver|for|chegar)|caso|no (?:final|fim|inicio|intervalo|arranque)|ao intervalo (?:vencia|ganhava|perdia|estava|ja)|em caso|evitar|pode haver|podera|sem|nao (?:ha|houve|vai|queremos)|quer(?:em)?|em L|em O|n[oa] L|d[oa] O|ontem|passad[oa]|anterior|do ultimo jogo|para quem|para mim|a minutos do)\b/
/** The same, but allowed next to the referee's whistle. */
const STILL_NOT_NOW =
	/\b(?:nao apit\w+|antes que|a espera|espera pelo|esperam|ate a[o]?|faltam?|quando|assim que|prest\w+ a|em L|em O|n[oa] L|ontem|passad[oa]|se |ainda nao|pede[m]? (?:o )?)/
/** "Vamos ver se há prolongamento", "pode ir a penáltis". */
const MAYBE = /\b(?:se|caso|pode|podera|podem|poderia|evitar|sem|nao|hipotese|em caso|eventual|possivel|antes d[oe])\b/

const PHRASES: [CourseKind, string][] = [
	['kickoff', 'começa o jogo'],
	['kickoff', 'começa a partida'],
	['kickoff', 'começa a primeira parte'],
	['kickoff', 'apita para o início do jogo'],
	['secondHalf', 'começa a segunda parte'],
	['secondHalf', 'recomeça o jogo'],
	['secondHalf', 'recomeça a partida'],
	['secondHalf', 'está em marcha a segunda parte'],
	['halftime', 'apita para o intervalo'],
	['halftime', 'chegamos ao intervalo'],
	['halftime', 'fim da primeira parte'],
	['halftime', 'final da primeira parte'],
	['fulltime', 'final do jogo'],
	['fulltime', 'final da partida'],
	['fulltime', 'apita para o final'],
	['fulltime', 'terminou o jogo'],
	['fulltime', 'acabou o jogo'],
]
const PHRASE_SOUNDS = PHRASES.map(([kind, text]) => ({ kind, words: text.split(' ').length, sound: soundOf(text.replace(/ /g, '')) }))
const HINT = /\b(?:in?ter\w*|\w*come[cs]\w*|fina\w*|fim|segund\w*|apit\w*|termin\w*|acab\w*|primeira|intrevalo|part[ei]\w*)\b/

/** The fixed phrases of a match, misheard: the same sounds, cut into other words. */
function misheardPhrase(text: string): CourseKind | null {
	if (!HINT.test(text)) return null
	const words = text.split(/[ ,]+/).filter((word) => /^[a-z]/.test(word))
	if (words.length > 24) return null
	let best: { kind: CourseKind; share: number } | null = null
	for (const phrase of PHRASE_SOUNDS) {
		const limit = phrase.sound.length * 0.16
		for (let at = 0; at < words.length; at += 1) {
			for (let length = Math.max(2, phrase.words - 1); length <= phrase.words + 1 && at + length <= words.length; length += 1) {
				const share = soundDistance(soundOf(words.slice(at, at + length).join('')), phrase.sound, limit) / phrase.sound.length
				if (share < (best?.share ?? 0.16)) best = { kind: phrase.kind, share }
			}
		}
	}
	return best?.kind ?? null
}

function courseCue(text: string, asked: boolean): CourseCue | null {
	if (asked) return null
	for (const [kind, weight, pattern] of PHASES) {
		const match = pattern.exec(text)
		if (!match) continue
		const whistle = /^(?:apit|soa)/.test(match[0])
		if (/^(?:extraTime|shootout)$/.test(kind)) {
			if (MAYBE.test(text) || NOT_NOW.test(text)) return null
			return { type: 'course', kind, weight }
		}
		const around = text.slice(0, match.index + match[0].length)
		if (whistle ? STILL_NOT_NOW.test(text) : NOT_NOW.test(around) || /\b(?:em|n[oa]) [OL]\b|\b(?:mas|para) (?:P\d+|ele)\b/.test(text.slice(match.index)))
			continue
		return { type: 'course', kind, weight: whistle && weight === 2 ? 3 : weight }
	}
	const kind = NOT_NOW.test(text) ? null : misheardPhrase(text)
	return kind ? { type: 'course', kind, weight: 1 } : null
}

// ── The minutes ───────────────────────────────────────────────────────────────

const HALF =
	'(?:(?: d[ae]s?t?a?| na| nesta)? (?<part>primeira|segunda|1a|2a) (?:parte|metade)| (?:do|no) (?<time>primeiro|segundo) tempo|(?<extra> do prolongamento))'
const MINUTE = '(?<minute>\\d{1,3})'
const PLUS = '(?:(?: mais |\\+)(?<added>\\d{1,2}|um))?'
const NOW =
	'(?:estamos|vamos|vao|vai|entramos|entrados|chegamos|chegados|jogam-se|joga-se|jogamos|decorrem?|cumprem?-se|cumpridos|passam|correm?|temos|contamos|levamos|leva|la vao|jogad[oa]s|decorridos|passados|marca|estao|com)(?! mais)(?: (?!mais|falta|menos)[a-zT0-9]+){0,4}'
const MINUTE_RULES: [RegExp, 1 | 2][] = (
	[
		[`\\b${NOW} ${MINUTE}${PLUS} minutos?(?: de (?:jogo|partida|futebol))?${HALF}?\\b`, 2],
		[`\\b${MINUTE}${PLUS} minutos? (?:de (?:jogo|partida|futebol)|jogados|decorridos|cumpridos|n[oa] H|em H|ja jogados)${HALF}?\\b`, 2],
		[`\\b${MINUTE} minutos?${HALF}\\b`, 2],
		[`^(?:e )?(?:minuto )?${MINUTE}${PLUS}(?: minutos?)?${HALF}?$`, 2],
		[`\\b(?:estamos |vamos |entramos |ja )(?:n[oa] |ao |em |com )?minuto ${MINUTE}${PLUS}${HALF}?\\b`, 2],
		[`\\bminuto ${MINUTE}${PLUS}${HALF}?\\b`, 1],
		[`\\baos ${MINUTE}${PLUS}(?: minutos?)?${HALF}?\\b`, 1],
		[`\\b(?<minute>\\d{1,2})${HALF}`, 2],
		['\\b(?<minute>90|45)(?: mais |\\+)(?<added>\\d{1,2}|um)\\b', 1],
	] as [string, 1 | 2][]
).map(([source, weight]) => [new RegExp(source), weight])
const HALF_HOUR = new RegExp(
	`\\b(?:(?:estamos|vamos|chegamos|cumprida|passada|jogada|com|a|ja)(?: [a-z]+){0,3} )?(?<length>meia hora|quarto de hora)(?<game> d[ea] (?:jogo|partida|futebol))?${HALF}?\\b`,
)
/** A length of time, or what is left of it. */
const SPAN_BEFORE =
	/\b(?:falta[mr]?(?: [a-z]+){0,3}|(?:n?os|d?os|aos|estes|uns|primeir[oa]s?|ultim[oa]s?|proxim[oa]s?) (?:primeiros|ultimos|proximos)(?: [a-z]+)?|primeiros|ultimos|proximos|durante(?: [a-z]+)?|ha(?: [a-z]+){0,2}|em(?: apenas| so| menos de)?|mais(?: uns| de)?|dentro de|daqui a|a(?: cerca de| uns)?|de \d+ em|apos|ate aos?|desde os?|entre os?|depois dos|antes dos|cada|menos de|quase|por|de \d+ a|so|sem marcar|jogar|marcad[oa]|marcou(?: [a-zP0-9]+){0,3}|dar|deu|da|havera|vai dar|teremos|joga[mr]?(?: ainda)?|atraso de|paragem de|pausa de|foram|fora|sao|tem|de \d+)$/
const SPAN_AFTER =
	/^(?: minutos?)? ?(?:depois|antes|mais tarde|de (?:compensacao|desconto|descontos|tempo extra|paragem|atraso|pausa|castigo|publicidade|intervalo|antena|conversa|aquecimento|qualidade)|para (?:o|a|acabar|jogar|terminar|o fim|se)|do (?:fim|final|intervalo|termo)|por jogar|sem|consecutiv|seguid|a (?:jogar|tentar|mais|menos)|por cento|que (?:mudaram|faltam)|adicionais|extra|atras|de (?:futebol|jogo) (?:pela|para|que)|pela frente)/
/** The minute of something that is over: "o golo foi aos 12 minutos". */
export const TOLD_LATER =
	/\b(?:(?:o|a|os|aquele|esse) (?:primeiro |segundo |terceiro |unico |tal |seu )?(?:golo|penalti|lance|empate|amarelo|vermelho|remate|cartao)(?: [a-zPTO0-9]+){0,5} (?:foi|surgiu|aconteceu|chegou|apareceu|nasceu|veio|tinha|marcado|apontado|obtido|logo|aos|ao minuto)|(?:foi|surgiu|aconteceu|chegou|apareceu|nasceu|veio|marcou|marcara|fez|abriu|abrira|inaugurou|tinha|entrou|saiu|viu|teve|houve|esteve|empatou|reduziu|recebeu|deu|comecou)(?: [a-zPTO0-9]+){0,7} (?:aos|ao minuto|logo aos) \d)/

function halfIn(groups: Record<string, string | undefined>): MinuteCue['half'] {
	if (groups.extra) return 'extra'
	const said = groups.part ?? groups.time
	if (!said) return null
	return /^(?:primeir|1)/.test(said) ? 'first' : 'second'
}

/** "Meia hora de jogo", "um quarto de hora da segunda parte". */
function halfHourIn(text: string): MinuteCue | null {
	const match = HALF_HOUR.exec(text)
	if (!match) return null
	const groups = match.groups ?? {}
	const now = groups.game || groups.part || groups.time || /^(?:estamos|vamos|chegamos|cumprida|passada|jogada)/.test(match[0])
	if (!now || /\b(?:primeira|ultima|durante|falta|mais|ha|quase|menos de|cerca de|daqui a|dentro de|em|de) $/.test(text.slice(0, match.index))) return null
	if (/^ (?:depois|antes|final|inicial)/.test(text.slice(match.index + match[0].length))) return null
	return { type: 'minute', minute: groups.length === 'meia hora' ? 30 : 15, added: null, half: halfIn(groups), weight: 2 }
}

export function minuteIn(text: string): MinuteCue | null {
	let found = halfHourIn(text)
	for (const [pattern, weight] of found ? [] : MINUTE_RULES) {
		const match = pattern.exec(text)
		if (!match) continue
		const { minute: said = '', added, ...groups } = match.groups ?? {}
		const place = match.index + match[0].search(/\d/)
		const minute = Number(said)
		if (minute < 1 || minute > 125) continue
		if (SPAN_BEFORE.test(text.slice(0, place).trim()) || SPAN_AFTER.test(text.slice(place + said.length))) continue
		found = { type: 'minute', minute, added: added ? (added === 'um' ? 1 : Number(added)) : null, half: halfIn(groups), weight }
		break
	}
	if (found && TOLD_LATER.test(text)) found.weight = 0
	return found
}

// ── Time added ────────────────────────────────────────────────────────────────

const ADDED: [RegExp, 1 | 2][] = [
	[/\b(\d{1,2}|um)(?: minutos?)?(?: [a-z]+){0,2} (?:de|para|em) (?:tempo )?(?:de |para )?(?:compensacao|descontos?|tempo extra|acrescimos?|compensar)\b/, 2],
	[
		/\b(?:compensacao|descontos|tempo extra|placa|quarto arbitro|acrescimos)\b(?: [a-zN0-9]+){0,6}? (\d{1,2}|um)\b(?: minutos?)?(?! (?:horas|jogadores|a \d))/,
		2,
	],
	[
		/\b(?:da|vai dar|deu|vao ser dados|sao dados|concede|joga-se|vamos ter|vamos jogar|jogar-se-ao|teremos|temos|ha|havera|jogam-se|para)(?: ainda)? mais (\d{1,2}|um)(?: minutos?)?\b/,
		1,
	],
	[/^(?:sao |e |vao ser )?(?:mais )(\d{1,2})(?: minutos?)?(?: para jogar)?$/, 1],
	[/\b(\d{1,2}) minutos? adicionais\b/, 2],
]

function addedCue(text: string): AddedCue | null {
	if (/\b(?:faltam?|primeira mao|ja (?:jogados|la vao)|esperam-se|dos \d+|estamos (?:ja )?(?:em|no|nos))\b/.test(text)) return null
	for (const [pattern, weight] of ADDED) {
		const match = pattern.exec(text)
		if (!match) continue
		const count = match[1] === 'um' ? 1 : Number(match[1])
		if (count >= 1 && count <= 20) return { type: 'added', count, weight }
	}
	return null
}

export function clockCues(text: string, asked: boolean): ClockCue[] {
	const cues: ClockCue[] = []
	const minute = /\d|hora/.test(text) ? minuteIn(text) : null
	if (minute && !asked) cues.push(minute)
	const added = /\d|\bum\b/.test(text) && !asked ? addedCue(text) : null
	// "Dois minutos de compensação na primeira parte" says that it is not over.
	const course = added ? null : courseCue(text, asked)
	if (course) cues.push(course)
	if (added) cues.push(added)
	if (!asked && DECIDED.test(text) && !/\b(?:se|para|pode|quem)\b/.test(text)) cues.push({ type: 'course', kind: 'decided', weight: 2 })
	return cues
}
