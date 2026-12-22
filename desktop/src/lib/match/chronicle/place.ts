/** Added: how a sentence says where the match is played, and what it counts for. */
import { plainName } from '../teams'
import { withArticle, type Article } from './grammar'

interface Place {
	/** "no Estádio da Luz". */
	where: string
	/** "na Luz": for a second mention or a headline; the same as `where` when there is no short name. */
	short: string
}

/** The grounds everybody calls by a short name. */
const SHORT: [pattern: RegExp, short: string][] = [
	[/\bluz\b/u, 'na Luz'],
	[/\bdragao\b/u, 'no Dragão'],
	[/\balvalade\b/u, 'em Alvalade'],
	[/\bbessa\b/u, 'no Bessa'],
	[/\brestelo\b/u, 'no Restelo'],
	[/\bafonso henriques\b/u, 'no D. Afonso Henriques'],
	[/^estadio nacional|\bjamor\b/u, 'no Jamor'],
	[/\bfontelo\b/u, 'no Fontelo'],
	[/\bbonfim\b/u, 'no Bonfim'],
	[/\barcos\b/u, 'nos Arcos'],
	[/\bbernabeu\b/u, 'no Bernabéu'],
	[/\bcamp nou\b/u, 'em Camp Nou'],
	[/\bparque dos principes\b/u, 'no Parque dos Príncipes'],
]

/** Grounds known by a name of their own that takes "em". */
const WITHOUT_ARTICLE =
	/^(camp nou|old trafford|anfield|san siro|stamford bridge|goodison|elland road|selhurst|craven cottage|villa park|wembley|mestalla|balaidos|vallecas|son moix|montilivi|ibrox|alvalade|celtic park|molineux)/u
const FEMININE =
	/^(luz|cidade|academia|arena|allianz arena|volkswagen arena|bayarena|johan cruijff|bombonera|mata|tapadinha|vila belmiro|rosaleda|beaujoire|choupana)/u

export function placeOf(stadium: string): Place | null {
	const name = stadium
		.replace(/\s+/gu, ' ')
		.replace(/[.,;]+$/u, '')
		.trim()
	const key = plainName(name)
	if (!key) return null
	const article: Article = WITHOUT_ARTICLE.test(key) ? '' : FEMININE.test(key) ? 'a' : 'o'
	const typed = /^\p{Ll}/u.test(name) ? name.replace(/(?<!\p{L})(?!d[aeo]s?\s|e\s)\p{Ll}/gu, (letter) => letter.toLocaleUpperCase('pt-PT')) : name
	const written = /^(?:estádio|estadio)\b/iu.test(name) ? typed.replace(/^\S+/u, 'Estádio') : typed
	const short = SHORT.find(([pattern]) => pattern.test(key))?.[1]
	// Typed as "Luz" or "Alvalade": the short name is all there is.
	const onlyShort = short !== undefined && key.split(' ').length === 1
	const where = onlyShort ? short : withArticle('no', article, written)
	return { where, short: short ?? where }
}

interface Competition {
	/** "da Liga Portugal", "da 14.ª jornada da Liga Portugal"; null for a tie of a cup: see `at`. */
	of: string | null
	/** "em jogo da 14.ª jornada da Liga Portugal", "nos quartos de final da Taça de Portugal". */
	at: string
	/** "a final da Taça de Portugal", when it is one. */
	final: string | null
	/** A final or a tournament on neutral ground: nobody is at home. */
	neutral: boolean
}

const COMPETITION_ARTICLES: [RegExp, Article][] = [
	[
		/^(liga|taca|supertaca|superliga|champions|premier|la liga|laliga|serie|bundesliga|primeira|segunda|terceira|ligue|conference|youth|i liga|ii liga|eredivisie|copa|divisao|1 liga|2 liga|allianz cup|europa league)\b/u,
		'a',
	],
	[/^(campeonato|mundial|europeu|euro|torneio|trofeu|brasileirao|apuramento|play off|playoff|ca[mn])\b/u, 'o'],
	[/^(jogos)\b/u, 'os'],
]
/** The stages that a sentence calls by name. */
const STAGES: [RegExp, string][] = [
	[/(?:1\.?[ªa]|2\.?[ªa]|primeira|segunda)?\s*m[ãa]o\b[\s,-]*(?:d[aoe]s?\s+)?(?=meia|quartos|oitavos|final)/iu, ''],
	[/\bmeias?[\s-]*fina(?:l|is)\b/iu, 'nas meias-finais'],
	[/\bquartos[\s-]*(?:de[\s-]*)?fina(?:l|is)\b/iu, 'nos quartos de final'],
	[/\boitavos[\s-]*(?:de[\s-]*)?fina(?:l|is)\b/iu, 'nos oitavos de final'],
	[/\b(?:dezasseis|16)[\s-]*avos[\s-]*(?:de[\s-]*)?fina(?:l|is)\b/iu, 'nos dezasseis avos de final'],
	[/\bfase de grupos\b/iu, 'na fase de grupos'],
	[/\b(?:grande\s+)?final\b(?!\s*four)/iu, 'na final'],
]
const NEUTRAL = /\bfinal\b|supertaca|mundial|\beuropeu\b|\beuro\b|final four|allianz cup/u
const HOME_AFTER_ALL = /\bmeia|meias|quartos|oitavos|apuramento|qualificacao|semifinal/u

/** Null when it cannot be put in a sentence without risking the wrong article. */
export function competitionOf(typed: string): Competition | null {
	const text = typed.replace(/\s+/gu, ' ').trim()
	const plain = plainName(text)
	if (!plain) return null
	const neutral = NEUTRAL.test(plain) && !HOME_AFTER_ALL.test(plain)
	if (/^(amigavel|particular|jogo particular|jogo amigavel|jogo de preparacao|preparacao)\b/u.test(plain))
		return { of: 'de preparação', at: 'em jogo de preparação', final: null, neutral }
	for (const [pattern, stage] of STAGES) {
		if (!stage || !pattern.test(text)) continue
		const cup = named(STAGES.reduce((rest, [every]) => rest.replace(every, ' '), text).replace(/^[\s,;:()|/–-]*(?:d[aoe]s?\s+)?/iu, ''))
		const at = cup ? `${stage} ${cup}` : stage
		return { of: null, at, final: stage === 'na final' ? at.replace(/^na/u, 'a') : null, neutral }
	}
	const round = /(\d{1,2})\s*(?:\.?\s*[ªa])?\s*jornada|(?:jornada|\bj)\s*(\d{1,2})/iu.exec(text)
	const name = text.replace(
		/[\s,;:()|/–-]*(?:da\s+)?(?:\d{1,2}\s*(?:\.?\s*[ªa])?\s*jornada|jornada\s*\d{1,2}|j\d{1,2})(?:\s+d[aeo]s?\b)?[\s,;:()|/–-]*/iu,
		' ',
	)
	const league = named(name)
	if (!league) return null
	const of = round ? `da ${round[1] ?? round[2]}.ª jornada ${league}` : league
	return { of, at: `em jogo ${of}`, final: null, neutral }
}

/** "da Liga Portugal"; null for a name that no article is known for. */
function named(typed: string) {
	const name = typed
		.replace(/\s+/gu, ' ')
		.replace(/\s+\d{2,4}\/\d{2,4}\s*$/u, '')
		.trim()
		.split(/\s*[,;:|(]\s*|\s+[–-](?:\s+|$)/u)[0]
		.trim()
	const article = COMPETITION_ARTICLES.find(([pattern]) => pattern.test(plainName(name)))?.[1]
	if (!article) return null
	return withArticle(
		'do',
		article,
		name.replace(/^\p{Ll}/u, (letter) => letter.toLocaleUpperCase('pt-PT')),
	)
}
