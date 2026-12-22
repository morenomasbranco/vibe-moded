/**
 * Added: the Portuguese grammar the chronicle needs: articles and their contractions, agreement,
 * numbers in words, minutes as prose tells them. Spelling follows the Acordo Ortográfico de 1990.
 */
import type { MatchPhase } from '../types'

export type Article = 'o' | 'a' | 'os' | 'as' | ''
/** Written as the contraction with "o"; the rest follows the article. */
export type Preposition = 'o' | 'do' | 'ao' | 'no' | 'pelo' | 'com o' | 'para o' | 'sobre o'

const CONTRACTIONS: Record<Preposition, Record<Article, string>> = {
	o: { o: 'o', a: 'a', os: 'os', as: 'as', '': '' },
	do: { o: 'do', a: 'da', os: 'dos', as: 'das', '': 'de' },
	ao: { o: 'ao', a: 'à', os: 'aos', as: 'às', '': 'a' },
	no: { o: 'no', a: 'na', os: 'nos', as: 'nas', '': 'em' },
	pelo: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas', '': 'por' },
	'com o': { o: 'com o', a: 'com a', os: 'com os', as: 'com as', '': 'com' },
	'para o': { o: 'para o', a: 'para a', os: 'para os', as: 'para as', '': 'para' },
	'sobre o': { o: 'sobre o', a: 'sobre a', os: 'sobre os', as: 'sobre as', '': 'sobre' },
}

/** `withArticle('do', 'a', 'Académica')` → "da Académica"; no article: "de Portugal". */
export function withArticle(preposition: Preposition, article: Article, name: string) {
	return `${CONTRACTIONS[preposition][article]} ${name}`.trim()
}

export const isPlural = (article: Article) => article === 'os' || article === 'as'

/** Countries that take no article and are feminine: "Angola ficou reduzida a dez". */
const FEMININE_WITHOUT_ARTICLE = new Set(['Angola', 'Andorra', 'Malta', 'Cuba', 'Singapura'])

export const isFeminine = (article: Article, name: string) => article === 'a' || article === 'as' || (article === '' && FEMININE_WITHOUT_ARTICLE.has(name))

/** An adjective or participle in -o made to agree: "reduzido" → "reduzidas". */
export function agree(adjective: string, article: Article, name: string) {
	const stem = adjective.replace(/o$/u, '')
	return `${stem}${isFeminine(article, name) ? 'a' : 'o'}${isPlural(article) ? 's' : ''}`
}

const UNITS = [
	'zero',
	'um',
	'dois',
	'três',
	'quatro',
	'cinco',
	'seis',
	'sete',
	'oito',
	'nove',
	'dez',
	'onze',
	'doze',
	'treze',
	'catorze',
	'quinze',
	'dezasseis',
	'dezassete',
	'dezoito',
	'dezanove',
	'vinte',
]

/** In words up to twenty, with the gender of what is counted: "duas"; in figures after that. */
export function numberWord(count: number, feminine = false) {
	if (!Number.isInteger(count) || count < 0 || count >= UNITS.length) return groupedNumber(count)
	if (feminine && count === 1) return 'uma'
	if (feminine && count === 2) return 'duas'
	return UNITS[count]
}

/** "54 321" with a hard space; four figures stay together: "4321". */
export function groupedNumber(count: number) {
	const figures = String(Math.round(count))
	return figures.length < 5 ? figures : figures.replace(/\B(?=(\d{3})+$)/gu, '\u00a0')
}

export function capitalize(text: string) {
	return text.replace(/^([«“"(]*)(\p{L})/u, (_whole, before: string, letter: string) => before + letter.toLocaleUpperCase('pt-PT'))
}

/** "Pote", "Pote e Trincão", "Pote, Trincão e Gyökeres". */
export function joinNames(names: string[]) {
	return names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`
}

export const quoted = (text: string) => `«${text}»`

// ── Minutes ───────────────────────────────────────────────────────────────────

export interface Moment {
	minute: number
	added: number | null
	phase: MatchPhase
}

const END_OF_PHASE: Partial<Record<MatchPhase, number>> = { first: 45, second: 90, extraFirst: 105, extraSecond: 120 }

/** `23'` or `45+2'`: the label beside a paragraph. */
export function minuteLabel({ minute, added }: Pick<Moment, 'minute' | 'added'>) {
	return added ? `${minute}+${added}'` : `${minute}'`
}

export const inAddedTime = ({ minute, added, phase }: Moment) => added !== null && added > 0 && minute === END_OF_PHASE[phase]

/** Every way prose can say when it was, the plainest first; all fit "…, X, …" and "X, …". */
export function minutePhrases(moment: Moment): string[] {
	const { minute, added, phase } = moment
	if (added && added > 0) {
		const plain = [`ao minuto ${minute}+${added}`, `aos ${minute}+${added} minutos`]
		if (!inAddedTime(moment)) return plain
		if (phase === 'first') return [...plain, 'já nos descontos da primeira parte', 'já em tempo de compensação da primeira parte']
		if (phase === 'second') return [...plain, 'já nos descontos', 'já em tempo de compensação', 'com o jogo já nos descontos']
		return [...plain, 'já nos descontos do prolongamento']
	}
	if (minute <= 1) return ['logo no primeiro minuto', 'ainda no primeiro minuto']
	const plain = [`aos ${minute} minutos`, `ao minuto ${minute}`]
	if (phase === 'first') {
		if (minute <= 5) return [`logo aos ${minute} minutos`, `logo ao minuto ${minute}`, `com apenas ${numberWord(minute)} minutos jogados`]
		if (minute === 15) return [...plain, 'ao quarto de hora']
		if (minute === 30) return [...plain, 'à meia hora']
		if (minute === 43 || minute === 44) return [...plain, 'à beira do intervalo']
		if (minute === 45) return [...plain, 'em cima do intervalo', 'mesmo a fechar a primeira parte']
	}
	if (phase === 'second') {
		if (minute === 46) return [...plain, 'logo no reatamento', 'logo a abrir a segunda parte']
		if (minute === 60) return [...plain, 'à hora de jogo']
		if (minute === 75) return [...plain, 'a um quarto de hora do fim']
		if (minute === 80) return [...plain, 'a dez minutos do fim']
		if (minute === 85) return [...plain, 'a cinco minutos dos 90']
		if (minute === 89) return [...plain, 'a um minuto dos 90']
		if (minute === 90) return [...plain, 'em cima do minuto 90']
	}
	return [...plain, `à passagem do minuto ${minute}`]
}
