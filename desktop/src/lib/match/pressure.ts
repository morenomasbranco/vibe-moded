/**
 * Added: how much of an attack there is in one marked sentence, and whose: "cruza Di María" is near
 * the goal, "o Benfica carrega" says it outright, "afasta Otamendi" says that the others were there.
 */
import type { ParsedSentence, Push } from './cues'

/** The ball is where it hurts. */
const NEAR_GOAL =
	/\b(?:area(?! tecnica)|perig(?:o|os|osa|osas|oso|osos)|cruza(?:mento|mentos|m|ndo|ou|r)?|centr(?:a|ou|ar)|centro para|linha de fundo|isolad[oa]|cara a cara|contra ?ataques?|contra ?golpe|sufoco|confusao|bola parada|livre (?:direto|frontal|lateral)|ultimo terco|zona (?:frontal|central|de (?:remate|finalizacao))|(?:a|em frente a|para a|na) baliza|remat\w+|cabecea?\w+|recarga|insistencia|ultimo passe|passe (?:de morte|atrasado|a rasgar)|nas costas da defesa)\b/g
/** The ball is on its way there. */
const ON_THE_WAY =
	/\b(?:ataques?|atac(?:a|am|ar|ou)|avanc(?:a|am|ar|ou)|arranc(?:a|ou|ada)|aceler(?:a|ou|a o)|em velocidade|profundidade|desmarc\w+|progrid\w+|meio campo (?:contrario|adversario|ofensivo)|pel[oa] (?:flanco|direita|esquerda|ala|corredor|meio)|insist(?:e|em|iu)|transicao|livre|vai para cima|passa por P\d+|deixa P\d+|finta|dribla|tira P\d+ do caminho|atencao|cuidado)\b/g
/** "Sem perigo", "não chega à área", "fora da área" is said of shots, and those are near enough. */
const NOT_THERE = /\b(?:sem|nao|nem|longe d[aeo]|livre d[aeo]|passou o|pouco)(?: [a-z]+){0,2} $/

const ON_TOP =
	'pressiona(?:m|r)?|a pressionar|carrega(?:m)?|a carregar|domina(?:m|r)?|insiste|aperta|a apertar|ameaca|instalad[oa]|por cima|mais bola|mais perigos[oa]|no ataque|ao ataque|a atacar|ataca|a crescer|cresce|encosta|a procura do (?:golo|empate|segundo|terceiro)|em cima'
const UNDER =
	'recua|recuad[oa]|a sofrer|resiste|aguenta|encolhid[oa]|fechad[oa]|em dificuldades|apertad[oa]|encostad[oa]|nao consegue sair|remetid[oa]|a defender'
const TEAM_ON_TOP = new RegExp(`\\bT(\\d+)(?: (?!nao|nem|sem)[a-z]+){0,4} (?:${ON_TOP})\\b`)
const ON_TOP_TEAM =
	/\b(?:pressao|dominio|ascendente|cerco|carrega|ataca|insiste|pressiona|ameaca|aperta|ataque|contra ?ataque|jogada|livre|canto|lancamento)(?: (?!nao|sem|contra)[a-z]+)? (?:d?[oa]s? |para [oa]s? |a favor d[oa]s? )?T(\d+)\b/
const TEAM_UNDER = new RegExp(`\\bT(\\d+)(?: (?!nao|nem|sem)[a-z]+){0,3} (?:${UNDER})\\b`)
/** A place is its team's: "na área do Benfica", "à baliza do Porto". */
const PLACE_OF = /\b(area|baliza|defesa|defensiva|meio campo) d[oa]s? T(\d+)\b/

const STOPS =
	'cort(?:a|ou|ar)|afast(?:a|ou|ar)|alivi(?:a|ou|ar)|despach(?:a|ou)|intercet(?:a|ou)|defend(?:e|eu|er)|bloquei(?:a|ou)|desarm(?:a|ou)|segur(?:a|ou)|agarr(?:a|ou)|encaix(?:a|ou)|soc(?:a|ou)|sacod(?:e|iu)|evit(?:a|ou)|imped(?:e|iu)|tir(?:a|ou) a bola|limp(?:a|ou)|antecip(?:a|ou)-se|ced(?:e|eu)'
const STOPPING = new RegExp(`^,? (?:(?:e|a|que|quem|vai|muito|bem|de cabeca) ){0,2}(?:${STOPS})\\b`)
const STOPPED_BY = new RegExp(`\\b(?:${STOPS}) (?:(?:de cabeca|bem|para canto|a defesa d[oa]) )?(?:o |a )?[PT](\\d+)\\b`)

/** Told while the ball is out of play. */
const NO_PLAY =
	/\b(?:cart(?:ao|oes|olina)|amarelos?|vermelhos?|expuls\w+|substitui\w+|alterac(?:ao|oes)|(?:entra|sai|saem|entram),? (?:o |a )?P\d+[ ,]+(?:e )?(?:sai|entra|para o lugar|no lugar)|lesion\w+|maca|equipa medica|espetadores|quarto arbitro)\b/

/** No sentence is worth more than two good attacks, however long it is. */
const MOST = 2

export function pressureIn(text: string, touches: ParsedSentence['touches'], from = 0): Pick<ParsedSentence, 'holds' | 'pushes'> {
	if (NO_PLAY.test(text)) return { holds: [], pushes: [] }
	const holds: number[] = []
	const stoppers: ParsedSentence['touches'] = []
	for (const touch of touches) {
		const after = text.slice(touch.at).replace(/^[PT]\d+/, '')
		if (STOPPING.test(after)) stoppers.push(touch)
		else holds.push(touch.mention)
	}
	const pushes: Push[] = []
	const add = (push: Push) => {
		const told = pushes.reduce((sum, { weight }) => sum + weight, 0)
		const weight = Math.min(push.weight, MOST - told)
		if (weight > 0) pushes.push({ ...push, weight })
	}
	const said = (pattern: RegExp) => {
		const match = pattern.exec(text)
		return match && match.index + match[0].length > from ? match : null
	}

	const top = said(TEAM_ON_TOP) ?? said(ON_TOP_TEAM)
	const under = said(TEAM_UNDER)
	const place = said(PLACE_OF)
	if (top) add({ weight: 1, by: Number(top[1]) })
	if (under) add({ weight: 0.7, against: Number(under[1]) })
	// Being pushed back is not having the ball, nor is it who the penalty area belongs to.
	const without = [under?.[1], place?.[2]].filter(Boolean).map(Number)
	const kept = holds.filter((mention) => !without.includes(mention))
	if (place) add({ weight: /area|baliza/.test(place[1]) ? 1 : 0.5, against: Number(place[2]) })

	/** Whoever has the ball there: "cruza P0" as much as "P0 pela direita, cruza". */
	const whose = (start: number, end: number): Pick<Push, 'by' | 'against'> => {
		const next = touches.find((touch) => touch.at >= end && touch.at - end <= 18 && !text.slice(end, touch.at).includes(','))
		if (next && !stoppers.includes(next)) return { by: next.mention }
		const last = touches.filter((touch) => touch.at < start).pop()
		if (!last) return {}
		return stoppers.includes(last) ? { against: last.mention } : { by: last.mention }
	}
	const placeAt = place ? [place.index, place.index + place[0].length] : [-1, -1]
	for (const [pattern, weight] of [
		[NEAR_GOAL, 1],
		[ON_THE_WAY, 0.4],
	] as const) {
		for (const match of text.matchAll(pattern)) {
			const start = match.index ?? 0
			const end = start + match[0].length
			if (end <= from || (start < placeAt[1] && end > placeAt[0]) || NOT_THERE.test(text.slice(0, start))) continue
			add({ weight, ...whose(start, end) })
		}
	}
	const stopped = said(STOPPED_BY)
	if (stopped && !touches.some((touch) => touch.mention === Number(stopped[1]))) add({ weight: 0.4, against: Number(stopped[1]) })
	for (const { mention } of stoppers) add({ weight: 0.4, against: mention })
	return { holds: kept, pushes }
}
