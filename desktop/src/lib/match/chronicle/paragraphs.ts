/**
 * Added: what each paragraph is made of. A first sentence that tells what happened, a second one for
 * what the first left out, and a third only when there is something worth adding.
 */
import type { MatchEvent, Side } from '../types'
import type { Cast } from './cast'
import { numberWord } from './grammar'
import * as details from './phrases/goal-details'
import * as goals from './phrases/goals'
import * as incidents from './phrases/incidents'
import type { Voice } from './phrases/voices'
import { elapsed, rivalOf, samePlayer, type UnitOf } from './story'
import type { Values } from './template'
import { flag, menValues, minuteValues, ordinal, sceneOf, scoreText, standing } from './values'
import type { Draft, Memory } from './writer'

export interface Context {
	cast: Cast
	voice: Voice
	memory: Memory
}

/** Longer than this and a paragraph is a page. */
export const MAX_WORDS = 56
/** What a paragraph gives up when it still has to say how many were watching, or who refereed. */
export const ROOM_FOR_LAST = 4

/** A sentence more, if there is room for it; what it says decides whether it stays. */
export function addIfRoom(draft: Draft, rendered: ReturnType<Draft['pick']>, words = MAX_WORDS - draft.reserved, joint = '') {
	if (!draft.add(rendered, joint)) return false
	if (draft.words <= words) return true
	draft.dropLast()
	return false
}

const isLate = (event: MatchEvent, from: number) =>
	event.minute !== null && ((event.phase === 'second' && event.minute >= from) || (event.phase === 'extraSecond' && event.minute >= from + 30))

// ── Goals ─────────────────────────────────────────────────────────────────────

function goalBanks(draft: Draft, { event, side, after, state }: UnitOf<'goal'>): string[][] {
	const [ours, theirs] = [after[side], after[rivalOf(side)]]
	const lead = ours - theirs
	const lastGoal = state.goals[state.goals.length - 1]
	if (event.ownGoal) return [goals.OWN_GOAL]
	if (ours === 1 && theirs === 0) {
		if (isLate(event, 86)) return [goals.LATE_LEAD, goals.LATE_OPENER, goals.OPENER]
		if (isLate(event, 75)) return [goals.LATE_OPENER, goals.OPENER]
		if (event.phase === 'first' && event.minute !== null && event.minute <= 6) return [goals.EARLY_OPENER, goals.OPENER]
		return [goals.OPENER]
	}
	if (lead === 0) {
		if (isLate(event, 85)) return [goals.LATE_EQUALIZER, goals.EQUALIZER]
		if (lastGoal && lastGoal.side !== side && elapsed(lastGoal.event, event) <= 5) return [goals.QUICK_EQUALIZER, goals.EQUALIZER]
		return [goals.EQUALIZER]
	}
	if (lead === 1) {
		const story = state.lastLeader === rivalOf(side) ? goals.COMEBACK : goals.REGAIN
		if (isLate(event, 86)) return draft.chance('late') < 75 ? [goals.LATE_LEAD, story] : [story, goals.LATE_LEAD]
		return [story]
	}
	if (lead === 2) return theirs === 0 ? [goals.SECOND, goals.CUSHION] : [goals.CUSHION]
	if (lead > 2) return [goals.ROUT]
	if (lead === -1) return [goals.REDUCE]
	return ours === 1 && isLate(event, 75) ? [goals.CONSOLATION, goals.REDUCE_FAR] : [goals.REDUCE_FAR]
}

export function writeGoal(draft: Draft, unit: UnitOf<'goal'>, { cast, voice, memory }: Context) {
	const { event, side, after, state, byVar } = unit
	const rival = rivalOf(side)
	const lead = after[side] - after[rival]
	const player = event.player
	// Nobody assists a penalty, nor an own goal.
	const assistant = event.manner === 'penalty' || event.ownGoal || samePlayer(event.otherPlayer, player) ? null : event.otherPlayer
	const manner = event.ownGoal ? undefined : event.manner
	const own =
		player && !event.ownGoal
			? state.goals.filter((goal) => goal.side === side && !goal.event.ownGoal && samePlayer(goal.event.player, player)).length + 1
			: 0
	const cameOn = player ? state.substitutions.find((earlier) => samePlayer(earlier.player, player)) : undefined
	const values: Values = {
		...minuteValues(event),
		...menValues(state, side, cast.women),
		P: player,
		Q: assistant,
		como: manner === 'freeKick' && assistant ? ['na sequência de um livre'] : manner && details.MANNER[manner],
		assist: assistant ? details.ASSIST.map((phrase) => phrase.replace('{Q}', assistant)) : null,
		placar: scoreText(after),
		ordinal: ordinal(after[side]),
		conta: after[side] > 2 ? numberWord(after[side]) : null,
		pessoal: ordinal(own),
		quantos: numberWord(own),
		hadTwo: flag(state.worst[rival] >= 2),
		held: flag((event.minute ?? 0) >= 20),
		closing: flag(isLate(event, 65)),
		repeat: flag(own > 1),
		many: flag(after[side] >= 4),
		leads: flag(lead === 1),
		wide: flag(lead >= 2),
		manner,
		...(manner ? { [manner]: 'sim' } : {}),
		entrada: cameOn && cameOn.minute !== null && cameOn.phase !== 'halftime' ? minuteValues(cameOn).min : null,
	}
	const scene = sceneOf(cast, side, values)
	const isTold = (told: Set<string>, name: string) => (name === 'manner' ? told.has('como') || (manner !== undefined && told.has(manner)) : told.has(name))
	const facts = [...(player ? ['P'] : []), ...(assistant ? ['Q'] : []), ...(manner ? ['manner'] : [])]
	const missingFrom = (told: Set<string>) => facts.filter((name) => !isTold(told, name) && !(name === 'Q' && told.has('assist')))
	const mustSay = ['T', ...(values.m ? [] : ['min'])]

	let missing: string[] = []
	const attempt = (bank: string[], slot: string, accept: (missing: string[]) => boolean) => {
		const rendered = draft.pick(bank, scene, slot, {
			must: mustSay,
			accept: (candidate) => (values.min ? candidate.told.has('min') || candidate.told.has('m') : true) && accept(missingFrom(candidate.told)),
		})
		if (!rendered) return false
		missing = missingFrom(rendered.told)
		return draft.add(rendered)
	}
	// A sentence without the scorer is followed by one that names him: now and then, for the rhythm.
	const nameLater = draft.chance('name later') < 22
	const complete = (untold: string[]) => !untold.includes('P') || nameLater
	const banks = goalBanks(draft, unit)
	if (!banks.some((bank, at) => attempt(bank, `goal${at}`, complete))) {
		if (!attempt(goals.PLAIN_GOAL, 'plain', complete)) attempt([...banks.flat(), ...goals.PLAIN_GOAL], 'any', () => true)
	}
	if (missing.includes('P')) {
		const rendered = draft.pick(details.WHO, scene, 'who', { must: ['P'] })
		if (draft.add(rendered)) missing = missing.filter((name) => rendered && !isTold(rendered.told, name) && !(name === 'Q' && rendered.told.has('assist')))
	}
	if (missing.includes('manner') && missing.includes('Q') && manner) {
		if (draft.add(draft.pick(details.HOW_ASSISTED[manner] ?? [], scene, 'how'))) missing = []
	}
	if (missing.includes('manner') && manner) addIfRoom(draft, draft.pick((assistant && details.HOW_AFTER_PASS[manner]) || details.HOW[manner], scene, 'how'))
	if (missing.includes('Q')) addIfRoom(draft, draft.pick(details.ASSISTED, scene, 'assist'))

	// What makes this one different, the most telling first.
	const extra = (bank: string[], slot: string) => draft.length < 4 && addIfRoom(draft, draft.pick(bank, scene, slot, { recalls: slot === 'back' }))
	let extras = 0
	if (byVar) extras += Number(extra(incidents.PENALTY_BY_VAR, 'var'))
	if (own >= 2) extras += Number(extra(own === 2 ? details.BRACE : own === 3 ? details.HAT_TRICK : details.FOUR_GOALS, 'haul'))
	if (player && extras === 0 && !event.ownGoal) {
		const same = (earlier: MatchEvent) => samePlayer(earlier.player, player)
		if (state.missedPenalties.some(same)) extras += Number(extra(details.AFTER_MISSED_PENALTY, 'back'))
		else if (cameOn) extras += Number(extra(elapsed(cameOn, event) <= 4 ? details.SUBSTITUTE_AT_ONCE : details.SUBSTITUTE, 'back'))
		else if (state.disallowed.some(same)) extras += Number(extra(details.AFTER_DISALLOWED, 'back'))
		else if (state.posts.some(same)) extras += Number(extra(details.AFTER_POST, 'back'))
	}
	if (extras > 0 || draft.length > 2) return
	const { minute, phase } = event
	const [ourTries, theirTries] = [state.halfAttempts[side], state.halfAttempts[rival]]
	const options: [boolean, string[]][] = [
		[state.reds[side] > state.reds[rival], details.WITH_FEWER],
		[state.reds[rival] > state.reds[side], details.AGAINST_FEWER],
		[phase === 'first' && minute !== null && minute >= 43 && lead >= 0, details.BEFORE_BREAK],
		[phase === 'second' && minute !== null && minute <= 48, details.AFTER_BREAK],
		[ourTries >= 3 && ourTries > theirTries * 2 && lead <= 1, details.DESERVED],
		[theirTries >= 3 && theirTries > ourTries * 2 && lead >= 0 && lead <= 1, details.AGAINST_THE_RUN],
	]
	for (const [applies, bank] of options) if (applies && draft.chance(bank[0]) < 65 && extra(bank, 'context')) return
	if (lead >= 0 && memory.count('voice in goals') < 2 && draft.chance('voice') < 40 && extra(voice.goal, 'voice')) draft.mark('voice in goals')
}

// ── The other big moments ─────────────────────────────────────────────────────

export function writeDisallowed(draft: Draft, { event, state, byVar }: UnitOf<'disallowedGoal'>, { cast }: Context) {
	const scene = sceneOf(cast, event.side, { ...minuteValues(event), ...standing(state, event.side), P: event.player, var: flag(byVar) })
	const must = ['P', 'min', 'var']
	draft.add(
		draft.pick(incidents.DISALLOWED, scene, 'disallowed', { must: [...must, 'T'] }) ??
			draft.pick(incidents.DISALLOWED, scene, 'disallowed', { must: ['P', 'min'] }),
	)
	if (draft.chance('after') < 75) addIfRoom(draft, draft.pick(incidents.DISALLOWED_AFTER, scene, 'after', { insist: false }))
}

export function writePenaltyMissed(draft: Draft, { event, state, byVar }: UnitOf<'penaltyMissed'>, { cast }: Context) {
	const { outcome } = event
	const scene = sceneOf(cast, event.side, {
		...minuteValues(event),
		...standing(state, event.side),
		P: event.player,
		Q: outcome === 'saved' || !outcome ? event.otherPlayer : null,
		saved: flag(outcome === 'saved' || (!outcome && event.otherPlayer !== null)),
		post: flag(outcome === 'post'),
		destino: outcome === 'wide' ? 'ao lado' : outcome === 'over' ? 'por cima' : null,
	})
	const bank = incidents.PENALTY_MISSED
	draft.add(
		draft.pick(bank, scene, 'penalty', { must: ['P', 'Q', 'min', 'saved', 'post', 'destino'] }) ??
			draft.pick(bank, scene, 'penalty', { must: ['P', 'min'] }) ??
			draft.pick(bank, scene, 'penalty'),
	)
	if (byVar && addIfRoom(draft, draft.pick(incidents.PENALTY_BY_VAR, scene, 'var'))) return
	if (draft.chance('after') < 80) addIfRoom(draft, draft.pick(incidents.PENALTY_MISSED_AFTER, scene, 'after', { insist: false }))
}

/** Whoever referees is named twice at most: the story is about the teams. */
export function refereeValue({ cast, memory }: Context): Values {
	return { arbitro: memory.count('arbitro') < 2 ? cast.values.arbitro : null }
}

export function writeRedCard(draft: Draft, { event, state, byVar }: UnitOf<'redCard'>, context: Context) {
	const { cast } = context
	const scene = sceneOf(cast, event.side, {
		...minuteValues(event),
		...standing(state, event.side),
		...menValues(state, event.side, cast.women),
		...refereeValue(context),
		P: event.player,
		second: flag(event.secondYellow),
		firstRed: flag(event.side && state.reds[event.side] === 1),
	})
	const bank = incidents.RED_CARD
	draft.add(
		draft.pick(bank, scene, 'red', { must: ['P', 'T', 'min', 'second'] }) ??
			draft.pick(bank, scene, 'red', { must: ['P', 'min'] }) ??
			draft.pick(bank, scene, 'red'),
	)
	if (byVar && addIfRoom(draft, draft.pick(incidents.RED_CARD_BY_VAR, scene, 'var'))) return
	if (event.side && draft.chance('after') < 80) addIfRoom(draft, draft.pick(incidents.RED_CARD_AFTER, scene, 'after', { insist: false }))
}

export function writeVar(draft: Draft, { event, about, subject, state }: UnitOf<'var'>, { cast }: Context) {
	const side: Side | null = subject?.side ?? event.side
	const scene = sceneOf(cast, side, { ...minuteValues(event), ...standing(state, side) })
	const banks = event.decision === 'confirmed' ? incidents.VAR_CONFIRMED : incidents.VAR_OVERTURNED
	const must = about === 'penalty' || about === 'penaltyAlone' ? ['T', 'min'] : []
	draft.add(draft.pick(banks[about], scene, 'var', { must }) ?? draft.pick(banks[about], scene, 'var') ?? draft.pick(banks.other, scene, 'var'))
}
