/**
 * Added: the words a match sheet is organised by, in the languages sheets come in: what each part is
 * ("Suplentes", "Substitutes") and what each name was there to do ("4.º árbitro", "Fourth official").
 */
import type { OfficialRole } from '../types'
import { fold, type Cell, type Row } from './layout'

export type LabelKey =
	| OfficialRole
	| 'assistants'
	| 'starters'
	| 'bench'
	| 'home'
	| 'away'
	| 'team'
	| 'competition'
	| 'round'
	| 'stadium'
	/** Repeats names that are already in the line-ups: goals, cards, changes. */
	| 'events'
	/** Any other part of a sheet: it ends the one before. */
	| 'other'

const NTH = (one: string, word: string) => `(?:${one} ?[.ºª°o]{0,2} ?|${word} )`
const VIDEO = 'video[ -]?arbitr[oa]'

/** In the order they are tried: "assistente de vídeo-árbitro" before "assistente". */
const LABELS: [LabelKey, string][] = [
	['other', `(?:var support|support var|(?:suporte|apoio)(?: ao)? var|offside var|assistencia ao var|avar ?[23])`],
	[
		'avar',
		`(?:(?:arbitr[oa] )?assistentes?(?: d[eo])? (?:${VIDEO}|var)|${VIDEO} assistente|assistant (?:var|video assistant referee|video referee)|asistente(?: del?)? var|a\\.?v\\.?a\\.?r\\.?(?: ?1)?)`,
	],
	['var', `(?:${VIDEO}|arbitr[oa](?: de)? video|video assistant referees?|video referee|v\\.?a\\.?r\\.?(?: ?1)?)`],
	['other', `(?:reserve (?:official|assistant referee|referee)|${NTH('5', 'quinto')}(?:arbitr[oa]|oficial)|fifth official|arbitr[oa] (?:de )?reserva)`],
	[
		'fourth',
		`(?:${NTH('4', '(?:quarto|cuarto|quarta)')}(?:arbitr[oa]|oficial|arb\\.?)|(?:fourth|4th) (?:official|referee)|(?:quatrieme|4e|4eme) arbitre|vierter offizieller|quarto uomo)`,
	],
	[
		'assistant1',
		`(?:${NTH('1', '(?:primeiro|primeira|primer)')}(?:arbitr[oa] )?(?:assistente|auxiliar|asistente)|(?:arbitr[oa] |arb\\.? ?)?(?:assistente|auxiliar|asistente|assist\\.?|ass\\.?) ?(?:n\\.?[º°o]? ?)?1|(?:1st )?assistant referee 1|1st assistant(?: referee)?|a[ar] ?1)`,
	],
	[
		'assistant2',
		`(?:${NTH('2', '(?:segundo|segunda)')}(?:arbitr[oa] )?(?:assistente|auxiliar|asistente)|(?:arbitr[oa] |arb\\.? ?)?(?:assistente|auxiliar|asistente|assist\\.?|ass\\.?) ?(?:n\\.?[º°o]? ?)?2|(?:2nd )?assistant referee 2|2nd assistant(?: referee)?|a[ar] ?2)`,
	],
	[
		'assistants',
		`(?:(?:arbitr[oa]s?|juizes) (?:assistentes?|auxiliares|asistentes?)|assistentes?|auxiliares|asistentes|assistant referees?|assistants?|arbitres assistants|fiscais de linha|linesmen|assistenti|schiedsrichter-assistenten)`,
	],
	['other', `(?:equipa de arbitragem|arbitragem|arbitros|match officials|officials|referees|equipo arbitral|arbitros designados)`],
	[
		'referee',
		`(?:(?:arbitr[oa]|juiz|juiza)(?: (?:principal|da partida|do jogo|do encontro|de campo|central))?|(?:match |main )?referee|arbitre(?: central)?|arbitro central|schiedsrichter)`,
	],
	[
		'other',
		`(?:observador(?:a|es)?(?: d[aeo]s? \\w+)?|referee observer|(?:uefa |fifa |match )?(?:delegate|commissioner)|delegad[oa]s?(?: (?:d[aeo]|ao) \\w+)?|cronometrista|speaker|weather(?: conditions)?|tempo|temperatura|meteorologia)`,
	],
	[
		'bench',
		`(?:(?:jogador[ae]s )?suplentes(?: (?:nao )?utilizad[oa]s)?|banco(?: de suplentes)?|substitut[eo]s|subs|bench|reservas|reserves|suplencia|remplacants|ersatzbank|ersatzspieler|riserve|a disposizione|panchina)`,
	],
	[
		'starters',
		`(?:(?:jogador[ae]s )?(?:titulares|efe(?:c)?tiv[oa]s)|onze(?: (?:inicial|titular|base))?|equipa inicial|xi inicial|(?:starting|initial) (?:xi|11|eleven|line-?ups?|players)|line-?ups?|alineacion(?:es)?|titulaires|startelf|formazion[ei]|titolari)`,
	],
	[
		'events',
		`(?:golos?|marcadores|goals?|scorers|substituicoes|alteracoes|substitutions|disciplina|acao disciplinar|cartoes(?: \\w+)?|amarelos|vermelhos|bookings|cautions|cards|expuls(?:oes|os|ions)|ocorrencias|incidencias|lances|estatisticas?|match statistics|statistics|cronologia|tarjetas)`,
	],
	[
		'other',
		`(?:treinador(?:a|es)?(?: (?:principal|adjunt[oa]s?))?|tecnic[oa](?: principal)?|equipa tecnica|adjuntos?|selecionador(?:a)?|(?:head |assistant )?coach(?:es)?|managers?|entrenador(?:a)?|entraineur|allenatore|trainer|dirigentes?|medic[oa]|fisioterapeutas?|massagista|enfermeir[oa]|roupeir[oa]|staff|team officials|capit(?:ao|a)|captain|banco tecnico)`,
	],
	['home', `(?:(?:clube |equipa )?visitad[oa]|equipa da casa|equipa a|casa|home(?: team| club)?|clube da casa|em casa)`],
	['away', `(?:(?:clube |equipa )?visitante|equipa de fora|equipa b|fora|away(?: team| club)?)`],
	['competition', `(?:competica?o|competicion|prova|competition|torneio|tournament|campeonato)`],
	['round', `(?:jornada|ronda|eliminatoria|fase|round|matchday|match day|stage)`],
	['stadium', `(?:estadio|recinto(?: de jogo| desportivo)?|local(?: do jogo)?|campo|instalacoes|stadium|venue|stade|ground)`],
	['team', `(?:equipas?|clubes?|teams?|clubs?)`],
	[
		'other',
		`(?:data(?: e hora)?|hora|date|time|kick-?off(?: time)?|inicio|dia|epoca|season|jogo n[.º°o]*|n[.º°o]* (?:d[oe] )?jogo|match (?:number|no\\.?|n\\.?)|jogo|serie|observacoes|notas?|resultado(?: final)?|ao intervalo|intervalo|attendance|assistencia|espe(?:c)?tadores|lotacao|transmissao|tv|cidade|localidade|associacao|licenca|equipamentos?|cores)`,
	],
]

const WHOLE = LABELS.map(([key, source]) => [key, new RegExp(`^(?:[oa]s? )?${source}[\\s.:–-]*$`)] as const)
const FIRST = LABELS.map(([key, source]) => [key, new RegExp(`^${source}(?: ?\\([^)]*\\))? ?[:–-] ?`)] as const)
/** Told apart without a colon only when a name follows: "Árbitro João Pinheiro". */
const BARE = LABELS.filter(([key]) => ['avar', 'var', 'fourth', 'assistant1', 'assistant2', 'assistants', 'referee'].includes(key)).map(
	([key, source]) => [key, new RegExp(`^${source}[. ] ?(?=\\p{L})`, 'u')] as const,
)
/** Another label further on in the same line: "Árbitro: A  Assistentes: B e C  VAR: D". */
const INSIDE = LABELS.filter(([key]) => key !== 'team').map(([key, source]) => [key, new RegExp(`(?<=^|[\\s;,|/.()])${source} ?:`, 'g')] as const)

export interface Part {
	/** Null for text that no label introduces. */
	label: LabelKey | null
	cell: Cell
	/** What follows the label in its own cell; the whole text when there is no label. */
	text: string
}

export function labelOf(text: string): { key: LabelKey; rest: string } | null {
	const folded = fold(text)
	for (const [key, pattern] of WHOLE) if (pattern.test(folded)) return { key, rest: '' }
	for (const [key, pattern] of FIRST) {
		const match = pattern.exec(folded)
		if (match) return { key, rest: text.slice(match[0].length).trim() }
	}
	for (const [key, pattern] of BARE) {
		const match = pattern.exec(folded)
		const rest = match && text.slice(match[0].length).trim()
		if (rest && isPersonName(rest) && rest.includes(' ')) return { key, rest }
	}
	return null
}

/** Where, inside a cell, other labels start. */
function cuts(text: string): number[] {
	const folded = fold(text)
	const found: { at: number; end: number }[] = []
	for (const [, pattern] of INSIDE) {
		for (const match of folded.matchAll(pattern)) {
			const [at, end] = [match.index, match.index + match[0].length]
			if (!found.some((other) => at < other.end && end > other.at)) found.push({ at, end })
		}
	}
	return found
		.map(({ at }) => at)
		.filter((at) => at > 0)
		.sort((a, b) => a - b)
}

/** The cells of a row, with each label apart from what it introduces and from the next one. */
export function partsOf(row: Row): Part[] {
	return row.cells.flatMap((cell) => {
		const at = [0, ...cuts(cell.text), cell.text.length]
		const width = (cell.x1 - cell.x0) / Math.max(1, cell.text.length)
		return at.slice(0, -1).flatMap((start, index) => {
			const text = cell.text
				.slice(start, at[index + 1])
				.replace(/^[\s;,|/]+|[\s;,|/]+$/g, '')
				.trim()
			if (!text) return []
			const piece = at.length === 2 ? cell : { ...cell, text, x0: cell.x0 + start * width, x1: cell.x0 + at[index + 1] * width }
			const label = labelOf(text)
			return [{ label: label?.key ?? null, cell: piece, text: label ? label.rest : text }]
		})
	})
}

const NOT_A_NAME =
	/^(?:n\.?[º°o]?|nome.*|jogador.*|player.*|name|licenca.*|pos\.?|posicao|idade|clube|equipa.*|nacionalidade|sim|nao|tit\.?|sup\.?|total|pagina.*|page.*|relatorio.*|assinatura.*|liga .*|taca .*|a\.? ?f\.? .+|associacao .*|portugal|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|january|february|march|april|may|june|july|august|september|october|november|december|(?:segunda|terca|quarta|quinta|sexta)-feira|sabado|domingo)$/

/** Whether these words can be somebody's name: capitals, no figures, not a word of the sheet itself. */
export function isPersonName(text: string) {
	const name = text
		.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim()
	if (name.length < 2 || name.length > 48 || /[\d:;!?@%&*_=]/.test(name)) return false
	const words = name.split(' ')
	if (words.length > 8 || !/\p{L}{2}/u.test(name) || !/^[\p{Lu}'’]/u.test(name)) return false
	// "Condições meteorológicas" has only one capital; so does "Jogo de grande risco".
	const small = words.filter(
		(word) => /^\p{Ll}/u.test(word) && !/^(?:d[aeo]s?|e|y|v[ao]n|der|den|ten|ter|del|della|di|la|le|el|al|bin|ibn|zu|af|dos|[ao])$/u.test(word),
	)
	return small.length === 0 && !NOT_A_NAME.test(fold(name)) && labelWord(name) === null
}

/** A label standing by itself, such as "Suplentes". */
function labelWord(text: string): LabelKey | null {
	const folded = fold(text)
	return WHOLE.find(([, pattern]) => pattern.test(folded))?.[0] ?? null
}
