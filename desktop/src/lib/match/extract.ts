/**
 * Added: reads one line of the commentary, sentence by sentence, into what it may be saying. Nothing
 * here depends on the lines before, except the end of a sentence the previous line left unfinished,
 * so a line is read once and remembered: the whole match is put together again on every new line.
 */
import type { Cue, ParsedSentence } from './cues'
import { clockCues, minuteIn } from './extract-course'
import { goalCues, hearVar, penaltyCues, reviewCues, spokenScores } from './extract-goals'
import { attendanceCues, cardCues, CHANGING, injuryCues, substitutionCues } from './extract-people'
import { pressureIn } from './pressure'
import { cornerCues, offsideCues, rolesIn, shotCues } from './extract-play'
import { rule } from './grammar'
import { type Cast, markUp } from './names'
import { fold, sentencesOf, wordsOf } from './text'

export interface ParsedLine {
	sentences: ParsedSentence[]
	/** What the line leaves unfinished, for the next one. */
	tail: string
}

/** Other days, other matches, other competitions: nothing in the sentence happened here. */
const ANOTHER_DAY =
	/\b(?:(?:epoca|temporada|semana|jornada|jogo|ano|mes|eliminatoria) (?:passad[oa]|anterior|transat[oa])|(?:ultim[oa]s?|passad[oa]s?) (?:\d+ )?(?:epocas?|temporadas?|jornadas?|jogos?|encontros?|partidas?|visitas?|anos?|vezes|derbis?|classicos?|confrontos?|deslocacao|deslocacoes)|primeira (?:volta|mao)|em (?:19|20)\d\d|ha (?:\d+|um|uma|varios|varias|muitos|alguns) (?:anos?|epocas?|meses|mes|semanas?|dias|jornadas?|jogos)|na historia|historicamente|ontem|anteontem|(?:no|do) (?:ano|mes) (?:passado|anterior)|na carreira|no campeonato|na liga|esta epoca|nesta epoca|na presente epoca|desta epoca|da epoca|na prova|na competicao|melhor marcador|melhores marcadores|em media|estatistic\w+|jogos seguidos|jogos consecutivos|frente a[o]? O|contra [oa] O|diante d[oa] O|treino|treinos|pre epoca|outro jogo|outros jogos|outro campo|noutro campo|noutros campos|noutro jogo|noutros jogos|mesma hora|em simultaneo|(?:em|n[oa]) L (?:marca|marcou|empata|ha golo|houve|o|esta|vence))\b/
/** Earlier in this match, or shown again. */
const EARLIER =
	/\b(?:ha pouco|ha bocado|ha instantes|ha momentos|ha \d+ minutos|ainda agora|na primeira parte|naquel[ea]|como vimos|ja vimos|vimos ha|tinha (?:marcado|rematado|visto|entrado|saido|feito|sido)|tinham|no inicio d[oae](?: (?:jogo|partida|encontro|segunda|primeira|segundo|primeiro|epoca|noite|desafio))|nos primeiros minutos|nos primeiros \d+|nos ultimos \d+|recorde-se|recordo|recordamos|recordar|recordando|relembr\w+|lembr\w+|resumo|resumindo|para quem (?:chega|chegou|so agora|esta agora|se junta|ligou)|quem so agora|ate agora|ate ao momento|ja leva|ja soma|desde o golo|depois do golo|antes do golo|em cima da linha do tempo)\b/
const REPLAY =
	/\b(?:repeticao|repeticoes|vamos (?:re)?ver|(?:re)?ver (?:outra vez|de novo|novamente|o lance|a jogada)|nas imagens|na imagem|as imagens|repare[m]?|reparem|ora veja[m]?|veja-se|em camara lenta|noutro angulo|outro angulo|neste angulo|camara lenta)\b/
/** Someone is selling something. */
const ADVERT =
	/\b(?:patroc\w+|com o apoio|publicidade|promoc\w+|apost(?:e|as online|a ja|ar ja)|desconto de|descontos de \d+ por cento|por cento de desconto|supermercado\w*|seguros?\b.{0,20}\bcomigo|cerveja|credito habitacao|telemovel|tarifario|loja\w*|compre|subscrev\w+|assine|oferece-lhe|descarregue|aplicacao|euros|passatempo|jogue com moderacao)\b/

const BELONGS = [
	rule(
		'P(\\d+),? (?:(?:o|a) )?(?:(?:jogador|avancado|medio|central|lateral|extremo|capitao|defesa|guarda redes|guardiao|camisola \\d+|numero \\d+|homem|ponta de lanca|goleador)(?: [a-z]+)? )?(?:do|da) T(\\d+)',
		'g',
	),
]
const BELONGS_AFTER = rule(
	'(?:jogador|avancado|medio|central|lateral|extremo|capitao|defesa|guarda redes|guardiao|goleador|homem) (?:do|da) T(\\d+),? P(\\d+)',
	'g',
)

const TEAM_OF = /(?<!gol[a-z]* d[oa] |remate d[oa] |canto d[oa] )\bT(\d+) d[eo] P(\d+)(?: e (?:d[eo] )?P(\d+))?/g

/** A player who has the ball, not the one it is taken from. */
const NOT_HOLDING =
	/\b(?:sobre|por|contra|frente a|diante de|perante|com|passa por|entre|marcacao de|marcacao do|falta de|falta do|oposicao de|oposicao do|pressao de|pressao do|corte de|corte do|defesa de|defesa do|erro de|erro do|corta|afasta|alivia|treinador|equipa)(?: o| a)? $/
const TEAM_HOLDING =
	/(?:^(?:[oa]s? )?|\b(?:ataca|sai|insiste|carrega|pressiona|responde|avanca|troca|recupera|volta|canto|livre|lancamento|bola|posse|ataque|contra ataque|remate|jogada|falta)(?: (?:para|do|da|no|na|dos|a|de|com))?(?: [oa]s?)? )$/

function touchesIn(text: string) {
	const touches: ParsedSentence['touches'] = []
	for (const match of text.matchAll(/([PT])(\d+)/g)) {
		const at = match.index ?? 0
		const before = text.slice(Math.max(0, at - 40), at)
		if (match[1] === 'P' ? !NOT_HOLDING.test(before) : TEAM_HOLDING.test(before)) touches.push({ at, mention: Number(match[2]) })
	}
	return touches
}

function belongings(text: string): ParsedSentence['belongs'] {
	const found: ParsedSentence['belongs'] = []
	if (!text.includes('T')) return found
	for (const match of text.matchAll(BELONGS[0])) found.push({ player: Number(match[1]), team: Number(match[2]) })
	// "A Suécia de Gyökeres e de Isak".
	for (const match of text.matchAll(TEAM_OF))
		for (const player of [match[2], match[3]]) if (player) found.push({ player: Number(player), team: Number(match[1]) })
	for (const match of text.matchAll(BELONGS_AFTER)) found.push({ player: Number(match[2]), team: Number(match[1]) })
	return found
}

/** Words the engine often gets wrong in a way that is always the same word. */
function mend(text: string) {
	return (
		hearVar(text)
			.replace(/\bauto golo\b/g, 'autogolo')
			.replace(/\bamarel+o?\b/g, 'amarelo')
			.replace(/\bequipe\b/g, 'equipa')
			.replace(/\besp[a-z]*dores\b/g, 'espetadores')
			.replace(/\bgols\b/g, 'golos')
			// "Empatou o Braga", and "e é golo!" at the end of a move: neither can be anything else.
			.replace(/\bfala o golo?\b/g, 'faz o golo')
			.replace(/\bremati\b/g, 'remata')
			.replace(/\barrebato d[eo] (?=P)/g, 'remate de ')
			.replace(/\b(?:remato|romato|arremato|rumate)\b/g, 'remate')
			.replace(/\bempato (?=(?:o |a )?T\d)/g, 'empata ')
			.replace(/\b(e|defende) a gol[o]?(?=$|[!,]| foi gol)/g, '$1 e golo')
	)
}

/** "Fala o golo de Pavlidis e, na segunda parte, o golo de Pau Víctor": looking back, not a goal of either. */
const TWO_GOALS = /\bgol[a-z]* d[eo] P\d+\b.*\bgol[a-z]* d[eo] P\d+/

const SPARK =
	/\d|\bg+o+l|autogol|marc|empat|igual|reduz|aument|ampli|dilat|alarg|revira|cambalh|bis|redes|dentro|entr|fren|falh|perdo|trem|conver|engan|propria|amarel|vermelh|expuls|rua|admoest|segundo|cart|remat|atir|dispar|cabec|chut|tiro|finaliz|bomba|bicicleta|livre|poste|trave|barra|ferro|defe|segur|agarr|encaix|cima|lado|fora|oportun|ocasi|perdid|isolad|cara|linha|canto|jogo|irregular|offside|impedimento|sai|substitu|alterac|troca|mex|lugar|rend|lanc|medic|assist|lesi|dores|chao|relva|maca|queixa|magoa|penal|castigo|var|monitor|imagens|anul|invalid|confirm|valid|conta|vale|nulo|espetador|pessoas|adept|comec|arranc|interval|final|fim|termin|acab|apit|bola|parte|prolong|hora|minuto|passa|vira|come[cs]/

function parseSentence(raw: string, plain: string, from: number, asked: boolean, exclaimed: boolean, cast: Cast, cased: boolean): ParsedSentence | null {
	const words = wordsOf(raw, plain)
	if (words.length === 0) return null
	const marked = markUp(raw, words, cast, cased, from)
	const text = mend(marked.text)
	const sentence: ParsedSentence = {
		quote: '',
		text,
		mentions: marked.mentions,
		cues: [],
		scores: [],
		roles: {},
		touches: marked.mentions.length > 0 ? touchesIn(text) : [],
		minute: null,
		clock: [],
		holds: [],
		pushes: [],
		recap: false,
		past: false,
		belongs: marked.mentions.length > 1 ? belongings(text) : [],
		changing: false,
		exclaimed,
	}
	Object.assign(sentence, pressureIn(text, sentence.touches))
	const names = marked.mentions.some((mention) => mention.mark === 'P')
	if (!names && !SPARK.test(text)) return sentence
	if (ADVERT.test(text)) return { ...sentence, recap: true }
	sentence.minute = /\d|hora/.test(text) ? minuteIn(text) : null
	const list = TWO_GOALS.test(text)
	sentence.recap = list || ANOTHER_DAY.test(text)
	sentence.clock = sentence.recap ? [] : clockCues(text, asked)
	sentence.changing = CHANGING.test(text)
	if (!list) sentence.roles = rolesIn(text)
	if (!sentence.recap) sentence.scores = spokenScores(text)
	const cues: Cue[] = [
		...goalCues(text, asked, exclaimed),
		...penaltyCues(text, asked),
		...reviewCues(text, asked),
		...cardCues(text, asked, exclaimed),
		...shotCues(text, sentence.roles, asked),
		...cornerCues(text, asked),
		...offsideCues(text, asked),
		...injuryCues(text, asked),
		...substitutionCues(text, asked),
		...attendanceCues(text),
	]
	if (/\b(?:recomeca|recomecou|reatad[oa]|bola ao centro|bola no centro|bola a meio campo|pontape de saida|reinicia|volta a rolar)\b/.test(text))
		cues.push({ kind: 'restart', at: 0, weight: 1 })
	const past = EARLIER.test(text) || REPLAY.test(text)
	sentence.past = past
	const reach = marked.from
	sentence.cues = cues
		// What was wholly in the previous line was read there; its details may be in this one.
		.filter((cue) => reach === 0 || cue.at >= reach || reachesInto(sentence, cue, reach))
		.filter((cue) => cue.kind !== 'substitution' || !(sentence.recap || past))
		// "O árbitro vai rever a jogada" is no replay.
		.map((cue) => (sentence.recap || (past && !(cue.kind === 'review' && !EARLIER.test(text))) ? { ...cue, weight: 0 as const } : cue))
		.sort((a, b) => a.at - b.at)
	if (reach > 0) {
		sentence.scores = sentence.scores.filter((score) => score.at + 5 >= reach)
		sentence.touches = sentence.touches.filter((touch) => touch.at >= reach)
		Object.assign(sentence, pressureIn(text, sentence.touches, reach))
	}
	return sentence
}

function reachesInto(sentence: ParsedSentence, cue: Cue, reach: number) {
	return [cue.player, cue.other, cue.rival, cue.team, cue.against, ...(cue.on ?? []), ...(cue.off ?? [])].some(
		(mark) => mark !== undefined && sentence.mentions[mark]?.at >= reach,
	)
}

/** As much of an unfinished sentence as its end may need. */
const TAIL_LENGTH = 70

export function parseLine(text: string, tail: string, cast: Cast): ParsedLine {
	const joined = (tail ? `${tail} ${text}` : text).normalize('NFC')
	const from = tail ? tail.length + 1 : 0
	const plain = fold(joined)
	const cased = /\p{Lu}/u.test(joined.slice(from)) && /\p{Ll}/u.test(joined.slice(from))
	const sentences: ParsedSentence[] = []
	const parts = sentencesOf(joined, plain)
	for (const part of parts) {
		if (part.start + part.plain.length <= from) continue
		const raw = joined.slice(part.start, part.start + part.plain.length)
		const sentence = parseSentence(raw, part.plain, Math.max(0, from - part.start), part.asked, part.exclaimed, cast, cased)
		if (!sentence) continue
		sentence.quote = part.start >= from ? part.raw : joined.slice(from, part.start + part.raw.length).trim()
		sentences.push(sentence)
	}
	const last = parts[parts.length - 1]
	let left = last?.open ? joined.slice(last.start).trim() : ''
	if (left.length > TAIL_LENGTH) left = left.slice(left.indexOf(' ', left.length - TAIL_LENGTH) + 1)
	return { sentences, tail: left.normalize('NFC') }
}
