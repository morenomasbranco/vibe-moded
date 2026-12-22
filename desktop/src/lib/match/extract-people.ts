/** Added: cards, substitutions, injuries and the crowd, in one marked sentence. */
import type { Cue } from './cues'
import { actorBefore, captured, clauseAround, firstMark, rule } from './grammar'

// ── Cards ─────────────────────────────────────────────────────────────────────

const YELLOW = /\b(?:cartao amarelo|cartolina amarela|amarelo|amarelad[oa]|admoestad[oa])\b/g
/** Had one, could get one, wants one, or it is the colour of a shirt. */
const YELLOW_NOT =
	/\b(?:ja (?:tem|tinha|viu|leva|levava|esta|estava|foi|com)|tem|tinha|estava|esta|joga com|jogar com|pede[m]?|pedi\w+|reclam\w+|merec\w+|podia|pode|poderia|devia|era|seria|escap\w+ (?:ao|a|de)|evit\w+|sem|nao(?: (?:ha|houve|ve|viu|e|foi|mostra|mostrou|leva|da|levou))?|nem|risco d[eo]|arrisc\w+(?:-se)?(?: a)?|para|falta|se|cuidado com|poup\w+|perdo\w+|camisola|equipamento|vestid[oa]s? de|de|meias|ficou por mostrar|fica por mostrar|ameaca|proximo|serie de|soma|acumul\w+|castigo|suspens\w+)(?: (?:o|um|ver|levar|ser|outro|ao|a|com|mostrar|um cartao))*(?: (?:segundo|primeiro|quinto|terceiro|quarto|nono))? ?$/
const YELLOW_GIVEN =
	/(?:^|\b)(?:e|ha|ve|viu|vai (?:mesmo )?(?:ver|levar|receber|mostrar|ser)|leva|levou|recebe|recebeu|mostra|mostrou|mostrad[oa]|exibe|exibiu|saca|sacou|tira|tirou|puxa|puxou|com|primeiro|segundo|terceiro|quarto|quinto|novo|outro|mais um|foi|fica|acaba|agora|sai|merecido|da|deu|ai esta|la vem|vem ai|surge|sim|cartao|grande|admoestado com|punido com|[PNT]\d+)(?: (?:o|um|do|mesmo|ser|por ser|bolso|seu|primeiro|segundo|terceiro|a|ao|T\d+|P\d+|N\d+))*$/
const BOOKED = [
	rule(
		'\\b(?:amarelo|amarela|vermelho|amarelad[oa]|admoestad[oa]|expuls[oa]|expulsa|expulsao)(?: (?!sobre|de|do|da|para|e|por|a|ao|que)[a-z]+){0,3}(?: (?:para|a|ao|de|do|da|e de|e do|e para))? <P>',
	),
	rule('\\b(?:mostra|mostrou|mostrad[oa]|exibe|da|deu)(?: [a-z]+){0,2} (?:a|ao|para) <P>'),
	rule(
		'<P>(?:,[^P,]{0,40},)? (?:[a-z]+ ){0,4}(?:ve|viu|leva|levou|recebe|recebeu|e|foi|fica|esta|acaba|vai|com|punid[oa]|castigad[oa]|tambem)(?: [a-z]+){0,4} (?:amarel|vermelho|cartao|expuls|rua|admoest)',
	),
	rule('\\b(?:amarelo|vermelho|cartao|cartao amarelo|cartao vermelho|rua|expulso), (?:e )?(?:para |e para |e )?<P>'),
	rule('\\b(?:rua|para a rua|balneario|duche)(?: mais cedo)? <P>'),
]
export const FOULER = [
	rule(
		'\\b(?:falta|entrada|carga|agressao|cotovelada|rasteira|pisadela|carrinho|protestos|simulacao|mao)(?: (?!sobre|contra|a|ao)[a-z]+){0,3} (?:de|do|da) <P>',
	),
	rule(
		'<P>(?:,[^P,]{0,30},)? (?:[a-z]+ ){0,4}(?:derruba|derrubou|rasteira|rasteirou|pisa|pisou|agarra|agarrou|puxa|puxou|atinge|atingiu|entra (?:duro|de carrinho|a matar|com tudo|fora de tempo)|travou|trava|carrega|carregou|chega (?:tarde|atrasado)|protesta|protestou|corta com a mao|faz falta|fez falta)\\b',
	),
]
export const FOULED = [
	rule(
		'\\b(?:sobre|derruba|derrubou|rasteira|rasteirou|pisa|pisou|agarra|agarrou|puxa|puxou|atinge|atingiu|trava|travou|ceifa|entrada a|entrada dura a|falta a|carrega|carregou) <P>',
	),
	rule(
		'<P> (?:[a-z]+ ){0,2}(?:derrubad[oa]|travad[oa]|carregad[oa]|rasteirad[oa]|agarrad[oa]|pisad[oa]|atingid[oa]|sofre falta|sofreu falta|sofre a falta)\\b',
	),
]
const CARD_TEAM = [
	rule('\\b(?:amarelo|vermelho|cartao|expulso|expulsao)(?: [a-z]+){0,4} (?:para|a|ao|d[oa]s?|n[oa]) <T>'),
	rule('\\b(?:jogador|central|medio|avancado|lateral|defesa|capitao|extremo|elemento) (?:do|da|dos) T(\\d+)'),
	rule('T(\\d+)(?: [a-z]+){0,3} (?:fica|ficam|reduzid|com|a jogar com|passa a jogar)'),
]
const SECOND =
	/\b(?:segundo (?:cartao )?amarelo|2 amarelos|duplo amarelo|acumulacao de amarelos|e o segundo|segundo da conta|vermelho por acumulacao|amarelo e vermelho|ja tinha (?:um )?amarelo|ja tinha visto)\b/

const RED =
	/\b(?:cartao vermelho|vermelho|expuls[oa]|expulsao|vai para a rua|para a rua|rua|vai mais cedo para (?:o )?(?:balneario|banho|duche|cabine)s?|toma banho mais cedo)\b/g
const RED_NOT =
	/\b(?:nao(?: [a-z]+)?|nem|sem|quase|ja (?:foi|esteve|tinha|teve)|tinha|pede[m]?|pedi\w+|reclam\w+|merec\w+|podia(?: [a-z]+){0,2}|pode(?: ser| ver)?|poderia(?: [a-z]+){0,2}|devia(?: [a-z]+){0,2}|deveria(?: [a-z]+){0,2}|era(?: para)?|seria|escap\w+ (?:ao|a|de)|evit\w+|risco d[eo]|arrisc\w+(?:-se)?(?: a)?|se|cuidado com|poup\w+|perdo\w+|vestid[oa]s? de|equipados? de|de|meias|ameaca|depois d[ao]|apos|desde a|antes d[ao]|castigo|suspens\w+|regressa?|possivel|eventual|ultima|motivo de|lance (?:para|de)|para|jogo d[eo]|na|da|do meio da|no|encarnado e|com a|aquela|esta|meio|treinador|adjunto|tecnico|banco|N\d+)(?: (?:o|um|a|ser|um cartao|segundo|direto|ver|ter sido))* ?$/
const RED_GIVEN =
	/(?:^|\b)(?:e|ha|ve|viu|leva|levou|recebe|recebeu|mostra|mostrou|mostrad[oa]|exibe|exibiu|saca|sacou|puxa|tira|foi|fica|acaba|agora|sai|esta|vai ser|sera|da|deu|ai esta|la vem|vem ai|surge|cartao|sim|amarelo|[PT]\d+)(?: (?:o|um|do|mesmo|ser|por ser|bolso|seu|a|ao|T\d+|P\d+|com|tambem|direto|logo|segundo))*$/

export function cardCues(text: string, asked: boolean, exclaimed: boolean): Cue[] {
	const cues: Cue[] = []
	const team = firstMark(text, CARD_TEAM)
	const rival = firstMark(text, FOULED)
	const fouler = firstMark(text, FOULER)
	const staff = /\b(?:treinador|adjunto|tecnico|banco d[eo]|preparador|N\d+ (?:ve|e expulso|foi expulso|vai para a rua))\b/.test(text)
	const second = SECOND.test(text)
	for (const match of text.matchAll(YELLOW)) {
		const at = match.index ?? 0
		const { before, after } = clauseAround(text, at, at + match[0].length)
		if (/^s\b/.test(after)) continue
		const not =
			(staff && !/\bjogador/.test(text)) ||
			YELLOW_NOT.test(before) ||
			asked ||
			/^(?:em|n[oa]) [OL]\b/.test(after) ||
			/^(?:que (?:viu|levou)|ja)/.test(after)
		const given = before === '' || YELLOW_GIVEN.test(before) || /^(?:para|a|ao|mostrado|exibido|d[eoa]) (?:[a-z]+ ){0,3}[PT]\d/.test(after)
		const player = firstMark(text, BOOKED) ?? fouler ?? (match[0].startsWith('amarelad') ? actorBefore(text, at) : undefined)
		cues.push({
			kind: 'yellow',
			at,
			weight: not ? 0 : given ? 2 : exclaimed ? 1 : 0,
			team,
			player: player !== rival ? player : fouler,
			rival,
			secondYellow: second && !not,
		})
		break
	}
	for (const match of text.matchAll(RED)) {
		const at = match.index ?? 0
		const { before, after } = clauseAround(text, at, at + match[0].length)
		if (
			staff ||
			asked ||
			RED_NOT.test(before) ||
			/^(?:na (?:jornada|epoca|primeira volta|semana)|em|no jogo|frente|contra|contestad|perdoad|que|do? [OL]|social|perigos)/.test(after)
		)
			continue
		const given = before === '' || RED_GIVEN.test(before) || /^(?:direto|para|a|ao|mostrado) (?:[a-z]+ ){0,3}[PT]\d/.test(after)
		if (!given || (match[0] === 'rua' && !(exclaimed && before === ''))) continue
		// "Expulsão." alone may be said of anything; with a name, a card or a shout it is one.
		const player = firstMark(text, BOOKED) ?? actorBefore(text, at) ?? fouler
		const sure = /vermelho|vai para|duche|banho/.test(match[0]) || player !== undefined || team !== undefined || exclaimed
		if (!sure) continue
		cues.push({ kind: 'red', at, weight: 2, team, player: player !== rival ? player : fouler, rival, secondYellow: second })
		break
	}
	// "É o segundo!" after a booking: that booking is a sending-off.
	if (
		cues.every((cue) => cue.kind !== 'red') &&
		!asked &&
		rule('^(?:e )?(?:e )?o segundo(?: (?:amarelo|cartao(?: amarelo)?|para ele|dele|da conta pessoal|para <P>))?<end>').test(text)
	) {
		cues.push({ kind: 'yellow', at: 0, weight: 0, secondYellow: true })
	}
	const short =
		/\b(?:fica|ficam|reduzid[oa]s?|passa(?:m)? a jogar|joga(?:m)?)(?: [a-zT0-9]+){0,2} (?:com|a) (?:10|9)(?: (?:jogadores|unidades|homens|elementos))?(?=$|,)/.exec(
			text,
		)
	if (short && cues.length === 0 && !asked && !/\b(?:nao|se|pode|podia|ja|quando)\b/.test(text.slice(0, short.index)))
		cues.push({ kind: 'red', at: short.index, weight: 0, team })
	return cues
}

// ── Substitutions ─────────────────────────────────────────────────────────────

const LIST =
	'((?:(?:o|a|os|as) )?(?:(?!(?:para|por|e|de|do|da|que|com|em|no|na|a|sai|entra)\\b)[a-z]+ ){0,2}P\\d+(?:(?:, | e |, e )(?:tambem )?(?:(?:o|a) )?(?:(?!(?:para|por|e|de|do|da|que|com|em|no|na|a|sai|entra)\\b)[a-z]+ ){0,2}P\\d+)*)'
const OUT_VERB = '(?:sa(?:i|iu|em|iram)|deixa(?:m)? (?:o relvado|o campo|o terreno de jogo)|abandona(?:m)?|saida (?:de|do|da)|saindo|retira|tira|tirou|sair)'
const IN_VERB = '(?:entr(?:a|ou|am|aram|ar|ando)|entrada (?:de|do|da)|lanc(?:a|ou|am)|salta do banco|vai a jogo|vao a jogo|em campo|mete|estreia (?:de|do|da))'
const SOFT =
	'(?:,| e|,? agora|,? de campo|,? do relvado|,? do T\\d+|,? no T\\d+|,? do jogo|,? lesionad[oa]|,? com dores|,? em dificuldades|,? com o numero \\d+| tocad[oa])*'
/** Rules that name both; the number says which list comes on. */
const SWAPS: [RegExp, 1 | 2][] = [
	[
		new RegExp(
			`\\b${OUT_VERB} ${LIST}${SOFT} (?:para (?:dar(?:em)? (?:o )?lugar a|as? entradas? d[eoa]|entrar|entrarem|que entrem?)|(?:e |, )?da(?:o)? (?:o )?lugar a|(?:para o |no |no seu )?(?:lugar|posto)(?: dele)? (?:entra|entrou|fica|para)|${IN_VERB}) ${LIST}`,
		),
		2,
	],
	[
		new RegExp(
			`\\b${IN_VERB} ${LIST}${SOFT} (?:para o (?:lugar|posto) (?:de|do|da)|no (?:lugar|posto) (?:de|do|da)|por troca com|para a saida (?:de|do|da)|em vez (?:de|do|da)|em detrimento (?:de|do|da)|rendendo|para render|substituindo|a render|a troco (?:de|do|da)|por|${OUT_VERB}) ${LIST}`,
		),
		1,
	],
	[
		new RegExp(
			`${LIST}${SOFT} (?:no lugar (?:de|do|da)|para o lugar (?:de|do|da)|em vez (?:de|do|da)|por troca com|rende|rendeu|substitui|substituiu|vai render|vai substituir|(?:entra|entrou)(?: em campo)?,? (?:para o lugar (?:de|do|da)|e sai|por troca com|a render)) ${LIST}`,
		),
		1,
	],
	[
		new RegExp(
			`${LIST}${SOFT} (?:da(?:o)? (?:o )?lugar a|deu (?:o )?lugar a|ced(?:e|eu|em) (?:o )?lugar a|(?:e |foi |vai ser )?(?:rendid[oa]|substituid[oa]) (?:por|pelo|pela)|sai(?:u)?,? (?:e )?(?:entra|entrou|para (?:dar (?:o )?lugar a|a entrada (?:de|do|da)|entrar))) ${LIST}`,
		),
		2,
	],
	[new RegExp(`${LIST}(?: (?!nao)[a-z]+){0,3} (?:pront[oa]s? para entrar|vai entrar|vao entrar),?(?: e)? sa(?:i|em|iu) ${LIST}`), 1],
	[new RegExp(`\\btroc(?:a|ou|ar)(?: a)?(?: de)? ${LIST} por ${LIST}`), 2],
]
const OUT_ONLY = [
	new RegExp(`\\b(?:${OUT_VERB}|substituid[oa]) ${LIST}`),
	new RegExp(`${LIST}${SOFT} (?:sai|saiu|abandona|abandonou|deixa o (?:relvado|campo)|(?:e|foi|vai ser) substituid[oa]|vai sair|esta de saida|de saida)\\b`),
]
const IN_ONLY = [
	new RegExp(`\\b(?:${IN_VERB}|chamad[oa]|aposta em) ${LIST}`),
	new RegExp(`${LIST}${SOFT} (?:entra|entrou|vai entrar|esta (?:em campo|pronto para entrar)|vai a jogo|salta do banco)\\b`),
]
/** "Entra Trincão na área", "sai Trubin da baliza", "sai Gyökeres com a bola": still playing. */
const PLAYING_ON =
	/^,? (?:n[ao]s? (?!lugar|relvado|jogo|partida|T\d)|com (?!o numero)|a (?!jogo|render)|pel[ao]|de (?:carrinho|rompante|cabeca|primeira)|d[ao]s? (?:area|baliza|postes|defesa|pressao|marcacao)|em (?!campo|jogo|dificuldades|lagrimas|ombros)|sobre|dentro|dur[oa]|bem|mal|sozinh|isolad|entre|rapid|lancad|pressionad|atras)/
export const CHANGING =
	/\b(?:substituic(?:ao|oes)|alterac(?:ao|oes)|troca(?:s)? (?:n[oa]|para)|mexid[ao]s?|mexe(?:r|u|m)?(?= n[oa]|$|,| o| a)|refresca|do banco|no banco|quarto arbitro|placa|sangue novo|vai a jogo|lugar d[eoa]|render|substitu\w+|saltam? do banco|pront[oa]s? para entrar|vai entrar|vao entrar|dupla alteracao|tripla)\b/

const marksIn = (list: string) => [...list.matchAll(/P(\d+)/g)].map((match) => Number(match[1]))

export function substitutionCues(text: string, asked: boolean): Cue[] {
	if (
		asked ||
		!/\b(?:sai|saiu|saem|sair\w*|saida|entr\w+|troc\w+|rend\w+|substitu\w+|lugar|lanc\w+|alterac\w+|abandona|deixa|retira|tir\w+|mexe\w*|mexida\w*|chamad\w+|jogo|vez|estreia|mete|saindo|banco)\b/.test(
			text,
		)
	)
		return []
	const change = CHANGING.test(text)
	const team = firstMark(text, [
		rule('\\b(?:n[oa]s?|d[oa]s?|para|mexe|lanca) <T>'),
		rule('T(\\d+) (?:[a-z]+ ){0,3}(?:mexe|troca|lanca|faz|vai fazer|esgota|refresca|muda)'),
	])
	const cues: Cue[] = []
	if (/\b(?:nao|pode|podia|poderia|devia|pondera|talvez|se|quando|aquece|aquecer|em aquecimento)\b/.test(text) && !change) return []
	let rest = text
	let shift = 0
	// Several changes in one breath: "sai A, entra B; sai C, entra D".
	for (let turn = 0; turn < 5; turn += 1) {
		let found: { at: number; end: number; on: number[]; off: number[] } | null = null
		for (const [pattern, enters] of SWAPS) {
			const match = pattern.exec(rest)
			if (!match || (found && match.index >= found.at)) continue
			const lists = [marksIn(match[1]), marksIn(match[2])]
			found = { at: match.index, end: match.index + match[0].length, on: lists[enters - 1], off: lists[2 - enters] }
		}
		if (!found) break
		cues.push({ kind: 'substitution', at: shift + found.at, weight: 2, team, on: found.on, off: found.off })
		rest = rest.slice(found.end)
		shift += found.end
	}
	if (cues.length > 0) return cues
	const single = (patterns: RegExp[]) => {
		for (const pattern of patterns) {
			const match = pattern.exec(text)
			if (match && !PLAYING_ON.test(text.slice(match.index + match[0].length))) return { at: match.index, marks: marksIn(match[1]) }
		}
		return null
	}
	const [on, off] = [single(IN_ONLY), single(OUT_ONLY)]
	if (on && off && on.marks[0] !== off.marks[0])
		return [{ kind: 'substitution', at: Math.min(on.at, off.at), weight: change ? 2 : 1, team, on: on.marks, off: off.marks }]
	if (on || off) return [{ kind: 'substitution', at: (on ?? off)!.at, weight: change ? 1 : 0, team, on: on?.marks ?? [], off: on ? [] : (off?.marks ?? []) }]
	// Announced without names yet: whoever comes next in the story is changing places.
	return change && /\b(?:substituic\w+|alterac\w+|mexid\w+|mexe|troca)\b/.test(text)
		? [{ kind: 'substitution', at: 0, weight: 0, team, on: [], off: [] }]
		: []
}

// ── Injuries and the crowd ────────────────────────────────────────────────────

const INJURY =
	/\b(?:(?:entra(?:m)?|pede(?:m)?|chama(?:da|m)?|vem|vao|solicita(?:da)?|em campo|necessaria|necessita d[ae]|a)(?: [a-z0-9]+){0,3} (?:equipa(?:s)? medicas?|assistencia medica|medic[oa]s?|macas?|maca|massagistas?)|(?:a ser|estao a|a receber|recebe|recebeu|precisa d[eo]|a precisar d[eo]|necessita d[eo]|esta a ser|foi|sendo|para ser|pede) (?:assistid[oa]|assistencia(?: medica)?(?! d)|tratad[oa]|tratamento)|assistencia medica|equipas? medicas? (?:em campo|no relvado|entra\w*))\b/
const DOWN =
	/\b(?:(?:caid[oa]|estendid[oa]|deitad[oa]|prostrad[oa]|sentad[oa]|fica|ficou) (?:no (?:relvado|chao|terreno|solo)|na relva)|lesionad[oa]|lesao (?:de|do|muscular|d[ao])|lesionou-se|lesiona-se|magoad[oa]|magoou-se|agarrad[oa] (?:a|ao) (?:perna|coxa|joelho|tornozelo|ombro|pe|virilha|cabeca)|com dores|(?:esta|a) (?:coxear|mancar)|nao (?:consegue|pode|vai|deve|ira)(?: (?:conseguir|poder))? continuar|problemas (?:fisicos|musculares)|dificuldades fisicas|queixa-se(?! d[ao] (?:falta|arbitr|mao|penalti|decisao)| de (?:falta|mao|penalti|uma falta)))\b/
const INJURY_NOT =
	/\b(?:ausent\w+|ausencia\w*|baixas?|recuper\w+|regress\w+|de fora|por lesao|ha (?:\d+|um|uma|varios) (?:mes|meses|semanas|jogos|dias)|lesionad[oa]s? (?:desde|ha|de longa)|boletim|departamento medico|lista de|lesionados|vindo de|vem de lesao|voltou de|castigad\w+)\b/
const HURT = [
	rule(
		'\\b(?:assistid[oa]|assistencia(?: medica)?|tratad[oa]|caid[oa](?: no (?:relvado|chao))?|lesionad[oa]|lesao d[eo]|magoad[oa]|medica(?: para)?|assistir|estendid[oa]|dores|queixa-se|deitad[oa]|continuar)(?: (?!sobre)[a-z]+){0,3} <P>',
	),
	rule(
		'<P>(?:,[^P,]{0,40},)?(?: [a-z]+){0,7} (?:assistid|assistencia|caid|lesion|lesao|magoad|estendid|deitad|prostrad|queixa-se|dores|coxear|mancar|continuar|chao|relvado|tratad|sentad|agarrad|problemas|dificuldades)',
	),
	rule('^(?:e |esta |fica )?<P>'),
]

export function injuryCues(text: string, asked: boolean): Cue[] {
	if (INJURY_NOT.test(text) || asked) return []
	const [helped, down] = [INJURY.exec(text), DOWN.exec(text)]
	const match = helped ?? down
	if (!match || /\bnao (?:precisa|necessita|foi)\b/.test(text)) return []
	const player = firstMark(text, HURT)
	return [
		{
			kind: 'injury',
			at: match.index,
			weight: helped ? 2 : player !== undefined ? 1 : 0,
			player,
			team: player === undefined ? captured(rule('(?:jogador|homem|central|avancado|medio) d[oa] <T>').exec(text)) : undefined,
		},
	]
}

const CROWD =
	/(?:\b(?:assistencia|lotacao|bancadas|publico)(?: [a-z]+){0,6} (\d{3,6})\b(?! (?:minutos|jogos))|\b(\d{3,6}) (?:[a-z]+ ){0,2}(?:espetadores|espectadores|adeptos|pessoas|almas|aficionados|assistentes)\b)/
const CROWD_NOT =
	/\b(?:capacidade|telespectadores|viaj\w+|vieram|deslocaram|contra os|media|na epoca|no ultimo|na ultima|recorde|euros|socios|bilhetes vendidos ate|esperad\w+|esperam-se|esperamos|podem)\b/

export function attendanceCues(text: string): Cue[] {
	const match = CROWD.exec(text)
	if (!match || CROWD_NOT.test(text)) return []
	const count = Number(match[1] ?? match[2])
	if (count < 150 || count > 130_000 || (/adeptos/.test(match[0]) && /adeptos (?:[a-z]+ )?(?:d[oa]s?|T)/.test(text))) return []
	return [{ kind: 'attendance', at: match.index, weight: 2, count }]
}
