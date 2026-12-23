/** Added: everything else that happens in play, in one marked sentence: shots, corners, cards, changes… */
import type { Cue, Roles } from './cues'
import { actorBefore, captured, clauseAround, firstMark, rule } from './grammar'
import { FOULER } from './extract-people'
import type { Manner, ShotOutcome } from './types'

// ── Who did what, and how ─────────────────────────────────────────────────────

const FINISHES =
	'marca|marcou|bisa|bisou|finaliza|finalizou|encosta|encostou|empata|empatou|reduz|reduziu|(?:inaugura|inaugurou|abre|abriu)(?: o marcador| o ativo)|aumenta|amplia|converte|converteu|fuzila|fuzilou|pica a bola|picou a bola|emenda|emendou|desvia|desviou|cabeceia|cabeceou|remata|rematou|atira|atirou|dispara|disparou|nao falha|nao falhou|nao perdoa|nao perdoou|faz (?:o|mais um)|fez (?:o|mais um)|aparece|apareceu'
/** "Passa por P1", "servido por P1": who is named after "por" did not score. */
const PAST_SOMEONE =
	'\\b(?:pass(?:a|ou|ar|ando)|(?:servid|assistid|solicitad|desmarcad|isolad|lancad|batid|cobrad|executad|derrubad|travad|pressionad|perseguid|acompanhad|vigiad|substituid|rendid|sofrid)[oa])'
const SCORER = [
	rule(
		'gol[a-z]*(?:(?: (?!passe|cruz|assist|canto|centro|erro|oferta|livre)[a-z0-9]+){0,4}| (?:do|da|de|dos|das) T\\d+)* (?:de|do|da|por|por intermedio de|e de|foi de) <P>',
	),
	rule(
		`\\b(?:marca|marcou|bisa|bisou|assina|assinou|aponta|apontou|empata|empatou|reduz|faz (?:o|mais um)|fez (?:o|mais um))(?: (?!canto|livre|falta|penalti|passe|de|sobre|por|assist)[a-z0-9-]+| T\\d+| de cabeca| de penalti| de livre| por intermedio de| por){0,4} <p>(?! (?:sofre|assiste|cruza|serve))`,
	),
	rule(
		`<P>(?:,[^PN,]{0,30},)?(?: (?:e|ja|que|ele|de novo|outra vez|volta a|la|so|sozinho|recebe|roda|domina|entra|sem marcacao|de cabeca|de primeira|isolado))* (?:${FINISHES})\\b`,
	),
	rule(
		`\\b(?:autoria de|assinad[oa] por|obra de|marcador(?: do golo)?(?: e| foi)?|nome d[eoa]|assinatura de|quem marca e|quem marcou foi|(?<=^|, |gol[a-z]* )(?:foi|e)|(?<!${PAST_SOMEONE} )por|por intermedio de|apontado por|marcado por|autor do golo(?: e| foi)?) <p>(?= (?:quem|que) (?:marc|fa|fe|fin|rem|cab|apar)|<end>| (?:o autor|a marcar|a finalizar|a encostar))`,
	),
	rule('\\bgol[a-z]*(?: (?:do|da|de) T\\d+)?(?: (?!foi)[a-z0-9]+){0,3}, (?:e )?(?:d[eoa] |por |marca )?<P>(?=$|,| (?:de|do|da|com|na|no|aos|a)\\b)'),
	rule('^(?:(?:e|e o|o|grande|inevitavel|sempre|ele|outra vez|mais uma vez|senhor),? )*<p>(?:,| de cabeca,?| de penalti,?| e)* (?:e )?gol[a-z]*'),
]
/** Which of them says it outright: "golo de P0", "da autoria de P0". */
const DECLARES = new Set([0, 3])
const ASSIST = [
	rule('\\b(?:assistencia|assistencia foi|assistencia e|assiste|assistiu)(?: (?!para|sobre)[a-z]+){0,3}(?: (?:de|do|da|por))? <p>'),
	rule(
		'\\b(?:passe|cruzamento|centro|servico|oferta|toque|desmarcacao|cruzado|passe atrasado)(?: (?!para|sobre|contra|falhado|errado)[a-z]+){0,4} (?:de|do|da|por|e de|foi de) <P>',
	),
	rule('\\b(?:servid[oa]|assistid[oa]|solicitad[oa]|desmarcad[oa]|isolad[oa]|lancad[oa]) por <P>'),
	rule('\\b(?:canto|livre|lancamento)(?: [a-z]+){0,2} (?:batido|cobrado|marcado|apontado|executado)(?: [a-z]+){0,2} por <P>'),
	rule('<P>(?:,[^PN,]{0,30},)? (?:e |ja |que |a |quem |de novo )*(?:assiste|assistiu|serve|serviu|oferece|ofereceu|assistir|assistencia)\\b'),
	rule('<P>(?: [a-z]+){0,4},? a (?:servir|assistir|oferecer|isolar) (?:o golo a[o]? |a[o]? )?(?:o |a )?P\\d'),
]
const CROSSER = rule(
	'<P>(?:,[^PN,]{0,30},)?(?: (?!para|sobre)[a-z]+){0,4} (?:cruza|cruzou|centra|centrou|mete|meteu|coloca|colocou|toca|tocou|passa|passou|isola|isolou|lanca|lancou|descobre|descobriu)\\b(?! por)',
)
const SHOT_WORD =
	'(?:remat(?:a|ou|e)|atir(?:a|ou)|dispar(?:a|ou|o)|cabece(?:ia|ou|amento)|cabecada|chut(?:a|ou|o)|tiro|finaliza(?:cao|ndo)?|finalizou|pontape|desvio|tentativa|bomba|bicicleta|livre direto|desvia|encosta|emenda)'
const SHOOTER_AFTER = rule(
	`\\b${SHOT_WORD}(?: (?!bloque|defend|defesa|contra|para|sobre|e|mas|agarra|segura|encaixa|corta|ao|a|na|no|por|canto|gol)[a-z]+| de (?:longe|primeira|cabeca|fora da area|pe direito|pe esquerdo|meia distancia|muito longe|trivela|bicicleta|ressaca))*(?: (?:de|do|da))? <P>`,
)
const KEEPER = [
	rule(
		'\\b(?:defe(?:sa|nde|ndeu|sas)|intervencao|parada|estirada|voo|palmada)(?: (?!para|d[eoa]\\b|sobre|o\\b|a\\b|e\\b|que)[a-z]+){0,3}(?: (?:de|do|da))? <P>',
	),
	rule(
		'\\b(?:segura|agarra|encaixa|trava|voa|recolhe|soca|nega|tira|maos d[eoa]|figura d[eoa]|atento|atenta|bem|bate|batido|vence|perante|frente a|guarda redes)(?: [a-z]+){0,2} <p>',
	),
	rule(
		'<P>(?:,[^PN,]{0,30},)? (?:[a-z]+ ){0,2}(?:defende|defendeu|segura|agarra|encaixa|voa|trava|nega|soca|recolhe|a defender|com (?:uma |outra )?(?:[a-z]+ )?defesa|faz (?:uma |a )?(?:[a-z]+ )?defesa)\\b',
	),
]
const NAMED =
	/^(?:(?:e|e o|e a|o|a|grande|inevitavel|sempre|ele|outra vez|mais uma vez|senhor|enorme|que|jogador|capitao|gol[a-z]*|do T\d+|T\d+|de|do|claro|o inevitavel|foi|e ele),? ?)*P(\d+)(?:,? P\d+|,? (?:de cabeca|de penalti|outra vez|claro|ele|o goleador|o homem golo|o capitao|o suspeito do costume))*,?$/

const MANNERS: [Manner, RegExp][] = [
	['penalty', /\b(?:(?:de|do) (?:penalti|grande penalidade)|(?:da|na) marca d[aeo]s? (?:grande penalidade|penalti|onze metros|11 metros)|converte|na conversao|na cobranca d[ao] (?:penalti|grande penalidade))\b/],
	['freeKick', /\b(?:(?:de|em) livre(?: direto)?|livre direto|na (?:cobranca|marcacao|execucao|conversao) d[eo] (?:um )?livre)\b(?! (?:de marcacao|transito))/],
	['header', /\b(?:de cabeca|cabeceia|cabeceou|cabeceamento|cabecada|a cabecear|de cabecada)\b/],
	['overhead', /\bbicicleta\b/],
	['chip', /\b(?:de chapeu|um chapeu|em chapeu|chapelada|pica a bola|picou a bola|picada|por cima do guarda redes)\b/],
	['volley', /\b(?:de volei|sem deixar cair|a meia volta|de moinho)\b/],
	['longRange', /\b(?:de (?:muito )?longe|de fora da area|do meio da rua|(?:a|de) (?:meia|longa) distancia|a (?:2[2-9]|3\d|4\d) metros|do meio campo)\b/],
	['tapIn', /\b(?:encosta|encostou|so teve de encostar|so encostar|a boca da baliza|em cima da linha|na pequena area)\b/],
	['counter', /\b(?:contra ?ataque|contra ?golpe|transicao rapida|ataque rapido)\b/],
	['corner', /\b(?:na sequencia d[eo] (?:um )?(?:pontape de )?canto|apos (?:um )?(?:pontape de )?canto|canto direto|depois d[eo] (?:um )?(?:pontape de )?canto)\b/],
	['solo', /\b(?:jogada individual|passa por (?:um|2|3|4|toda a gente|todos)|slalom|arrancada individual|deixa (?:2|3|4|varios) (?:adversarios )?para tras)\b/],
] // prettier-ignore

/** Said of a shot as much as of a goal; the first one heard is what matters. */
export function mannerIn(text: string): Manner | undefined {
	let first: Manner | undefined
	let at = Infinity
	for (const [manner, pattern] of MANNERS) {
		const match = pattern.exec(text)
		// The ways of ending a move, before the kind of move it was.
		const place = match ? match.index + (/counter|corner|solo/.test(manner) ? 1000 : 0) : Infinity
		if (place < at) [first, at] = [manner, place]
	}
	return first
}

/** "Rios remata, defende, Pavlidis encosta": the last of several who may have scored. */
function scorerIn(text: string): [number | undefined, boolean] {
	for (const [index, pattern] of SCORER.entries()) {
		const all = index === 2 ? [...text.matchAll(new RegExp(pattern.source, 'g'))].pop() : pattern.exec(text)
		const mark = captured((all as RegExpExecArray | undefined) ?? null)
		if (mark !== undefined) return [mark, DECLARES.has(index)]
	}
	return [undefined, false]
}

export function rolesIn(text: string): Roles {
	const manner = mannerIn(text)
	if (!text.includes('P')) return manner ? { manner } : {}
	const assist = firstMark(text, ASSIST)
	const [scorer, declared] = scorerIn(text)
	const shot = new RegExp(`\\b${SHOT_WORD}\\b`).exec(text)
	const before = shot ? actorBefore(text, shot.index) : undefined
	const crossed = /\b(?:cruza|cruzou|centra|centrou)\b/.exec(text)
	const keeper = firstMark(text, KEEPER)
	// "Mora de fora da área, e Rui Silva a defender": nobody said "remate".
	const beaten = keeper === undefined || shot ? undefined : actorBefore(text, text.indexOf(`P${keeper}`), 50)
	const shooter = captured(SHOOTER_AFTER.exec(text)) ?? before ?? beaten
	return {
		scorer: scorer !== assist ? scorer : undefined,
		declared: declared && scorer !== assist,
		assist,
		crosser: captured(CROSSER.exec(text)) ?? (crossed ? actorBefore(text, crossed.index, 90) : undefined),
		shooter: shooter !== keeper ? shooter : undefined,
		keeper,
		named: captured(NAMED.exec(text)),
		fouler: /falta|entrada|carga|rasteir|derrub|pis|agarr|puxa|atinge|trav|carreg|cotovel|mao|carrinho/.test(text) ? firstMark(text, FOULER) : undefined,
		manner,
	}
}

// ── Shots and chances ─────────────────────────────────────────────────────────

const SHOT =
	/\b(?:remat(?:a|ou|e)|atir(?:a|ou)|dispar(?:a|ou|o)|cabece(?:ia|ou|amento)|cabecada|chut(?:a|ou)|tiro|finaliza(?:cao)?|finalizou|bomba|pontape de (?:bicicleta|ressaca|moinho)|livre direto)\b/g
/** "Vai tentar de longe, sai à figura", "não esteve assim tão longe, Rios": a shot without the word. */
const TRIED = /\btent(?:a|ou|ar)(?:-se)?(?: a sorte)?(?: de| do)? (?:longe|meia distancia|fora da area)\b/
const NEARLY = /\bnao (?:esteve|passou|andou|ficou|saiu|foi)(?: (?:assim|muito|tao|la))* longe\b(?! d[aoe])/
const SHOT_NOT =
	/\b(?:nao|nem|sem|para|pode|podia|poderia|vai|ia|tenta|tentou|procura|procurou|quer|queria|prepara|preparou|deixa|pedia-se|pedia|angulo d[eo]|linha d[eo]|espaco para|zona d[eo]|posicao d[eo]|bloqueia|bloqueou|evita|impede|depois d[eo]|apos|antes d[eo]|ja|numero d[eo]|sim|ultimo|unico|falta d[eo])(?: (?:o|um|a|esse|qualquer|consegue|conseguiu|muito|fazer|chegar ao|primeiro|segundo))* $/
const OUTCOMES: [ShotOutcome, RegExp][] = [
	['post', /\b(?:(?:ao|no|a|na|o|ha|bate no|bola no|devolve o|acerta no|acertou no) (?:poste|trave|barra|ferro|ferros|travessao)\b(?! (?:mais|contrario|esquerdo d[ao] area|esta))|(?:estremece|abana|treme) a? ?(?:baliza|barra|trave))/],
	['saved', /\b(?:(?<!\b(?:costas|atras|frente|meio) d[ae] )defes[a](?! (?:do|da|dos|das) T|s? central| (?:contraria|adversaria|toda|esta|estava|corta|alivia|afasta|recupera|subida|muito))|defende|defendeu|nas maos|as maos|a figura|(?:segura|agarra|encaixa|voa|trava|nega|soca)(?: [a-z]+){0,2} (?:P\d+|o guarda redes|o guardiao|o keeper)|(?:P\d+|guarda redes|guardiao) (?:segura|agarra|encaixa|voa|trava|nega|soca|recolhe|faz a mancha|tira|estica)|para canto o guarda redes)\b/],
	['blocked', /\b(?:bloquead[oa]|bloqueia|bloqueou|prensad[oa]|(?:contra|bate em|bate num|nas pernas d[eo]|embate em|intercetad[oa] por|desviad[oa] por) (?:o |a |um )?(?:P\d+|defesa|defesas|defensor|central|corpo|pernas|adversario|muralha|barreira)|na barreira|na muralha|na defesa|corta(?:do)? (?:o |a )?(?:P\d+|defesa|central)|desvia num|ressalta)\b/],
	['over', /\b(?:por cima(?! d[aoe]s? (?:defesa|defesas|P\d|barreira|adversari|guarda))|sobre a (?:trave|barra|baliza)|para a bancada|para as nuvens|(?:muito|bastante|demasiado|bem) alt[oa]|para a lua|a sobrevoar)\b/],
	['wide', /\b(?:remat(?:a|e|ou),? quase|ao lado(?! d(?:e|o|a|ele|ela|os) (?!baliza|poste|alvo))|para fora|(?:rente|junto|encostad[oa]|perto) a?[do]? ?(?:ao |o )?(?:poste|ferro)|rasar o (?:poste|ferro)|malhas? lateral|malhas? laterais|desenquadrad[oa]|pela linha (?:de fundo|final)|falha o alvo|falhou o alvo|passa perto|passou perto|bem perto|torto|torta)\b/],
] // prettier-ignore
const LOUD_POST = rule(
	'^<p>,? (?:ao|no|a|na) (?:poste|trave|barra|ferro)<end>|^(?:(?:a )?bola |e |que |foi )*(?:ao|no|a|na) (?:poste|trave|barra|ferro)<end>|\\b(?:bola|manda|mandou|acerta|acertou|bate|bateu|esbarra|esbarrou|devolve[a-z]*|atirou|atira)(?: [a-zP0-9]+){0,3} (?:ao|no|a|na|o) (?:poste|trave|barra|ferro|ferros|travessao)\\b',
)
const BY_THE_POST = /\b(?:segundo|primeiro|junto ao|perto do|rasar o|rente ao|ao lado do|longe do) (?:poste|ferro)/
/** "Uma grande defesa de Lammens e um grande lance de McBurnie". */
const MOVE_OF = rule('\\b(?:lance|jogada|iniciativa|trabalho|movimento)(?: (?:de|do|da))? <P>')
const GREAT_SAVE = rule(
	[
		'\\b(?:que|grande|enorme|excelente|boa|bela|magnifica|incrivel|extraordinaria|outra|tremenda|fantastica|monumental|soberba) (?:[a-z]+ )?defesa',
		'\\bdefesa (?:enorme|fantastica|incrivel|extraordinaria|monumental|de recurso|incompleta|apertada|para canto|a 2 tempos|segura|atenta|facil)',
		'\\bdefende (?:<p>|o guarda redes|para canto|a 2 tempos)',
		'<p> (?:defende|defendeu|segura|encaixa|agarra)(?:<end>| (?:para canto|a 2 tempos|com|sem|bem|o remate|a bola|em 2 tempos))',
	].join('|'),
)

export function outcomeIn(text: string): ShotOutcome | undefined {
	let first: ShotOutcome | undefined
	let at = Infinity
	for (const [outcome, pattern] of OUTCOMES) {
		const match = pattern.exec(text)
		if (!match || match.index >= at) continue
		if (outcome === 'post' && /\b(?:junto|rente|perto|lado|rasar|segundo|primeiro)(?: [a-z]+)? $/.test(text.slice(0, match.index))) continue
		if (/\bnao(?: [a-z]+)? $/.test(text.slice(0, match.index))) continue
		first = outcome
		at = match.index
	}
	return first
}

const CHANCE = [
	/\b(?:que|grande|enorme|excelente|clara|flagrante|soberana|soberba|incrivel|melhor|tremenda|clarissima|boa) (?:e |[a-z]+ )?(?:oportunidade|ocasiao|perdida|chance)\b(?! (?:para (?:ver|ouvir|mexer|descansar|os adeptos|quem)|d[eo] (?:ver|ouvir|negocio)))/,
	/\b(?:oportunidade|ocasiao|chance)(?: [a-z]+){0,2} (?:para|do|da|de) (?:o |a )?(?:golo para )?(?:o |a )?[TP]\d/,
	/\b(?:falha|falhou|desperdica|desperdicou|falhanco)(?: [a-zP0-9]+){0,5} (?:isolad[oa]|na cara|cara a cara|baliza aberta|escancarada|oportunidade|ocasiao|a boca da baliza)\b/,
	/\b(?:P\d+|esta|fica|ficou|aparece|surge)(?: [a-z]+)? (?:completamente |totalmente )?isolad[oa]\b/,
	/\b(?:cara a cara|frente a frente|na cara) (?:com|do|de|perante) (?:o |a )?(?:P\d|guarda redes|guardiao|golo)/,
	/P\d+ nao (?:consegue|conseguiu|chega a|chegou a) (?:finalizar|rematar|desviar|encostar|emendar)\b/,
	/\bincrivel (?:falhanco|falha)|\bfalhanco\b|\bcomo e que (?:isto|a bola|esta bola) nao (?:entra|entrou|foi)|\btira(?:da)?(?: [a-zP0-9]+){0,3} (?:em cima d[ea]|sobre a) linha/,
]
const MISSED = /\b(?:nao (?:consegu|cheg|entr|foi)|falh|desperdic|perdida)/
const CHANCE_NOT = /\b(?:nao|nem|sem|poucas|nenhuma|a|foi a|teve a|tiveram|criou|criaram|primeira parte|ja teve|teve|houve|pode ser|mais uma) $/
const CHANCE_PLAYER = [
	rule(
		'\\b(?:oportunidade|ocasiao|chance|perdida|falhanco|falha|falhou|desperdica|desperdicou|isolad[oa])(?: (?!sobre|perante|com|frente|contra)[a-z]+){0,3} <P>',
	),
	rule('<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,4}(?:isolad[oa]|falha|falhou|desperdica|desperdicou|na cara|cara a cara|frente a frente|perdeu|perde|nao (?:consegue|conseguiu|chega a|chegou a) (?:finalizar|rematar|desviar|encostar|emendar))\\b'),
]
const FOR = rule('\\b(?:para|d[oa]s?|de|a favor d[eoa]) <T>')
const SUBJECT_TEAM = rule('<T>(?: [a-z]+){0,4} (?:remata|atira|dispara|tenta|a rematar|perto|ameaca|cria|falha)')

const FACING = rule('\\b(?:guarda redes|guardiao|baliza|defesa|defesas|defensiva|area|redes|trave|poste|barra|ferro) d[oa]s? <T>')

/** An offence or an outcome that is somebody else's doing: "corta Otamendi para canto". */
const CLEARED_BY = [
	rule(
		'\\b(?:cort(?:a|ou|e d[eoa])|afast(?:a|ou)|alivi(?:a|ou)|desvi(?:a|ou|o d[eoa])|ced(?:e|eu|ido por)|tir(?:a|ou)|despach(?:a|ou)|atras(?:a|ou)|defend(?:e|eu)|defesa d[eoa]|toca|intercet(?:a|ou)|soca|socou|palmada d[eoa]|sacudid[oa] por|sacode)(?: [a-z]+){0,2} <P>',
	),
	rule(
		'<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,3}(?:cort(?:a|ou|ar)|afast(?:a|ou|ar)|alivi(?:a|ou)|desvi(?:a|ou)|ced(?:e|eu)|tir(?:a|ou)|despach(?:a|ou)|defend(?:e|eu)|soca|sacode|manda a bola)\\b',
	),
]

export function shotCues(text: string, roles: Roles, asked: boolean): Cue[] {
	const cues: Cue[] = []
	const outcome = outcomeIn(text)
	// "O guarda-redes do Vitória defende": the shot is the other team's.
	const facing = captured(FACING.exec(text))
	const own = firstMark(text, [SUBJECT_TEAM, FOR])
	const team = own !== facing ? own : undefined
	const against = team === undefined ? facing : undefined
	for (const match of text.matchAll(SHOT)) {
		const at = match.index ?? 0
		const left = text.slice(0, at)
		if (SHOT_NOT.test(left) || /\b(?:remate|disparo|tiro) (?:de saida|livre)/.test(text.slice(at))) continue
		if (/^atir/.test(match[0]) && /^ (?:a toalha|para canto|as culpas|a bola para)/.test(text.slice(at + match[0].length))) continue
		// "o remate de Trincão", "aquele remate": the one already told, if there is one.
		const told = /\b(?:o|a|do|este|esse|aquele|deste|desse|no) $/.test(left) || asked
		const known = roles.shooter !== undefined || team !== undefined || outcome !== undefined
		cues.push({
			kind: 'shot',
			at,
			weight: told ? (outcome && !asked ? 1 : 0) : known ? 2 : 1,
			team,
			against,
			player: roles.shooter,
			other: outcome === 'saved' ? roles.keeper : undefined,
			manner: roles.manner,
			outcome,
			another: /\b(?:recarga|novo|outro|mais um|segundo|insiste|de novo|outra vez)\b/.test(text.slice(Math.max(0, at - 30), at + 30)),
		})
		break
	}
	if (cues.length === 0 && !asked) {
		const tried = TRIED.exec(text) ?? NEARLY.exec(text)
		if (tried && (outcome || (roles.named ?? actorBefore(text, text.length)) !== undefined))
			cues.push({
				kind: 'shot',
				at: tried.index,
				weight: roles.shooter !== undefined ? 2 : 1,
				outcome: outcome ?? 'wide',
				player: roles.shooter ?? actorBefore(text, text.length),
				other: outcome === 'saved' ? roles.keeper : undefined,
				team,
				against,
			})
		else if (LOUD_POST.test(text) && !BY_THE_POST.test(text))
			cues.push({
				kind: 'shot',
				at: 0,
				weight: 1,
				outcome: 'post',
				player: actorBefore(text, text.length) === roles.keeper ? undefined : actorBefore(text, text.length),
				manner: roles.manner,
				team,
				against,
			})
		else if (GREAT_SAVE.test(text) && outcome === 'saved')
			cues.push({
				kind: 'shot',
				at: 0,
				weight: roles.keeper !== undefined ? 1 : 0,
				outcome: 'saved',
				other: roles.keeper,
				player: roles.shooter ?? captured(MOVE_OF.exec(text)),
				against,
			})
		else if (outcome) cues.push({ kind: 'shot', at: 0, weight: 0, outcome, other: outcome === 'saved' ? roles.keeper : undefined })
	}
	if (asked) return cues
	for (const [index, pattern] of CHANCE.entries()) {
		const match = pattern.exec(text)
		if (!match || CHANCE_NOT.test(text.slice(0, match.index)) || /\b(?:oportunidades|ocasioes)\b/.test(match[0])) continue
		// "Isolado" alone may still end in a goal, or offside: the next words tell.
		cues.push({
			kind: 'chance',
			at: match.index,
			weight: index === 3 ? 1 : 2,
			player: firstMark(text, CHANCE_PLAYER) ?? roles.shooter,
			missed: MISSED.test(match[0]) || undefined,
			team,
			against,
			outcome,
			manner: roles.manner,
		})
		break
	}
	return cues
}

// ── Corners and offsides ──────────────────────────────────────────────────────

const CORNER = /\bcanto\b/g
const CORNER_NOT =
	/\b(?:(?:n?o|a?o|num|um|do) (?:mesmo )?canto (?:superior|inferior|direito|esquerdo|da baliza|da area|mais|do relvado|do ecra|contrario|alto)|canto (?:superior|inferior)|(?:colocad[oa]|colocou|coloca|remat\w+|atir\w+|bola|meter|pel[oa])(?: [a-z]+){0,3} (?:ao|no|para o) canto|encanto|canto d[eo] (?:cisne|sereia|galo)|em canto nenhum|canto a canto)\b/
const CORNER_GIVEN =
	/(?:^|\b)(?:e|ha|sai|novo|outro|mais um|mais 1|primeiro|segundo|terceiro|quarto|quinto|sexto|setimo|oitavo|ganha|ganhou|conquista|conquistou|consegue|cede|cedeu|para|assinala|marca|temos|resulta em|em|da|vem ai|agora|vai ser|pontape de|bate|cobra|marca|vai|afinal|surge|beneficia de|dispoe de|tem|com)(?: um| o| novo| outro| mais um)?(?: pontape de)?$/
const CORNER_TOLD =
	/\b(?:sequencia d[eo]|depois d[eo]|apos|n[oe]|antes d[eo]|d[eo]|aquele|desse|deste|nesse|neste|marcacao d[eo]|cobranca d[eo]|gol[a-z]* de|sem|quase|nao(?: e| ha| foi| da)?|pedi\w+|pede|pedem|podia ser|seria)(?: um| o)?(?: pontape de)?$/
const CORNER_TAKER = [
	rule('\\bcanto(?: (?!para|cedido|conquistado|ganho|sobre)[a-z]+){0,4}(?: (?:de|do|da|por|e))? <P>'),
	rule(
		'<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,4}(?:bate|bater|cobra|cobrar|marca|marcar|aponta|apontar|executa|ganha|ganhou|conquista|conquistou|arranca|consegue|tira|no)(?: [a-z]+){0,2} canto\\b',
	),
	rule('\\b(?:chamado|encarregado|vai|bate|cobra|marca)(?: [a-z]+){0,2} <P>(?= (?:[a-z]+ ){0,4}canto)'),
]
const CORNER_FOR = [
	rule('\\bcanto(?: [a-z]+){0,3} (?:para|a favor d[eoa]|d[oa]s?|conquistado por|favoravel a[o]?) <T>'),
	rule('T(\\d+) (?:[a-z]+ ){0,4}(?:ganha|conquista|beneficia|tem|dispoe|com|consegue|vai (?:bater|marcar)|volta a ter)(?: [a-z]+){0,4} canto\\b'),
	rule('(?:ganha|conquista|para) <T>(?: [a-z]+){0,4} canto\\b'),
]
const CORNER_AGAINST = [
	rule('T(\\d+) (?:[a-z]+ ){0,3}(?:cede|cedeu|alivia|corta|afasta)(?: [a-z]+){0,4} canto\\b'),
	rule('(?:cede|cedeu|contra|cedido pel[oa]|defesa d[oa]) <T>'),
]

export function cornerCues(text: string, asked: boolean): Cue[] {
	const cues: Cue[] = []
	if (CORNER_NOT.test(text)) return cues
	for (const match of text.matchAll(CORNER)) {
		const at = match.index ?? 0
		const clause = clauseAround(text, at, at + 5)
		const { after } = clause
		const before = clause.before.replace(/ ?\bpontape de$/, '')
		const team = firstMark(text, CORNER_FOR)
		const rival = firstMark(text, CLEARED_BY)
		const player = firstMark(text, CORNER_TAKER)
		const told = CORNER_TOLD.test(before) || asked || /^(?:foi|deu|resultou|tinha|veio)\b/.test(after)
		const given =
			before === '' ||
			CORNER_GIVEN.test(before) ||
			team !== undefined ||
			/^(?:batido|cobrado|marcado|apontado|curto|na esquerda|na direita|do lado|a esquerda|a direita)/.test(after)
		cues.push({
			kind: 'corner',
			at,
			weight: told ? 0 : given ? 2 : 1,
			team,
			against: team === undefined ? firstMark(text, CORNER_AGAINST) : undefined,
			player: player !== rival ? player : undefined,
			rival,
			another: /\b(?:novo|outro|mais um|segundo|terceiro|quarto|quinto|sexto)\b/.test(before),
		})
		break
	}
	return cues
}

const OFFSIDE = /\b(?:fora de jogo|posicao irregular|posicao adiantada|off ?side|impedimento)\b/
const OFFSIDE_NOT =
	/\b(?:nao(?: [a-z]+){0,2}|nem|sem|linha d[eo]|armadilha d[eo]|pode (?:haver|ser|estar)|podia (?:haver|ser|estar)|sera(?: que [a-z]+)?|duvidas?(?: [a-z]+){0,2}|ped(?:e|iu|em|iam|ia|iram|ido)|reclam\w+|regra d[eo]|lei d[eo]|ver se(?: [a-z]+){0,2}|possivel|eventual|escap(?:a|ou) a[o]?|evit(?:a|ou|ar)|sair d[eo]|sai d[eo]|parece\w*(?: [a-z]+){0,2}|se|tirar o|coloca\w*(?: [a-zP0-9]+)? em|cair? em|analis\w+|para|por causa d[eo]|milimetric\w+|havia|haveria|quase|antes d[eo]|aquele)(?: um| o| em| de)? $/
const OFFSIDE_PLAYER = [
	rule(
		'\\b(?:estava|estavam|esta|ficou|fica|partiu|parte|arrancou|surgiu|surge) (?:em |adiantad[oa],? )?(?:clar[oa] )?(?:fora de jogo|posicao irregular|posicao adiantada),? <p>',
	),
	rule('(?:fora de jogo|irregular|adiantada)(?: (?!sobre)[a-z]+){0,3} (?:a|ao|de|do|da|e de|e do) <P>'),
	rule('(?:apanhad[oa]|estava|esta|fica|ficou|parte|partiu|surge|aparece) <P>(?= (?:[a-z]+ ){0,2}(?:em|fora|adiantad))'),
	rule('<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,6}(?:em |estava |esta |adiantad[oa] |em clar[oa] )?(?:fora de jogo|posicao irregular|posicao adiantada)'),
	rule('(?:fora de jogo|posicao irregular), (?:de |do )?<P>'),
]
const OFFSIDE_TEAM = [
	rule('(?:fora de jogo|irregular)(?: [a-z]+){0,3} (?:a|ao|de|do|da|dos|as|aos|para) <T>'),
	rule('(?:ataque|jogador|avancado|homem) d[oa] <T>(?: [a-z]+){0,4} (?:fora de jogo|irregular)'),
	rule('T(\\d+) (?:[a-z]+ ){0,4}(?:em )?(?:fora de jogo|posicao irregular)'),
]

export function offsideCues(text: string, asked: boolean): Cue[] {
	const match = OFFSIDE.exec(text)
	if (!match) return []
	const against = OFFSIDE_NOT.test(text.slice(0, match.index)) || asked || /^ (?:nao|mas nao|passivo)/.test(text.slice(match.index + match[0].length))
	return [
		{
			kind: 'offside',
			at: match.index,
			weight: against ? 0 : 2,
			player: firstMark(text, OFFSIDE_PLAYER),
			team: firstMark(text, OFFSIDE_TEAM),
			about: /\bnao(?: [a-z]+){0,2} $/.test(text.slice(0, match.index)) ? 'goal' : undefined,
		},
	]
}
