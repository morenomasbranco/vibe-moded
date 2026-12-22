/**
 * Added: goals, penalties, the VAR and the score, in one marked sentence. "Golo" is the word a
 * commentary uses most and means least ("quase golo", "à procura do golo", "linha de golo"), so it
 * has to stand in a place where only a goal can be announced. Precision first: a newsroom reads this.
 */
import type { Cue, Relation, SpokenScore, Weight } from './cues'
import { actorBefore, captured, clauseAround, firstMark, rule } from './grammar'

const NOUN = /\bg+o+l+o*(?:aco|ao)?\b/g
const STRETCHED = /g{2}|o{2}|l{2}/

/** A chance, and no more than that. */
const ALMOST =
	/\b(?:quase(?: que)?(?: e| foi| era| deu| dava| um| o| ha| havia)*|(?:ia|iam) (?:sendo|dando|fazendo|marcando)(?: o| um)?|estev?e?(?:ve)? (?:muito |bem |tao )?perto d[eo]|cheir(?:a|ou|ava) a|cheirinho a|por pouco (?:que )?nao(?: [a-z]+){0,2}|(?:perde|perdeu|falha|falhou|falhado|desperdica|desperdicou)(?: o| um)?|(?:salva|salvou|evita|evitou|tira|tirou|nega|negou|impede|impediu|rouba|roubou)(?: [a-zP0-9]+){0,4}?(?: o| um)|(?:grit|cant|celebr)(?:ou|ava|avam)(?:-se)?(?: ja)?(?: o)?)(?: (?:primeiro|segundo|terceiro|quarto|quinto))? $/
const DENIED =
	/\b(?:nao (?:e|foi|era|ha|houve|deu|da|vale|valeu|conta|contou|sera|chega a ser|chegou a ser|vai ser)(?: mesmo| o| um| mais)?|nem|nunca|longe d[eo]|deixa de ser|afinal nao)(?: e| foi| ha| um| o)? $/
/** Goals wanted, remembered, shown again, counted: nothing that is happening now. */
const SPOKEN_OF = new RegExp(
	`\\b(?:${[
		'linhas? d[eo]', 'procuram?(?: d[eo]| o| um)?', 'busca d[eo]', 'atras d[eo]', '(?:oportunidades?|ocasiao|ocasioes|chances?|situacao|situacoes|lances?|jogadas?|posicao|hipoteses?|momentos?)(?: [a-z]+){0,2} (?:de|para)(?: o)?',
		'(?:perigo|bola|tentativa|fome|sede|media|diferenca|saldo|vantagem|avanco|grito|area|sabor|cheiro|ameaca) (?:de|a)', '(?:cara|boca|faro|caminho|autor|marcador|festejos?|minuto) d[eo]', 'gritar(?: o)?',
		'passe para(?: o)?', '(?:precisam?|necessitam?) de(?: um| mais um| outro)?', '(?:quer|querem|quis|queria|queriam)(?: o| um| mais um)?', 'merec(?:e|em|ia|iam|eu)(?: o| um)?', 'espera[rm]?(?: o| um| pelo)?', 'falta[m]?(?: o| um| so o| so)?',
		'(?:pode|podem|podia|podiam|poderia|poderiam|devia|deve|vai|vao|ia|iam|se|para|sem|a|consegue|conseguir|conseguiu|tenta|tentar) (?:ser|dar|valer|fazer|marcar|ter|sofrer|ter sido|ter dado|ter feito|chegar a[o]?|haver|e|houver|sair|procurar|evitar|festejar|encontrar)(?: o| um| mais um)?',
		'seria(?: o| um)?', 'teria sido', 'sofrer(?: o| um| mais um)?', 'chegar a[o]?', '(?:se|caso|quando|sempre que) (?:e|for|ha|houver|sai|sair|foi|marcar|fizer)(?: o| um)?', 'sem(?: qualquer| nenhum)?', 'nenhum', 'qualquer', 'para(?: o)?',
		'pedi(?:am|a|u)', 'pedem', 'reclam(?:a|am|ava|avam)(?: o)?', '(?:que|se) (?:e|foi|era)(?: ou nao(?: e)?)?', 'duvidas(?: [a-z]+){0,3}', 'festeja[rm]?(?: o)?', 'depois d[eo]', 'antes d[eo]', 'desde o', 'apos o', 'com o', 'sobre o', 'no', 'ao', 'pelo',
		'(?:este|esse|aquele|nesse|naquele|neste|deste|desse|daquele|seu|teu)', '(?:re)?ver(?: outra vez| de novo)? o', 'veja[m]? o', 'repeticao d[eo]', 'imagens d[eo]', 'golos? de', 'contra ?ataque de', 'dizer', '\\d+ [oº]?',
	].join('|')})(?: (?:primeiro|segundo|terceiro|quarto|quinto|proximo|tal|seu|eventual|possivel|grande))? $`,
) // prettier-ignore

/** What can stand right before "golo" when it is being shouted. */
const ANNOUNCES =
	/(?:^|\b)(?:que (?:grande |bela |autentica )?(?:maravilha|monumento|espetaculo|hino|portento|delicia|classe|categoria|obra de arte) de|e|que|grande|belo|belissimo|fantastico|monumental|enorme|extraordinario|espetacular|tremendo|mais|mais um|outro|novo|ha|temos|sai|surge|vale|agora|sim|ai|esta|la|ola|olha|olhem|mesmo|entao|minutos|parte|gol[a-z]*|entrou|dentro|redes|[PT]\d+|(?:e|faz|marca|aponta|assina|eis|chega|aparece|surge|esta|esta la|ai esta|esta feito|cai)(?: aqui| ai)? (?:o|um)(?: (?:primeiro|segundo|terceiro|quarto|quinto|sexto))?|(?:faz|marca|aponta|assina)|(?:faz|marca|aponta|assina) (?:mais um|outro|o seu|novo)|e (?:o )?(?:primeiro|segundo|terceiro|quarto|quinto|sexto)|(?:remat|atir|cabece|dispar|finaliz|chut)(?:a|ia|ou)|remate|cabeceamento)$/
/** What can stand right after it. */
const FOLLOWS =
	/^(?:$|(?:e )?gol|(?:de|do|da|dos|das|para) (?:[oa]s? )?(?:(?!passe|vantagem|diferenca|avanco|jornada|epoca|semana|ano|mes|vitoria|partida|jogo|campeonato)[a-z]+ ){0,3}[PT]\d|(?:no|na|em) (?:estadio (?:do|da) )?H|(?:de|do|da) (?:cabeca|penalti|grande penalidade|livre|empate|igualdade|vantagem|reviravolta|bicicleta|calcanhar|longe|bandeira|antologia|honra|levantar|classe)|madrugador|fantastic|extraordinari|monumental|espetacular|magnific|sensacional|incrivel|fabulos|outra vez|novamente|aos \d|ao minuto|a abrir|a fechar|logo|para (?:a )?(?:historia|lenda|o empate)|e que golo|e esta|e festa|na (?:propria|recarga)|em cima|minha|senhor|meu|limpo|validado|confirmado)/
const PAST =
	/\b(?:foi|foram|aconteceu|surgiu|chegou|apareceu|nasceu|veio|tinha|havia|marcou|marcado|apontado|deu|fez|mudou|mexeu|animou|trouxe|obrigou|abriu|acabou|serviu|teve|que marcou|mexe|obriga|muda|anima)\b/
const ELSEWHERE = /^(?:(?:[a-z]+|T\d+) ){0,3}?(?:do|da|de|dos|das|para|em|no|na) (?:o |a |os |as )?(?:estadio (?:do |da )?)?[OL]\b/
const OF_ANOTHER_KIND = /^(?:(?:da|do) (?:jornada|epoca|semana|ano|mes)|de (?:diferenca|vantagem|avanco|ouro)|fora\b|sofrid|average|esperad|contra (?:o|a)\b)/

const VERB_NO =
	/\b(?:nao|nem|quase|se|quando|sempre que|caso|quem|raramente|nunca|jamais|ainda|sem|para|por pouco|a tentar|tenta|como|procura|quer)(?: [oa]| ja| a)? $/

interface VerbRule {
	pattern: RegExp
	weight: Weight
	relation?: Relation
	ownGoal?: boolean
	penalty?: boolean
}
const verb = (source: string, weight: Weight, extra: Partial<VerbRule> = {}): VerbRule => ({ pattern: rule(source, 'g'), weight, ...extra })
const NOT_SET_PIECE =
	'(?!(?: [a-z]+){0,3} (?:canto|livre|falta|lancamento|pontape|ritmo|passo|posicao|territorio|presenca|diferenca|homem|adversario|marcacao)\\b)'
const VERBS: VerbRule[] = [
	verb('\\b(?:(?:inaugura|abre)(?:-se)? o (?:marcador|ativo|activo)|(?:esta|fica) (?:inaugurado|aberto) o (?:marcador|ativo|activo))', 2, { relation: 'opens' }),
	verb('\\b(?:inaugurou|abriu)(?:-se)? o (?:marcador|ativo|activo)', 1, { relation: 'opens' }),
	verb(`\\bmarca(?: (?:para )?<T>)?(?: ,|,)? ?(?:<P>|(?<=T\\d+))${NOT_SET_PIECE}`, 2),
	verb('P(\\d+)(?:,[^P,]{0,30},)? (?:e )?marca(?=$|,| (?:o (?:primeiro|segundo|terceiro|quarto|quinto|golo|seu|gol|\\d)|um golo|mais um|para <T>|na recarga|na propria|aos|outra vez|de novo|novamente|pela|e faz|de cabeca|de penalti|de livre)\\b)', 2),
	verb('T(\\d+) marca(?=$|,| (?:o (?:primeiro|segundo|terceiro|quarto|golo|\\d)|mais um|primeiro|aos|por <P>))', 2),
	verb('T(\\d+) (?:volta|voltou) a marcar', 2),
	verb(`\\bmarcou (?:<P>|<T>)${NOT_SET_PIECE}`, 1),
	verb('[PT](\\d+) marcou<end>', 1),
	verb('\\b(?:empata (?:<T>|<P>|o jogo|a partida|o encontro|tudo)|T(\\d+) empata(?=$|,| o jogo| a partida| aos))', 2, { relation: 'levels' }),
	verb('\\b(?:(?:esta|e|fica) (?:feito|restabelecido|reposto|consumado|feita|restabelecida|reposta|consumada) (?:o empate|a igualdade)|(?:restabelece|repoe|faz) (?:a igualdade|o empate))', 2, { relation: 'levels' }),
	verb('\\bchega (?:ao empate|a igualdade)', 1, { relation: 'levels' }),
	verb('\\besta (?:tudo |de novo |outra vez )?empatad[oa] (?:o jogo|a partida|o encontro|o classico|o derbi)', 1, { relation: 'levels' }),
	verb('\\b(?:aumenta|amplia|dilata|alarga|eleva) (?:a vantagem|o marcador|a contagem|o resultado|a diferenca|para (?:<score>|\\d|um))', 2, { relation: 'extends' }),
	verb('\\b(?:reduz (?:<T>(?! a)|a desvantagem|o marcador|a diferenca|para (?:<score>|\\d|um)\\b)|T(\\d+) reduz(?=$|,| para))', 2, { relation: 'reduces' }),
	verb('\\b(?:(?:consuma|completa|opera|faz|da)(?:-se)? a (?:reviravolta|cambalhota|volta ao (?:marcador|resultado))|(?:esta|e) (?:consumada |feita |completa )?a (?:reviravolta|cambalhota)|vira o (?:resultado|jogo|marcador))', 2, { relation: 'turns' }),
	verb('\\b(?:bisa(?: <P>|<end>)|P(\\d+) (?:bisa|faz o bis|bisa o)|(?:faz o|completa o) (?:bis|hat trick|poker))', 2),
	verb('\\b(?:no fundo d[ae]s? (?:redes|baliza|malhas)|(?:esta|ja|mora|ai esta|bola) (?:ela )?(?:mesmo )?la dentro(?! d[ae])|beija as redes|balancam? as redes)', 2),
	verb('\\b(?:e a bola|a bola|e) (?:ja )?(?:entrou|entra)<end>|^entrou$', 1),
	verb('\\bpass(?:a|ou) (?:<T> )?(?:para|a) (?:a )?(?:frente|vencer|ganhar)(?! se)', 1),
	verb('\\bfaz (?:o |mais um |outro )(?:seu )?(?:primeiro|segundo|terceiro|quarto|quinto|sexto)(?: gol[a-z]*)?(?=$|,| (?:do|da|de|dos|das|para|na|no|nesta|aos|e|<p>)\\b)', 2),
	// "Vai ser… e não entra! Entra agora!"
	verb('^(?:(?:e|ai|nao entra),? )+entra agora$', 2),
	verb('T(\\d+),? e o (?:primeiro|segundo|terceiro|quarto|quinto)(?=$|,| (?:aos|ao minuto|dos|gol[a-z]*|do jogo|da partida|da noite|da tarde)\\b)(?! d[ao]s? (?:grupo|tabela|liga|classificados))', 1),
	verb('^e (?:o )?(?:primeiro|segundo|terceiro|quarto|quinto|sexto)(?=$|,| (?:do|da) (?:<T>|noite|jogo|partida|encontro|tarde))', 1),
	verb('\\bnao (?:falha|falhou|perdoa|perdoou|treme|tremeu)(?! (?:um|a|o|nenhum) (?!penalti|grande penalidade))', 1, { penalty: true }),
	verb('\\b(?:converte|converteu|concretiza|transforma)(?: <P>)?(?= (?:em golo|o penalti|a grande penalidade|o castigo)|$|,)', 2, { penalty: true }),
	verb('\\bengana o guarda redes', 1, { penalty: true }),
	verb('\\bautogolo\\b|\\b(?:na|para a) propria baliza|\\bcontra a propria baliza', 2, { ownGoal: true }),
] // prettier-ignore

const NTH: Record<string, number> = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6 }

const FOR_TEAM = [
	rule('gol[a-z]*(?: [a-z]+){0,3} (?:do|da|de|dos|das|para) <T>'),
	rule('(?:marca|marcou|empata|reduz|aumenta|amplia|vence|festeja|ganha)(?: para| a favor d[eo])? <T>'),
	rule('(?:para|do|da|dos|das) <T>'),
	rule('^<T>'),
	rule('T(\\d+)(?:,[^PT,]{0,30},)? (?:marca|marcou|empata|reduz|faz|inaugura|abre|aumenta|amplia|passa|chega|volta|adianta)'),
]
/** "golo frente ao T1": the one that suffered it. */
const AGAINST_TEAM = rule('(?:contra|frente a|a|ao|baliza d[eoa]|redes d[eoa]|guarda redes d[eoa]) <T>')

const OWN_GOAL_FOR = [
	rule('(?:para|a favor d[oea]|beneficia|favorece) <T>(?!,? \\d)'),
	rule('^<T> (?:[a-z]+ ){0,3}(?:na frente|marca|ganha|beneficia|chega|empata|adianta)'),
]
const BLAMED = rule('(?<!favor )d[oae]s? <T>')

function goalNouns(text: string, asked: boolean, exclaimed: boolean): Cue[] {
	const cues: Cue[] = []
	for (const match of text.matchAll(NOUN)) {
		const at = match.index ?? 0
		const left = text.slice(0, at)
		const right = text.slice(at + match[0].length).trim()
		if (/[a-z]$/.test(left) || ELSEWHERE.test(right)) continue
		const stretched = STRETCHED.test(match[0])
		if (!stretched && OF_ANOTHER_KIND.test(right)) continue
		const { before, after } = clauseAround(text, at, at + match[0].length)
		if (ALMOST.test(left)) {
			cues.push({ kind: 'chance', at, weight: /\b(?:perd|falh|salv|evit|tir|neg|imped|roub)/.test(before) ? 1 : 2 })
			continue
		}
		if (DENIED.test(left)) {
			// "Não é golo de Pavlidis, é de Otamendi" takes back the scorer, not the goal.
			if (/^d[eoa] (?:[a-z]+ )?P\d/.test(right)) continue
			cues.push({ kind: 'noGoal', at, weight: asked ? 0 : 1 })
			continue
		}
		let weight: Weight
		if (stretched) weight = 3
		else if (SPOKEN_OF.test(left)) weight = 0
		else if (asked || PAST.test(after)) weight = 0
		else if ((before === '' || ANNOUNCES.test(before)) && FOLLOWS.test(after)) weight = /\b(?:foi|era)\b/.test(before) ? 1 : 2
		else if (exclaimed && /(?:^|\b)(?:e|ha|temos|que|mais um|um|grande)$/.test(before)) weight = 1
		else weight = 0
		const words = before + ' ' + after
		const ordinal =
			/\b(primeiro|segundo|terceiro|quarto|quinto|sexto)$/.exec(before) ?? /^(?:e )?o (primeiro|segundo|terceiro|quarto|quinto|sexto)\b/.exec(after)
		const relation = /\b(?:do|para o) empate|da igualdade/.test(words) ? 'levels' : /\bda reviravolta/.test(words) ? 'turns' : undefined
		cues.push({ kind: 'goal', at, weight, relation, nth: ordinal ? NTH[ordinal[1]] : undefined, another: /\b(?:mais um|outro|novo|mais)$/.test(before) })
	}
	return cues
}

export function goalCues(text: string, asked: boolean, exclaimed: boolean): Cue[] {
	const cues = goalNouns(text, asked, exclaimed)
	for (const { pattern, weight, relation, ownGoal, penalty } of VERBS) {
		for (const match of text.matchAll(pattern)) {
			const at = match.index ?? 0
			const left = text.slice(0, at)
			if (!penalty && VERB_NO.test(left)) continue
			if (relation === 'levels' && /^esta/.test(match[0]) && /\b(?:ainda|continua|segue|mantem\w*)\b/.test(text)) continue
			if (penalty && /nao/.test(match[0]) && /\bpara $/.test(left)) continue
			if (/\b(?:que|ja) $/.test(left) && !/^(?:e|esta)\b/.test(match[0])) continue
			if (ownGoal && (ALMOST.test(left) || SPOKEN_OF.test(left) || /\b(?:quase|evita)/.test(left))) continue
			// "Sudakov marca", when it is a corner that he takes.
			if (weight === 2 && /marca/.test(match[0]) && /\b(?:canto|livre|falta|lancamento|pontape)\b/.test(left + match[0])) continue
			// "Pavlidis marca Diomande em cima."
			if (/^marc(?:a|ou) /.test(match[0]) && /P\d+ $/.test(left)) continue
			const ordinal = /\b(primeiro|segundo|terceiro|quarto|quinto|sexto)\b/.exec(match[0])
			const strength = asked || PAST.test(text.slice(at + match[0].length, at + match[0].length + 12)) ? 0 : weight
			cues.push({
				kind: 'goal',
				at,
				weight: strength,
				relation,
				ownGoal,
				manner: penalty ? 'penalty' : undefined,
				nth: ordinal ? NTH[ordinal[1]] : undefined,
			})
		}
	}
	if (cues.length === 0) return cues
	const own = cues.some((cue) => cue.ownGoal)
	// An own goal is of the ones who suffer it: "o defesa do Braga desviou para a própria baliza".
	const blamed = own ? captured(BLAMED.exec(text)) : undefined
	// "Zero para o Porto, um para o Braga" says the score, and not whose goal it was.
	const team = blamed === undefined ? firstMark(text.replace(EACH_SCORE, ''), own ? OWN_GOAL_FOR : FOR_TEAM) : undefined
	const against = blamed ?? (team === undefined ? captured(AGAINST_TEAM.exec(text)) : undefined)
	for (const cue of cues) {
		if (cue.kind !== 'goal' && cue.kind !== 'chance') continue
		if (cue.team === undefined) cue.team = team
		if (cue.team === undefined) cue.against = against
	}
	return cues.sort((a, b) => a.at - b.at)
}

// ── The score ─────────────────────────────────────────────────────────────────

const ANY_SCORE = /(?<![\d+-]|\d-|mais )\b(\d{1,2}|um|uma)(-| a | igual\b| x | bolas? a )(\d{1,2}|um|uma)?(?![\d]|-\d|,\d)/g
const NOT_A_SCORE =
	/^ ?(?:minutos?|metros|jogadores|anos|jogos|por cento|horas|pontos|segundos|milhoes|na (?:media|eliminatoria)|de (?:largura|barreira)|no agregado|em agregado)/
/** Another match, another day, or a guess. */
const OTHER_SCORE =
	/\b(?:agregado|eliminatoria|primeira mao|segunda mao|primeira volta|passad[oa]|anterior|palpite|prognostico|previsao|aposto|aposta|odd|acabou (?:em|com|por)|empatou|tinha|ha (?:um|dois|\d+) (?:anos?|meses|semanas?|jogos?|jornadas?)|contra \d|para (?:um|\d)$|inferioridade|superioridade|um contra um|[OL]\b)/
const TEAM_SCORES = [/T(\d+) (\d{1,2}|um|uma),? (?:e )?(?:[oa] )?T(\d+) (\d{1,2}|zero|um|uma)\b/g, /T(\d+) (\d{1,2}|um|uma)(?:-| a )(\d{1,2}|um|uma) T(\d+)\b/g]
/** "Zero para o Porto, um para o Braga". */
const EACH_SCORE = /\b(\d{1,2}|zero|uma?) (?:gol[a-z]* )?para (?:[oa]s? )?T(\d+),? (?:e )?(\d{1,2}|zero|uma?) (?:gol[a-z]* )?para (?:[oa]s? )?T(\d+)\b/g
const LEADS = [rule('<score>(?:,? (?:esta |vence |ganha |lidera )?(?:para|a favor d[eo]|d[eoa]|e vence|e ganha|vence|ganha)? ?)<T>'), rule('(?:<T> (?:[a-z]+ ){0,4}?(?:vence|venceu|ganha|ganhou|lidera|a vencer|a ganhar|na frente|a frente|vencia|em vantagem|adianta-se|passa para|passa a|aumenta|amplia|faz|chega)(?: [a-z]+){0,4} <score>)'), rule('(?:vence|ganha|lidera|vence aqui|na frente|a frente)(?: [a-z]+){0,2} <T>(?: [a-z]+){0,3} <score>')] // prettier-ignore
const TRAILS = [
	rule('<T> (?:[a-z]+ ){0,3}?(?:perde|perdeu|a perder|atras|em desvantagem|sofre|derrotado)(?: [a-z]+){0,4} <score>'),
	rule('(?:perde|perdeu|perder)(?: [a-z]+){0,2} <T>(?: [a-z]+){0,3} <score>'),
]
const MADE =
	/\b(?:esta feito|feito|faz|fez|fica|ficou|passa(?:m)? (?:a|para)|aumenta para|amplia para|reduz para|e o|ai esta o|novo resultado|agora|estabelece|estabelecido|coloca|poe)(?: [a-z]+){0,3} ?$/

const figure = (word: string) => (/^\d/.test(word) ? Number(word) : /^uma?$/.test(word) ? 1 : 0)

/** "Um zero para o Benfica", "está feito o dois um". */
const TIGHT_SCORE = [
	rule('\\b(\\d|um) (?=(?:\\d|um),? (?:para|a favor d[oea]) <T>)', 'g'),
	/(?<=\b(?:feito|vence|ganha|vencer|ganhar|esta|faz|fica)(?: o| por| por um| em)? )(\d|um) (?=(?:\d|um)(?:$|,| (?:aos|n[oa]|em|ganha|vence|para|ao intervalo)\b))/g,
]

export function spokenScores(said: string): SpokenScore[] {
	const text = TIGHT_SCORE.reduce((left, pattern) => left.replace(pattern, '$1-'), said)
	const scores: SpokenScore[] = []
	const other = OTHER_SCORE.test(text)
	for (const [form, pattern] of TEAM_SCORES.entries()) {
		for (const match of text.matchAll(pattern)) {
			const [one, a, b, two] = form === 0 ? [match[1], match[2], match[4], match[3]] : [match[1], match[2], match[3], match[4]]
			if (other || one === two) continue
			scores.push({ at: match.index ?? 0, first: figure(a), second: figure(b), ordered: [Number(one), Number(two)], form: 'state' })
		}
	}
	for (const [whole, a, one, b, two] of text.matchAll(EACH_SCORE)) {
		if (!other && one !== two)
			scores.push({ at: text.indexOf(whole), first: figure(a), second: figure(b), ordered: [Number(one), Number(two)], form: 'state' })
	}
	if (scores.length > 0 || other) return scores
	for (const match of text.matchAll(ANY_SCORE)) {
		const at = match.index ?? 0
		const level = match[2] === ' igual'
		if (!level && match[3] === undefined) continue
		const [first, second] = [figure(match[1]), level ? figure(match[1]) : figure(match[3])]
		const after = text.slice(at + match[0].length)
		if (first > 9 || second > 9 || NOT_A_SCORE.test(after)) continue
		// "de um a um", "5 a 10 metros", "um a um os jogadores": counted, not scored.
		if (match[2] === ' a ' && /\b(?:de|entre|cerca de|uns|passar|passe de|minuto|minutos) $/.test(text.slice(0, at))) continue
		if (match[1] === 'um' && match[3] === 'um' && /^ (?:os|as|cada|vao)/.test(after)) continue
		const team = firstMark(text, LEADS)
		const behind = team === undefined ? firstMark(text, TRAILS) : undefined
		const form = MADE.test(text.slice(0, at)) ? 'made' : 'state'
		if (behind !== undefined) scores.push({ at, first: Math.min(first, second), second: Math.max(first, second), team: behind, form })
		else if (team !== undefined) scores.push({ at, first: Math.max(first, second), second: Math.min(first, second), team, form })
		else scores.push({ at, first, second, form })
	}
	const nil =
		/\b(?:empate|igualdade|esta tudo empatado) a (?:zero|0)(?: golos| bolas)?\b|\b(?:mantem-se|continua|persiste|segue) o nulo|\bnulo no marcador/.exec(
			text,
		)
	if (nil && scores.length === 0) scores.push({ at: nil.index, first: 0, second: 0, form: 'state' })
	const drawn = /\b(?:empatad[oa]s?|empate|igualdade) a (uma?|\d)(?: golos?| bolas?)?\b(?! 0)/.exec(text)
	if (drawn && scores.length === 0) scores.push({ at: drawn.index, first: figure(drawn[1]), second: figure(drawn[1]), form: 'state' })
	return scores
}

// ── Taken back, confirmed, reviewed ───────────────────────────────────────────

const ANNULLED = [
	/\b(?:golo|gol|lance|tento)(?: [a-z0-9T]+){0,4}? (?:e |foi |esta |fica |vai ser |acaba por ser )?(?:anulado|invalidado|invalido)\b/,
	/(?:^|\b(?:arbitro|N\d+|var|assistente|juiz) )(?:anula|anulou|invalida|invalidou)(?=$|,| e\b)/,
	/\b(?:anula|anulou|invalida|invalidou|anulam|tira|tirou)(?:-se)?(?: (?:o|a|este|esse|mesmo|ao|do|T\d+))* gol[a-z]*/,
	/\b(?:esta|e|foi|fica|vai ser|vai mesmo ser|acaba por ser|acabou por ser)(?: mesmo)? (?:anulad[oa]|invalidad[oa])\b/,
	/\bnao (?:conta|contou|vale|valeu|vai contar|vai valer)(?=$|,| (?:o golo|este golo|para|por))/,
	/^(?:e )?(?:golo )?anulad[oa]\b/,
]
const ANNULLED_BEFORE =
	/\b(?:teve|tem|tinha|viu|ja|aquele|depois do|apos o|pedi[au]|pedem|reclam\w+|pode|podia|se|para|por|duvida[s]?|sera|vai ser analisado se)(?: [a-z]+){0,3} $/
const CONFIRMS =
	/\b(?:(?:golo|penalti|grande penalidade|decisao|lance|expulsao)(?: [a-zT0-9]+){0,3} (?:confirmad[oa]|validad[oa]|valid[oa]|legal|mantid[oa])|(?:confirma|confirmou|valida|validou|mantem|manteve|confirmam)(?:-se)?(?: mesmo)?(?: que (?:e|ha))? ?(?:o |a )?(?:golo|penalti|decisao|grande penalidade|expulsao)|(?:esta|e|foi|fica) (?:mesmo )?(?:confirmad|validad)[oa]|(?:o golo )?(?:conta|vale|vai contar|vai valer) mesmo|o golo (?:conta|vale|vai contar|vai valer)|e mesmo golo|golo limpo|tudo (?:legal|limpo|ok|regular)|(?:var|imagens) (?:confirma|confirmam)|decisao (?:confirmada|mantida)|manda seguir)\b/
const VAR_WORD = /\b(?:var|video arbitro|videoarbitro|video arbitragem|videoarbitragem)\b/
const REVIEWS =
	/\b(?:(?:var|video ?arbitro)(?: [a-zN0-9]+){0,4} (?:analisa|analisar|rever|reve|ver|verifica|verificar|avaliar|avalia|checar|checa|chama|chamou|chamar|pede|pediu|alerta|alertou|interv[ei]\w+|em acao|a trabalhar|comunica|recomenda|recomendou)|(?:espera|decisao|indicacao|indicacoes|chamada|resposta|confirmacao|intervencao|analise|consulta|conversa) d[oa] (?:var|video ?arbitro)|(?:vai|vamos|foi|chamado|ir|esta|corre|dirige-se|desloca-se)(?: [a-z]+){0,3} (?:monitor|ecra|consultar o var|consultar as imagens|rever o lance|rever as imagens|ver as imagens|rever a jogada)|vamos ao var|vai ao var|recorre ao var|(?:lance|golo|jogada|penalti)(?: [a-z]+){0,3} (?:a ser|em) (?:analis\w+|revis\w+|revist\w+|avaliad\w+|verificad\w+|analise)|revisao d[eo] (?:lance|golo|penalti|var)|(?:arbitro|N\d+)(?: [a-z]+){0,3} (?:mao|dedo) no (?:ouvido|auricular)|em comunicacao com (?:o )?(?:var|video))\b/
const NO_REVIEW = /\b(?:sem|nem|nao (?:ha|houve|existe|tem)|se|caso|hoje|no|na|cabine|equipa|sera|vai ser o)(?: [a-z]+){0,2} $/
const ABOUT_PENALTY = /\b(?:penalti|grande penalidade|mao na area|mao na bola|possivel mao|possivel falta na area)\b/

/** The speech engine hears "o VAR" as "o bar". */
export function hearVar(text: string) {
	return text.replace(/\b(o|do|ao|pelo|no) bar\b(?= (?:esta|vai|confirm|anul|cham|analis|interv|diz|manda|pede|a analis|a ver))/g, '$1 var')
}

export function reviewCues(text: string, asked: boolean): Cue[] {
	const cues: Cue[] = []
	const about = ABOUT_PENALTY.test(text)
		? 'penalty'
		: /\b(?:vermelho|amarelo|expuls\w+|cartao)\b/.test(text)
			? 'card'
			: /\bgol[a-z]*\b|fora de jogo/.test(text)
				? 'goal'
				: undefined
	for (const pattern of ANNULLED) {
		const match = pattern.exec(text)
		if (!match || asked) continue
		const { before } = clauseAround(text, match.index, match.index + match[0].length)
		if (/\bnao $/.test(text.slice(0, match.index)) && !match[0].startsWith('nao')) continue
		const goal = /gol|tento/.test(match[0]) || about === 'goal' || about === undefined
		cues.push({
			kind: goal ? 'disallowed' : 'noPenalty',
			at: match.index,
			weight: ANNULLED_BEFORE.test(`${before} `) ? 0 : /gol|tento/.test(match[0]) ? 2 : 1,
			about,
			team: captured(rule('(?:ao|a|do|da|para) <T>').exec(text)),
		})
		break
	}
	if (
		/\b(?:reverte|revertid[oa]|revertida|volta atras|retira|retirad[oa]|afinal nao ha|ja nao ha|anula|anulad[oa]|nao ha)(?: [a-z]+){0,4} (?:penalti|grande penalidade)|\b(?:penalti|grande penalidade)(?: [a-z]+){0,2} (?:anulad|revertid|retirad)/.test(
			text,
		) &&
		!asked
	) {
		cues.push({ kind: 'noPenalty', at: 0, weight: 1, about: 'penalty' })
	}
	const confirmed = CONFIRMS.exec(text)
	if (confirmed && !asked && cues.length === 0 && !/\b(?:nao|se|falta|espera|para|ate)(?: [a-z]+){0,2} $/.test(text.slice(0, confirmed.index))) {
		cues.push({ kind: 'confirmed', at: confirmed.index, weight: VAR_WORD.test(text) ? 2 : 1, about })
	}
	const review = REVIEWS.exec(text)
	if (review && cues.length === 0 && !NO_REVIEW.test(text.slice(0, review.index))) cues.push({ kind: 'review', at: review.index, weight: 2, about })
	return cues
}

// ── Penalties ─────────────────────────────────────────────────────────────────

const PENALTY = /\b(?:penalti|penalty|penal(?=$|,)|penalidade(?= para (?:[oa] )?T\d)|grande penalidade|castigo maximo)\b/g
const PENALTY_GIVEN =
	/(?:^|\b)(?:e|ha|agora|sim|temos|vai haver|e mesmo|novo|outro|segundo|mais um|(?:assinala|assinalad[oa]|assinalou|marca|marcad[oa]|marcou|apita|apitad[oa]|apitou|da|deu|concede|concedeu|decreta|confirma|confirmad[oa]|manda marcar|ganha|ganhou|conquista|conquistou|comete|cometeu|faz|fez|aponta para)(?: (?:N\d+|T\d+|P\d+|mesmo|o arbitro|entao))*(?: uma| um| o| a)?(?: marca d[eao]| ponto d[eao])?|aponta para a marca d[eao])$/
const PENALTY_NOT =
	/\b(?:nao|nem|sem|ped(?:e|em|iu|ia|iam|iram|ir|ido|idos)|reclam\w+|protest\w+|seria|era|podia|poderia|pode|podiam|possivel|eventual|duvida[s]?|parece\w*|havia|houvesse|se|caso|ficou|ficar|perdoad[oa]|queria\w*|querem|lance de|alegad[oa]|suposto|suposta|simul\w+|analis\w+|rever|ver se|em caso|marcador d[eo]|especialista|depois d[eo]|apos|antes d[eo]|aquele|aquela|n[oa]|golo d[eo]|gol[a-z]*(?: [a-zPT0-9]+){0,4} de|ate)(?: [a-z]+){0,3} $/
const TAKERS = [
	rule(
		'<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,4}?(?:vai (?:bater|marcar|cobrar|converter|tentar|para a (?:marca|bola)|assumir)|encarregado|chamado|assume|pega na bola|agarra na bola|coloca a bola|na marca|parte para a bola|na bola|prepara-se|frente a frente|contra)\\b',
	),
	rule(
		'(?:vai (?:bater|marcar|cobrar|converter|ser)|chamad[oa](?: a| para)?(?: [a-z]+){0,2}|encarregado|frente a frente|na bola|na marca(?: d[ao])?(?: [a-z]+){0,2}|parte(?: para a bola)?|avanca|assume|corre)(?: a grande penalidade| o penalti)?(?: e| esta|,)? <P>',
	),
]
const WON_BY = [
	rule(
		'(?:sobre|derruba|derrubou|derrubad[oa]|rasteira|carga sobre|travad[oa]|agarra|sofrid[oa] por|ganh[oa] por|conquistad[oa] por|ceifa|ceifou|atropela) <P>',
	),
	rule('<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,2}(?:derrubad[oa]|travad[oa]|carregad[oa]|rasteirad[oa]|agarrad[oa]|sofre|sofreu|ganha|conquista|cai|caiu)\\b'),
]
const GIVEN_AWAY_BY = [
	rule(
		'(?:cometid[oa] por|mao(?: na bola)? d[eoa]|braco d[eoa]|falta d[eoa]|entrada d[eoa]|(?:penalti|penalidade) d[eoa]|imprudencia d[eoa]|derrubad[oa] por|travad[oa] por) <P>',
	),
	rule('<P> (?:[a-z]+ ){0,3}(?:derruba|derrubou|com a mao|com o braco|comete|cometeu|rasteira|rasteirou|agarra|agarrou|ceifa|toca com|joga com a mao)\\b'),
]
const PENALTY_FOR = [
	rule('(?:penalti|penalidade|maximo)(?: [a-z]+){0,3} (?:para|a favor d[eoa]|favoravel a[o]?|d[oa]s?) <T>'),
	rule('T(\\d+) (?:[a-z]+ ){0,3}(?:ganha|conquista|beneficia|tem|dispoe|com)(?: [a-z]+){0,3} (?:penalti|grande penalidade)'),
]
const PENALTY_AGAINST = [rule('(?:contra|castiga|penaliza|area d[eoa]) <T>')]
const MISSED = rule(
	'\\b(?:falha|falhou|desperdica|desperdicou|perde|perdeu|defende|defendeu|parou|trava|travou|atira ao lado|manda ao lado)(?: [a-zPN0-9]+){0,3} (?:penalti|grande penalidade|castigo maximo)|\\b(?:penalti|grande penalidade)(?: [a-z]+)? (?:falhad[oa]|defendid[oa]|desperdicad[oa]|ao poste|a trave|a barra|por cima|ao lado|perdid[oa])',
)
const MISS =
	/\b(?:falha|falhou|desperdica|desperdicou|permite a defesa|permitiu a defesa|defende|defendeu|defesa|nas maos|ao poste|a trave|a barra|no poste|na trave|na barra|no ferro|ao lado|por cima|para fora|para as nuvens|para a bancada)\b/
const SHOOTOUT = /\b(?:desempate|serie|marcacao d[eao]s|cobranca d[eao]s)\b/

export function penaltyCues(text: string, asked: boolean): Cue[] {
	const cues: Cue[] = []
	const missed = MISSED.exec(text)
	if (
		missed &&
		!asked &&
		!/\b(?:nao|nunca|ja|nem|quase|se|pode|vai)(?: [a-zP0-9]+)? $/.test(text.slice(0, missed.index)) &&
		!PAST.test(text.slice(missed.index + missed[0].length))
	) {
		cues.push({ kind: 'penaltyMissed', at: missed.index, weight: 2, player: actorBefore(text, missed.index), manner: 'penalty' })
	}
	for (const match of text.matchAll(PENALTY)) {
		if (missed) break
		const at = match.index ?? 0
		const { before, after } = clauseAround(text, at, at + match[0].length)
		if (SHOOTOUT.test(before) || /^(?:[a-z]+ ){0,3}[OL]\b/.test(after)) continue
		const given = (before === '' || PENALTY_GIVEN.test(before)) && !PENALTY_NOT.test(`${before} `) && !asked && !PAST.test(after)
		const player = firstMark(text, WON_BY)
		const rival = firstMark(text, GIVEN_AWAY_BY)
		const team = firstMark(text, PENALTY_FOR)
		cues.push({
			kind: 'penalty',
			at,
			weight: given ? 2 : 0,
			team,
			against: team === undefined ? firstMark(text, PENALTY_AGAINST) : undefined,
			other: player,
			rival,
			another: /\b(?:novo|outro|segundo|mais um)$/.test(before),
		})
		break
	}
	const taker = firstMark(text, TAKERS)
	if (taker !== undefined) cues.push({ kind: 'taker', at: 0, weight: 0, player: taker })
	const miss = missed ? null : MISS.exec(text)
	if (miss && !asked && !/\b(?:nao|nem|sem|para) $/.test(text.slice(0, miss.index)))
		cues.push({ kind: 'miss', at: miss.index, weight: 1, player: actorBefore(text, miss.index), manner: 'penalty' })
	return cues
}
