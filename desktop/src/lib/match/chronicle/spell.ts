/**
 * Added: a spell of play in two or three sentences. Out of everything that happened in ten minutes
 * it takes what a reader would want to know, puts it in order and ties it together.
 */
import type { MatchEvent, Side } from '../types'
import { joinNames, numberWord } from './grammar'
import * as play from './phrases/play'
import { addIfRoom, refereeValue, ROOM_FOR_LAST, type Context } from './paragraphs'
import { elapsed, rivalOf, samePlayer, weightOf, type UnitOf } from './story'
import type { Values } from './template'
import { flag, menValues, minuteValues, sceneOf, spectators, standing } from './values'
import type { Draft } from './writer'

interface Beat {
	kind: 'attempt' | 'cards' | 'changes' | 'pressure' | 'penalty' | 'var' | 'time' | 'injury'
	event: MatchEvent
	side: Side | null
	weight: number
	bank: string[]
	values: Values
	must: string[]
	/** Another way to say it, when the first bank has nothing left. */
	spare?: string[]
}

const names = (events: MatchEvent[]) => [...new Set(events.map(({ player }) => player).filter((name) => name !== null))]

function attemptBeat(event: MatchEvent): Beat {
	const { outcome } = event
	const manner = event.manner && play.SHOT_MANNER[event.manner]
	const chance = event.kind === 'chance' && !outcome
	return {
		kind: 'attempt',
		event,
		side: event.side,
		weight: weightOf(event),
		bank: chance ? play.CHANCES : play.SHOTS[outcome ?? 'any'],
		values: { P: event.player, Q: outcome === 'saved' ? event.otherPlayer : null, como: manner, manner: event.manner },
		must: ['P', 'Q'],
	}
}

/** The beats of a spell: single attempts, and what only makes sense together. */
function beatsOf(unit: UnitOf<'spell'>, live: boolean): Beat[] {
	const { events, state } = unit
	const beats: Beat[] = []
	const of = (kind: MatchEvent['kind'], side?: Side) => events.filter((event) => event.kind === kind && (!side || event.side === side))
	const [lastBoard] = of('addedTime').slice(-1)
	for (const event of events) {
		if ((event.kind === 'shot' || event.kind === 'chance') && weightOf(event) > 0) beats.push(attemptBeat(event))
		if (event.kind === 'penaltyAwarded' && event.side) {
			beats.push({
				kind: 'penalty',
				event,
				side: event.side,
				weight: 10,
				bank: play.PENALTY_AWARDED,
				values: { var: flag(unit.varPenalty === event) },
				must: ['var'],
			})
		}
		if (event.kind === 'var') beats.push({ kind: 'var', event, side: null, weight: 7, bank: play.VAR_REVIEW, values: {}, must: [] })
		if (event.kind === 'addedTime' && event === lastBoard && event.count && isLastMinutes(event) && Math.abs(state.score.home - state.score.away) <= 1) {
			const compensacao = event.count === 1 ? 'um minuto' : `${numberWord(event.count)} minutos`
			beats.push({
				kind: 'time',
				event,
				side: null,
				weight: live ? 3 : 2.5,
				bank: play.ADDED_TIME,
				values: { compensacao, plural: flag(event.count > 1) },
				must: [],
			})
		}
	}
	const cards = of('yellowCard')
	const booked = names(cards)
	if (booked.length > 1) {
		beats.push({
			kind: 'cards',
			event: cards[0],
			side: null,
			weight: 3.4,
			bank: play.YELLOW_CARDS,
			values: { lista: joinNames(booked), three: flag(booked.length > 2) },
			must: [],
		})
	} else if (cards.length) {
		const card = cards.find(({ player }) => player) ?? cards[0]
		beats.push({ kind: 'cards', event: card, side: card.side, weight: weightOf(card), bank: play.YELLOW_CARD, values: { P: card.player }, must: ['P'] })
	}
	const changes = of('substitution')
	const hurt = of('injury')
		.filter(({ player }) => player)
		.slice(-1)
	const forced = new Set<MatchEvent>()
	for (const event of hurt) {
		const change = changes.find((later) => samePlayer(later.otherPlayer, event.player) && later.player && Math.abs(elapsed(event, later)) <= 8)
		if (change) forced.add(change)
		beats.push({
			kind: 'injury',
			event,
			side: event.side,
			weight: change ? 5 : 3.5,
			bank: change ? play.INJURED_OFF : play.INJURY,
			values: { P: event.player, Q: change?.player },
			must: ['P'],
		})
	}
	for (const side of ['home', 'away'] as const) {
		const together = changes.filter((event) => event.side === side && !forced.has(event) && event.player)
		const first = together[0]
		const entered = names(together.filter((event) => elapsed(first, event) <= 3))
		if (entered.length > 1) {
			beats.push({ kind: 'changes', event: first, side, weight: 3.2, bank: play.SUBSTITUTIONS, values: { lista: joinNames(entered) }, must: ['T'] })
		}
		const corners = of('corner', side)
		if (corners.length > 2) beats.push({ kind: 'pressure', event: corners[1], side, weight: 3.6, bank: play.CORNERS, values: {}, must: ['T'] })
		const offsides = of('offside', side)
		if (offsides.length > 2) beats.push({ kind: 'pressure', event: offsides[1], side, weight: 2.6, bank: play.OFFSIDES, values: {}, must: ['T'] })
	}
	return beats
}

/** The board goes up at the end; a figure heard before that was about something else. */
const isLastMinutes = ({ minute, phase }: MatchEvent) =>
	(phase === 'second' && (minute === null || minute >= 88)) || (phase === 'extraSecond' && (minute === null || minute >= 118))

const outcomeClass = ({ event }: Beat) =>
	event.kind === 'chance' ? 'other' : event.outcome === 'saved' ? 'saved' : event.outcome === 'wide' || event.outcome === 'over' ? 'missed' : 'other'

export function writeSpell(draft: Draft, unit: UnitOf<'spell'>, context: Context) {
	const { cast } = context
	const publico = spectators(unit.attendance)
	if (publico) draft.reserved = ROOM_FOR_LAST
	const beats = beatsOf(unit, unit.open)
	const attempts = beats.filter(({ kind }) => kind === 'attempt')
	const count = (side: Side) => attempts.filter((beat) => beat.side === side).length
	const pressing = (['home', 'away'] as const).find((side) => count(side) >= 3 && count(rivalOf(side)) === 0) ?? null
	const openGame = count('home') >= 2 && count('away') >= 2
	const overview = pressing ? play.PRESSING : openGame ? play.OPEN_GAME : null

	const wanted = overview ? 2 : 3
	// The best first; between equals, the later one says more about where the match was going.
	const chosen = [...beats]
		.filter(({ weight }) => weight >= 2.5)
		.sort((a, b) => b.weight - a.weight || b.event.offsetMs - a.event.offsetMs)
		.slice(0, wanted)
		.sort((a, b) => unit.events.indexOf(a.event) - unit.events.indexOf(b.event))
	const overviewFirst = draft.chance('overview first') < 55
	const addOverview = () =>
		overview && addIfRoom(draft, draft.pick(overview, sceneOf(cast, pressing, standing(unit.state, pressing)), 'overview', { insist: false }))
	if (overviewFirst) addOverview()

	let previous: Beat | null = null
	let refereeNamed = false
	for (let at = 0; at < chosen.length; at++) {
		const beat = chosen[at]
		const next = chosen[at + 1]
		const values: Values = {
			also: flag(draft.length > 0),
			...minuteValues(beat.event),
			...menValues(unit.state, beat.side, cast.women),
			...standing(unit.state, beat.side),
			...(refereeNamed ? {} : refereeValue(context)),
			...beat.values,
		}
		// "Logo ao minuto 3… logo aos 4 minutos".
		if (previous && Array.isArray(values.min) && values.min.length > 1) values.min = values.min.filter((phrase) => !/^(?:logo|com apenas)/u.test(phrase))
		if (Array.isArray(values.min) && !values.min.length) values.min = [`aos ${beat.event.minute} minutos`, `ao minuto ${beat.event.minute}`]
		// Two attempts of the same kind make one sentence.
		if (
			next &&
			beat.kind === 'attempt' &&
			next.kind === 'attempt' &&
			beat.side === next.side &&
			beat.side &&
			beat.event.player &&
			next.event.player &&
			!samePlayer(beat.event.player, next.event.player)
		) {
			const kind = outcomeClass(beat) === outcomeClass(next) ? outcomeClass(beat) : 'other'
			const posts = beat.event.outcome === 'post' || next.event.outcome === 'post'
			if (
				!posts &&
				draft.chance('pair') < 45 &&
				addIfRoom(draft, draft.pick(play.PAIRS[kind], sceneOf(cast, beat.side, { ...values, P2: next.event.player }), 'pair', { insist: false }))
			) {
				previous = next
				at++
				continue
			}
		}
		if (previous?.kind === 'attempt' && samePlayer(previous.event.player, beat.event.player)) values.again = 'sim'
		const prefix = connect(draft, unit, beat, previous, at)
		// Two attempts can share a sentence, now and then.
		const joint = prefix && previous && !values.again ? jointFor(draft, prefix, at) : ''
		if (prefix && previous && (draft.chance(`minute${at}`) < 60 || (joint && /^(?:Na resposta|Pouco|Logo)/u.test(prefix)))) values.min = null
		// Stoppage time is said once.
		else if (previous?.event.added && beat.event.added) values.min = null
		else if (prefix && Array.isArray(values.min)) values.min = values.min.filter((phrase) => !/reatamento|parte/u.test(phrase))
		const scene = sceneOf(cast, beat.side, values)
		const slot = `beat${at}`
		// "Na resposta, o guarda-redes defendeu" would put the answer in the wrong mouth.
		const only = /resposta|golo/u.test(prefix) ? (template: string) => /^(?:\{[?!]\w+\})*(?:‹\{min\}, ›)?\{(?:P|o T)\}/u.test(template) : undefined
		const pick = (must: string[]) =>
			draft.pick(beat.bank, scene, slot, { must: [...beat.must, ...must], prefix, only, insist: draft.length === 0 || beat.weight >= 6 })
		const tied = joint
			? draft.pick(beat.bank, scene, slot, {
					must: beat.must,
					prefix,
					only: (template) => !STARTS_WITH_MINUTE.test(template) && !VERBLESS.test(template) && (only?.(template) ?? true),
					accept: ({ text }) => /^[^.:;?…]+\.$/u.test(text) && wordsOf(text) + wordsOf(draft.loose ?? '') <= JOINED_WORDS,
					insist: false,
				})
			: null
		// Said again by the same player: the phrase that knows it, if there is one left.
		const rendered = tied ?? (values.again ? pick(['again']) : null) ?? pick([])
		if (rendered) draft.heard(prefix)
		if (addIfRoom(draft, rendered, undefined, tied ? joint : '')) {
			previous = beat
			refereeNamed ||= rendered?.told.has('arbitro') ?? false
		}
	}
	if (!overviewFirst && draft.length < 3) addOverview()
	if (publico) addIfRoom(draft, draft.pick(play.ATTENDANCE, sceneOf(cast, null, { publico }), 'attendance'), 80)
}

/** Two attempts in one sentence take this many words at most. */
const JOINED_WORDS = 30
const wordsOf = (text: string) => text.split(' ').length
/** Better on their own: the minute first, or no verb ("Oportunidade de…"). */
const STARTS_WITH_MINUTE = /^(?:\{[?!]\w+\})*‹\{min\}, ›/u
const VERBLESS = /^(?:Oportunidade|Duelo)/u

/** ", e, " or "; " before "pouco depois, …"; none when the sentence before is better left alone. */
function jointFor(draft: Draft, prefix: string, at: number) {
	const before = draft.loose
	if (!before || VERBLESS.test(before) || draft.chance(`joint${at}`) >= 70) return ''
	const joints = /^(?:Do outro|Na outra)/u.test(prefix) ? [...play.JOINTS, play.CONTRAST] : play.JOINTS
	// "Rematou, e o guarda-redes defendeu, e, pouco depois, …" goes on for ever.
	return draft.order(joints, `joint${at}`, (joint) => joint).find((joint) => joint !== play.JOINTS[0] || !/ e \p{Ll}/u.test(before)) ?? ''
}

/** What ties a sentence to the one before: the answer, the next try, the restart. */
function connect(draft: Draft, unit: UnitOf<'spell'>, beat: Beat, previous: Beat | null, at: number) {
	const attempt = beat.kind === 'attempt'
	const slot = `connector${at}`
	const say = (options: string[], chance: number) => (draft.chance(slot) < chance ? draft.connector(options, slot) : '')
	if (!previous) {
		if (draft.length) return ''
		if (unit.startsHalf && beat.event.phase === 'second' && (beat.event.minute ?? 46) <= 52) return say(play.SECOND_HALF_STARTS, 60)
		const goal = unit.previous
		if (attempt && goal?.kind === 'goal' && goal.side && goal.side !== beat.side && beat.side && elapsed(goal, beat.event) <= 6)
			return say(play.AFTER_CONCEDING, 50)
		return ''
	}
	if (!attempt || previous.kind !== 'attempt' || !beat.side) return ''
	const gap = elapsed(previous.event, beat.event)
	if (previous.side && beat.side !== previous.side) return say(gap <= 4 ? play.REPLY : play.REPLY.filter((option) => !option.startsWith('Na resposta')), 65)
	return say(gap <= 3 ? play.FOLLOW : gap >= 5 ? play.LATER : [], 50)
}
