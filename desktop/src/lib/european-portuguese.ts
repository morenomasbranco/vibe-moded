/**
 * Added: brings the free engine's Portuguese closer to European Portuguese.
 *
 * Mozilla publishes one Portuguese model, which leans Brazilian ("estamos trabalhando", "usuários",
 * "a tela", "seu salário"). When the target is pt-PT, its output goes through these rules: the
 * regular grammatical differences (estar a + infinitive, the article before possessives, "ter de",
 * "precisar de", pronouns after the verb at the start of a sentence), spelling (facto, contacto,
 * registo, económico) and everyday vocabulary (utilizador, ecrã, equipa, telemóvel, autocarro).
 *
 * Rules only: no model, nothing leaves the computer. Each rule is narrow on purpose, so a sentence
 * that is already European Portuguese comes out unchanged.
 */

const L = '\\p{L}'
const NOT_LETTER = `(?<![${L}-])`
const END = `(?![${L}-])`

function words(source: string, flags = 'gu') {
	return new RegExp(`${NOT_LETTER}(?:${source})${END}`, flags)
}

/** Keep the case of the word replaced: "Tela" → "Ecrã", "TELA" → "ECRÃ". */
function withCaseOf(original: string, replacement: string) {
	if (original.length > 1 && original === original.toLocaleUpperCase() && original !== original.toLocaleLowerCase()) return replacement.toLocaleUpperCase()
	if (original[0] === original[0].toLocaleUpperCase() && original[0] !== original[0].toLocaleLowerCase()) {
		return replacement.charAt(0).toLocaleUpperCase() + replacement.slice(1)
	}
	return replacement
}

function capitalize(text: string) {
	return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}

// ── Verbs: estar a + infinitive ───────────────────────────────────────────────

/** "fazendo" → "fazer", "indo" → "ir", "pondo" → "pôr", "compondo" → "compor". */
export function infinitiveOfGerund(gerund: string): string | null {
	const lower = gerund.toLocaleLowerCase()
	if (lower === 'pondo') return 'pôr'
	const match = /^(.*)(ando|endo|indo|ondo)$/u.exec(lower)
	if (!match) return null
	const [, stem, ending] = match
	if (ending !== 'indo' && stem.length < 1) return null
	if (ending === 'ondo' && stem.length < 2) return null
	return stem + { ando: 'ar', endo: 'er', indo: 'ir', ondo: 'or' }[ending]
}

const AUXILIARIES = [
	'est(?:ou|ás|á|amos|ão|ava|avas|ávamos|avam|ive|eve|iveste|ivemos|iveram|ivesse|ivessem|iver|iveres|ivermos|iverem|ivéssemos|ar|aria|aríamos|ariam|ará|arão|eja|ejas|ejam|ejamos|ando)',
	'fic(?:o|as|a|amos|am|ava|avam|ou|aram|ar)',
	'continu(?:o|as|a|amos|am|ava|avam|ou|aram|ar)',
	'and(?:o|as|a|amos|am|ava|avam|ou)',
	'viv(?:o|es|e|emos|em|ia|iam)',
].join('|')
const BETWEEN = '(?:sempre|ainda|só|apenas|também|realmente|mesmo|já|muito|agora|todos|todas)'
const GERUND = new RegExp(`${NOT_LETTER}(${AUXILIARIES})((?:\\s+${BETWEEN})?)\\s+(${L}*(?:ando|endo|indo|ondo))${END}`, 'giu')

function gerunds(text: string) {
	return text.replace(GERUND, (whole, auxiliary: string, between: string, gerund: string) => {
		// "quando", "segundo", "mundo"... are not gerunds; the auxiliary before keeps those out mostly.
		if (/^(?:quando|segundo|mundo|fundo|redondo|lindo|tremendo|estupendo|horrendo)$/iu.test(gerund)) return whole
		const infinitive = infinitiveOfGerund(gerund)
		return infinitive ? `${auxiliary}${between} a ${infinitive}` : whole
	})
}

// ── Prepositions after ter / precisar ─────────────────────────────────────────

const INFINITIVE = `(?:${L}+(?:ar|er|ir)|pôr|${L}+por)`
const TER_QUE = new RegExp(
	`${NOT_LETTER}(t(?:enho|ens|em|emos|êm|inha|inhas|ínhamos|inham|ive|eve|iveste|ivemos|iveram|er|erá|eremos|erão|eria|eríamos|eriam|ivesse|ivessem))\\s+que\\s+(${INFINITIVE})${END}`,
	'giu',
)
const PRECISAR = new RegExp(
	`${NOT_LETTER}(precis(?:o|as|a|amos|am|ava|avas|ávamos|avam|ei|ou|aram|ar|ará|aremos|arão|aria|aríamos|ariam|e|em|emos|asse|assem|ando))\\s+(?!de${END})(${INFINITIVE})${END}`,
	'giu',
)

function prepositions(text: string) {
	return text
		.replace(TER_QUE, (_whole, ter: string, verb: string) => `${ter} de ${verb}`)
		.replace(PRECISAR, (_whole, precisar: string, verb: string) => `${precisar} de ${verb}`)
		.replace(words('até\\s+(o|os)', 'giu'), (whole, article: string) => withCaseOf(whole, `até a${article.toLocaleLowerCase()}`))
}

// ── Possessives take an article ───────────────────────────────────────────────

const POSSESSIVE = '(?:meu|minha|meus|minhas|teu|tua|teus|tuas|seu|sua|seus|suas|nosso|nossa|nossos|nossas|vosso|vossa|vossos|vossas)'

function articleFor(possessive: string) {
	const lower = possessive.toLocaleLowerCase()
	const feminine = /(?:minha|tua|sua|nossa|vossa)s?$/u.test(lower)
	const plural = lower.endsWith('s')
	return feminine ? (plural ? 'as' : 'a') : plural ? 'os' : 'o'
}

const CONTRACT: Record<string, Record<string, string>> = {
	de: { o: 'do', a: 'da', os: 'dos', as: 'das' },
	em: { o: 'no', a: 'na', os: 'nos', as: 'nas' },
	por: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas' },
}

/** Words after which a possessive needs no article: an article, a demonstrative, "é seu". */
const NO_ARTICLE_AFTER =
	'o|a|os|as|do|da|dos|das|no|na|nos|nas|ao|à|aos|às|pelo|pela|pelos|pelas|um|uma|uns|umas|este|esta|estes|estas|esse|essa|esses|essas|aquele|aquela|aqueles|aquelas|é|são|foi|foram|era|eram|ser|seja|sejam|fosse|todo|toda|todos|todas'
/** Words that follow a possessive used on its own ("um amigo meu e…"). */
const NOT_A_NOUN = 'e|ou|que|de|é|são|foi|não|também|se|mas|então|porque|como'

function possessives(text: string) {
	const contracted = new RegExp(`${NOT_LETTER}(de|em|por)\\s+(${POSSESSIVE})(?=\\s+(?!(?:${NOT_A_NOUN})${END})[${L}])`, 'giu')
	const bare = new RegExp(`(^|[^${L}-])(?<!${NOT_LETTER}(?:${NO_ARTICLE_AFTER})\\s)(${POSSESSIVE})(?=\\s+(?!(?:${NOT_A_NOUN})${END})[${L}])`, 'giu')
	return text
		.replace(contracted, (_whole, preposition: string, possessive: string) => {
			const article = CONTRACT[preposition.toLocaleLowerCase()][articleFor(possessive)]
			return `${withCaseOf(preposition, article)} ${possessive.toLocaleLowerCase()}`
		})
		.replace(bare, (_whole, before: string, possessive: string) => {
			const article = articleFor(possessive)
			const startsSentence = /(?:^|[.!?¿¡]\s*)$/u.test(before) || before === ''
			if (startsSentence || possessive[0] !== possessive[0].toLocaleLowerCase()) {
				return `${before}${capitalize(article)} ${possessive.toLocaleLowerCase()}`
			}
			return `${before}${article} ${possessive}`
		})
}

// ── Pronouns after the verb, and "você" left out ──────────────────────────────

const NOT_A_VERB = 'o|a|os|as|um|uma|de|da|do|em|na|no|que|é|e|ou|se|com|para|por|ao|à|mais|muito|não|já|também|ainda|só|sempre|nunca|bem'

function pronouns(text: string) {
	// "Me dê", "e me dê", "mas me ajuda" → "Dê-me", "e dê-me", "mas ajuda-me". Not after "não",
	// "que", "já"..., where European Portuguese keeps the pronoun first too.
	const proclitic = new RegExp(
		`(^|[.!?]\\s+|,\\s+|${NOT_LETTER}(?:e|mas|ou|então|eu|ele|ela|eles|elas|você|vocês|a gente)\\s+)(me|te|lhe|lhes)\\s+(?!(?:${NOT_A_VERB})${END})([${L}]+)${END}`,
		'giu',
	)
	const moved = text.replace(proclitic, (whole, before: string, pronoun: string, verb: string) => {
		// Future and conditional would need "dar-me-á"; leave those.
		if (/(?:rá|rão|rei|remos|ria|rias|ríamos|riam)$/iu.test(verb)) return whole
		const startsSentence = before === '' || /[.!?]\s+$/u.test(before)
		const joined = `${verb.toLocaleLowerCase()}-${pronoun.toLocaleLowerCase()}`
		return `${before}${startsSentence ? capitalize(joined) : joined}`
	})
	// "Você pode partilhar…?" → "Pode partilhar…?"
	return moved.replace(
		/(^|[.!?]\s+)Você\s+(?!(?:e|ou|que|mesmo|mesma|próprio|própria|também|sabe que)(?![\p{L}-]))(\p{Ll}+)/gu,
		(_whole, before: string, next: string) => `${before}${capitalize(next)}`,
	)
}

// ── Vocabulary and spelling ───────────────────────────────────────────────────

type Gender = 'm' | 'f'
/** [Brazilian, European, gender change when the noun's gender differs]. Singular and plural. */
const NOUNS: [string, string, Gender?][] = [
	['usuário', 'utilizador'],
	['usuários', 'utilizadores'],
	['usuária', 'utilizadora'],
	['usuárias', 'utilizadoras'],
	['aplicativo', 'aplicação', 'f'],
	['aplicativos', 'aplicações', 'f'],
	['arquivo', 'ficheiro'],
	['arquivos', 'ficheiros'],
	['tela', 'ecrã', 'm'],
	['telas', 'ecrãs', 'm'],
	['planilha', 'folha de cálculo'],
	['planilhas', 'folhas de cálculo'],
	['equipe', 'equipa'],
	['equipes', 'equipas'],
	['time', 'equipa', 'f'],
	['times', 'equipas', 'f'],
	['celular', 'telemóvel'],
	['celulares', 'telemóveis'],
	['mouse', 'rato'],
	['trem', 'comboio'],
	['trens', 'comboios'],
	['ônibus', 'autocarro'],
	['metrô', 'metro'],
	['caminhão', 'camião'],
	['caminhões', 'camiões'],
	['geladeira', 'frigorífico', 'm'],
	['geladeiras', 'frigoríficos', 'm'],
	['café da manhã', 'pequeno-almoço'],
	['banheiro', 'casa de banho', 'f'],
	['banheiros', 'casas de banho', 'f'],
	['goleiro', 'guarda-redes'],
	['goleiros', 'guarda-redes'],
	['gol', 'golo'],
	['gols', 'golos'],
	['torcedor', 'adepto'],
	['torcedores', 'adeptos'],
	['torcedora', 'adepta'],
	['xícara', 'chávena'],
	['xícaras', 'chávenas'],
	['suco', 'sumo'],
	['sucos', 'sumos'],
	['sorvete', 'gelado'],
	['sorvetes', 'gelados'],
	['pedágio', 'portagem', 'f'],
	['pedágios', 'portagens', 'f'],
	['carteira de motorista', 'carta de condução'],
	['cardápio', 'ementa', 'f'],
	['cardápios', 'ementas', 'f'],
	['carona', 'boleia'],
	['caronas', 'boleias'],
	['gramado', 'relvado'],
	['senha', 'palavra-passe'],
	['senhas', 'palavras-passe'],
	['esporte', 'desporto'],
	['esportes', 'desportos'],
	['esportivo', 'desportivo'],
	['esportiva', 'desportiva'],
	['aluguel', 'aluguer'],
	['bonde', 'elétrico'],
	['cadastro', 'registo'],
	['cadastros', 'registos'],
	['registro', 'registo'],
	['registros', 'registos'],
	['fato', 'facto'],
	['fatos', 'factos'],
	['contato', 'contacto'],
	['contatos', 'contactos'],
	['seção', 'secção'],
	['seções', 'secções'],
	['recepção', 'receção'],
	['bebê', 'bebé'],
	['bebês', 'bebés'],
	['purê', 'puré'],
	['judô', 'judo'],
	['tchau', 'adeus'],
	['olhada', 'vista de olhos'],
]

/** Verb stems that only differ in the stem: every form keeps its ending. */
const STEMS: [string, string][] = [
	['compartilh', 'partilh'],
	['cadastr', 'regist'],
	['registr', 'regist'],
	['delet', 'elimin'],
	['contat', 'contact'],
]

const TO_MASCULINE: Record<string, string> = {
	a: 'o', as: 'os', da: 'do', das: 'dos', na: 'no', nas: 'nos', à: 'ao', às: 'aos', uma: 'um', umas: 'uns', pela: 'pelo',
	pelas: 'pelos', esta: 'este', estas: 'estes', essa: 'esse', essas: 'esses', aquela: 'aquele', aquelas: 'aqueles',
	minha: 'meu', minhas: 'meus', tua: 'teu', tuas: 'teus', sua: 'seu', suas: 'seus', nossa: 'nosso', nossas: 'nossos',
	vossa: 'vosso', vossas: 'vossos', nova: 'novo', novas: 'novos', primeira: 'primeiro', toda: 'todo', todas: 'todos',
	outra: 'outro', outras: 'outros', mesma: 'mesmo', própria: 'próprio', boa: 'bom', velha: 'velho', grande: 'grande',
} // prettier-ignore
const TO_FEMININE: Record<string, string> = Object.fromEntries(
	Object.entries(TO_MASCULINE)
		.filter(([feminine, masculine]) => feminine !== masculine)
		.map(([feminine, masculine]) => [masculine, feminine]),
)
// "o" alone maps back to "a", "do" to "da"... and "ao" to "à".
TO_FEMININE.ao = 'à'
TO_FEMININE.aos = 'às'

/** Common adjectives right after a noun whose gender changed: "aplicativo novo" → "aplicação nova". */
const ADJECTIVE_AFTER = new RegExp(
	`^(\\s+)(nov|velh|antig|inteir|cert|errad|própri|primeir|últim|mesm|pequen|gratuit|complet|favorit|únic|tod|lind|bonit|car|barat|rápid|lent|públic|privad|específic|básic|prátic|ótim|oficios|perfeit|pront|abert|fechad|lotad|vazi|chei)(o|a)(s?)${END}`,
	'iu',
)

function regenderAfter(after: string, gender: Gender) {
	const match = ADJECTIVE_AFTER.exec(after)
	if (!match) return null
	const [whole, space, stem, , plural] = match
	return { length: whole.length, text: `${space}${stem}${gender === 'm' ? 'o' : 'a'}${plural}` }
}

/** Up to two words before a noun whose gender changed: "da sua tela" → "do seu ecrã". */
function regender(before: string, gender: Gender) {
	const table = gender === 'm' ? TO_MASCULINE : TO_FEMININE
	const match = new RegExp(`((?:[${L}]+\\s+){0,2})$`, 'u').exec(before)
	if (!match || !match[1]) return before
	const changed = match[1].replace(new RegExp(`[${L}]+`, 'gu'), (word) => {
		const replacement = table[word.toLocaleLowerCase()]
		return replacement ? withCaseOf(word, replacement) : word
	})
	return before.slice(0, before.length - match[1].length) + changed
}

function vocabulary(text: string) {
	let result = text
	// Verbs that change with what they act on: "baixe o aplicativo", "salvar o documento", "pegar o ônibus".
	result = result
		.replace(
			words(`baix(ar|e|em|ou|ei|amos|ando|ado|ada)(?=\\s+(?:[${L}]+\\s+){0,2}(?:aplicativos?|apps?|arquivos?|ficheiros?|programas?|atualizaç(?:ão|ões)|vídeos?|músicas?|documentos?))`, 'giu'),
			(whole, ending: string) => withCaseOf(whole, `descarreg${{ ar: 'ar', e: 'ue', em: 'uem', ou: 'ou', ei: 'uei', amos: 'amos', ando: 'ando', ado: 'ado', ada: 'ada' }[ending.toLocaleLowerCase()]}`),
		)
		.replace(
			words(`salv(ar|e|em|ou|ei|amos|ando)(?=\\s+(?:[${L}]+\\s+){0,2}(?:documentos?|arquivos?|ficheiros?|alterações|mudanças|projetos?|trabalhos?|imagens?|fotos?))`, 'giu'),
			(whole, ending: string) => withCaseOf(whole, `guard${ending}`),
		)
		.replace(
			words(`peg(ar|o|a|as|amos|am|ou|uei|aram)(?=\\s+(?:o|a|um|uma|os|as)\\s+(?:ônibus|trem|trens|metrô|táxi|avião|barco|autocarros?|comboios?|metro|voo))`, 'giu'),
			(whole, ending: string) => withCaseOf(whole, `apanh${ending.toLocaleLowerCase() === 'uei' ? 'ei' : ending}`),
		) // prettier-ignore
	for (const [stem, european] of STEMS) {
		result = result.replace(new RegExp(`${NOT_LETTER}${stem}([${L}]*)`, 'giu'), (whole, ending: string) => withCaseOf(whole, `${european}${ending}`))
	}
	// Longest first, so "café da manhã" wins over parts of it.
	for (const [brazilian, european, gender] of [...NOUNS].sort((a, b) => b[0].length - a[0].length)) {
		let rebuilt = ''
		let last = 0
		for (const match of result.matchAll(words(brazilian.replace(/ /g, '\\s+'), 'giu'))) {
			const index = match.index ?? 0
			const before = result.slice(last, index)
			// When the noun's gender changes, so do the words before it: "da tela" → "do ecrã".
			rebuilt += (gender ? regender(before, gender) : before) + withCaseOf(match[0], european)
			last = index + match[0].length
			const adjective = gender ? regenderAfter(result.slice(last), gender) : null
			if (adjective) {
				rebuilt += adjective.text
				last += adjective.length
			}
		}
		result = rebuilt + result.slice(last)
	}
	// "ônibus" has one form: after a plural article it is "autocarros".
	result = result.replace(words('(os|dos|nos|aos|uns|pelos|esses|estes)\\s+autocarro', 'giu'), (whole) => `${whole}s`)
	return accents(result)
}

/** "econômico" → "económico", "gênero" → "género": ê/ô before m or n and a vowel. */
const KEEP_CIRCUMFLEX = new Set(['estômago', 'estômagos', 'fêmea', 'fêmeas', 'êmbolo', 'cômputo'])

function accents(text: string) {
	return text.replace(new RegExp(`[${L}]*[êôÊÔ][mn][aeiou][${L}]*`, 'gu'), (word) => {
		if (KEEP_CIRCUMFLEX.has(word.toLocaleLowerCase())) return word
		return word.replace(/[êôÊÔ](?=[mn][aeiou])/u, (letter) => ({ ê: 'é', ô: 'ó', Ê: 'É', Ô: 'Ó' })[letter] ?? letter)
	})
}

/** The engine's Portuguese, as European Portuguese. Text that already is comes out unchanged. */
export function toEuropeanPortuguese(text: string): string {
	if (!text.trim()) return text
	return pronouns(possessives(vocabulary(prepositions(gerunds(text)))))
}

/** Whether a target language means European Portuguese ("pt-PT", "Portuguese (Portugal)"). */
export function isEuropeanPortuguese(language: string) {
	const lower = language.trim().toLocaleLowerCase()
	return lower === 'pt-pt' || lower === 'pt_pt' || (/portug/u.test(lower) && /portugal|europe/u.test(lower))
}
