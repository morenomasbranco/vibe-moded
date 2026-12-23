/**
 * Added: the book the match is written into while its commentary is read: the events so far, whose
 * players are whose, who has the ball, and the score, with the user's corrections already in it.
 */
import type { Cue, ParsedSentence, SpokenScore } from './cues'
import type { Cast, Person } from './names'
import { nameTolerance, soundDistance } from './sound'
import type { EventPatch, MatchEvent, MatchEventKind, MatchMinute, MatchPhase, NarrationLine, Score, Side } from './types'

export const other = (side: Side): Side => (side === 'home' ? 'away' : 'home')

/** How it is known whose an event is, from the surest: said, by the player, by the score, by who had the ball. */
export type SideSource = 'said' | 'player' | 'score' | 'context' | null

export interface Draft {
	event: MatchEvent
	sideFrom: SideSource
	/** Who is in it, by sound, to know them again. */
	playerKey: string | null
	otherKey: string | null
	/** How sure `player` is: 3 said to be the one, 2 told as the one doing it, 1 worked out. */
	playerRank: number
	otherRank: number
	/** When it was last spoken of. */
	toldAt: number
	/** The evidence for a goal; from 3 it is certain. */
	points: number
	/** Turned into another event, or never happened. */
	dropped: boolean
	/** The user said it did not happen: kept, so that its retelling is known for what it is. */
	removed: boolean
	/** A chance that was told as missed: the goal that follows is another move. */
	missed?: boolean
	patch?: EventPatch
}

/** A goal being told: the shout, the scorer, the replay, until play starts again. */
export interface GoalStory {
	draft: Draft
	since: number
	restarted: boolean
	/** The score was said with it already in. */
	settled?: boolean
}

/** A penalty, from the whistle to what became of it. */
export interface PenaltyStory {
	draft: Draft
	since: number
	taker: Named | null
	resolved: number | null
	missed: Draft | null
	/** Who was brought down, and by whom, until it is known whose they are. */
	winner: Named | null
	culprit: Named | null
}

export interface Named {
	/** To write down; null for one that is not certain. */
	name: string | null
	side: Side | null
	key: string
}

export interface Moment {
	line: NarrationLine
	sentence: ParsedSentence
	/** Null while nothing told what part of the match this is. */
	phase: MatchPhase | null
	at: MatchMinute | null
	/** The scores said anywhere in the line, each with its sentence. */
	scores: { spoken: SpokenScore; sentence: ParsedSentence }[]
}

/** From this many names on, a squad is the whole squad: nobody else plays. */
const WHOLE_SQUAD = 16

/** "Prestianni, defende o guarda-redes, golo!": it went in from somebody else's foot. */
export function parried({ cues }: ParsedSentence, goal: Cue | null) {
	return goal !== null && cues.some((cue) => cue.kind === 'shot' && cue.outcome === 'saved' && cue.at < goal.at)
}

export function sameName(a: string | null, b: string | null) {
	if (a === null || b === null) return false
	if (a === b) return true
	if (a.includes(':') || b.includes(':')) return false
	const [one, two] = [a.split(' '), b.split(' ')]
	const alike = (x: string, y: string) => x === y || soundDistance(x, y, nameTolerance(Math.max(x.length, y.length))) < Infinity
	// "Paulo Oliveira" is not Nelson Oliveira, but "Oliveira" may be either.
	if (one.length > 1 && two.length > 1) return alike(one[0], two[0]) && alike(one[one.length - 1], two[two.length - 1])
	const [short, long] = one.length === 1 ? [one[0], two] : [two[0], one]
	return long.some((word) => alike(word, short))
}

export class Ledger {
	drafts: Draft[] = []
	/** Who had the ball last. */
	ball: { side: Side | null; at: number; player: Named | null } | null = null
	/** Who gave away the last foul: the card that follows is for them. */
	fouler: { named: Named; at: number } | null = null
	/** The last player whose name was all that was said: "Froholdt! Golo!". */
	called: { named: Named; at: number } | null = null
	private guessed: { draft: Draft; side: Side } | null = null
	/** The last team named by itself, whatever was said of it. */
	spokenOf: { side: Side; at: number } | null = null
	/** Goals from before the recording, when it starts in the middle of a match. */
	base: Score = { home: 0, away: 0 }
	private ids = new Map<string, number>()
	private sides = new Map<string, Record<Side, number>>()
	private officials = new Set<string>()

	constructor(
		readonly cast: Cast,
		private removed: ReadonlySet<string>,
		private changed: Record<string, EventPatch>,
		/** The user's own events, with the point of the recording each belongs to. */
		readonly added: { event: MatchEvent; at: number }[],
	) {}

	// ── People ────────────────────────────────────────────────────────────────

	/** Who a sentence tells about before anything else: referees, coaches, who plays for whom. */
	meet(sentence: ParsedSentence, at: number) {
		const team = this.onlyTeam(sentence)
		if (team && !sentence.recap) this.spokenOf = { side: team, at }
		const called = this.person(sentence, sentence.roles.named)
		// "Ricardo! Ricardo! Rico! Golo!": what the shouting made of a name does not replace it.
		if (called && !(this.stranger(called) && this.called && at - this.called.at <= 15_000)) this.called = { named: called, at }
		for (const mention of sentence.mentions) if (mention.mark === 'N' && mention.people.length === 0) this.officials.add(mention.key)
		for (const { player, team } of sentence.belongs) {
			const [person, side] = [sentence.mentions[player], sentence.mentions[team]?.side]
			if (person && side && person.people.length === 0) this.learn(person.key, side, 3)
		}
	}

	/** A name in neither squad, when both were given: most likely a word misheard. */
	stranger(named: Named | null) {
		return named !== null && this.cast.players.home > 0 && this.cast.players.away > 0 && !named.key.includes(':')
	}

	learn(key: string | null, side: Side | null, weight = 1) {
		if (!key || !side || key.includes(':')) return
		const known = [...this.sides.keys()].find((other) => sameName(other, key))
		const votes = known ? this.sides.get(known)! : { home: 0, away: 0 }
		votes[side] += weight
		if (!known) this.sides.set(key, votes)
		if (this.learned(key) !== side) return
		// Now it is known whose the earlier ones were too.
		for (const draft of this.drafts) {
			if (draft.event.side === null && sameName(draft.playerKey, key)) {
				draft.event.side = draft.event.ownGoal ? other(side) : side
				draft.sideFrom = 'player'
			}
		}
	}

	private learned(key: string): Side | null {
		const votes = { home: 0, away: 0 }
		for (const [known, { home, away }] of this.sides) {
			if (!sameName(known, key)) continue
			votes.home += home
			votes.away += away
		}
		if (votes.home > votes.away * 2) return 'home'
		return votes.away > votes.home * 2 ? 'away' : null
	}

	person(sentence: ParsedSentence, mark: number | undefined, hint: Side | null = null): Named | null {
		if (mark === undefined) return null
		const mention = sentence.mentions[mark]
		if (!mention || mention.mark !== 'P' || (mention.people.length === 0 && this.officials.has(mention.key))) return null
		const known = (person: Person): Named => ({ name: person.name, side: person.side, key: `${person.side}:${person.name}` })
		if (mention.people.length === 1) return known(mention.people[0])
		if (mention.people.length > 1) {
			// "Gabriel Silva, o Gabriel a puxar para o pé direito".
			const beside = mention.people.filter((person) => sentence.mentions.some(({ people }) => people.length === 1 && people[0] === person))
			const fitting = beside.length === 1 ? beside : hint ? mention.people.filter((person) => person.side === hint) : []
			return fitting.length === 1 ? known(fitting[0]) : { name: null, side: mention.side, key: mention.key }
		}
		const side = this.learned(mention.key)
		const { players } = this.cast
		const whose = hint ?? side
		const whole = whose ? players[whose] >= WHOLE_SQUAD : players.home >= WHOLE_SQUAD && players.away >= WHOLE_SQUAD
		return { name: whole ? null : mention.heard, side, key: mention.key }
	}

	team(sentence: ParsedSentence, mark: number | undefined): Side | null {
		return mark === undefined ? null : (sentence.mentions[mark]?.side ?? null)
	}

	/** Whose a cue is, and how that is known. */
	sideOf(cue: Cue, sentence: ParsedSentence): [Side | null, SideSource] {
		const team = this.team(sentence, cue.team)
		if (team) return [team, 'said']
		const against = this.team(sentence, cue.against)
		if (against) return [other(against), 'said']
		const player = this.person(sentence, cue.player)
		if (player?.side) return [player.side, 'player']
		const rival = this.person(sentence, cue.rival)
		if (rival?.side) return [other(rival.side), 'player']
		return [null, null]
	}

	/** The one team a sentence names, when it names just one. */
	onlyTeam(sentence: ParsedSentence): Side | null {
		const sides = new Set(sentence.mentions.filter((mention) => mention.mark === 'T').map((mention) => mention.side))
		return sides.size === 1 ? [...sides][0] : null
	}

	touch(sentence: ParsedSentence, mark: number, at: number) {
		const mention = sentence.mentions[mark]
		const player = this.person(sentence, mark)
		const side = mention.mark === 'T' ? mention.side : (player?.side ?? null)
		if (side || player) this.ball = { side, at, player }
	}

	/** Who had the ball in the last few seconds. */
	attacking(at: number, within: number): Side | null {
		return this.ball && at - this.ball.at <= within ? this.ball.side : null
	}

	// ── Events ────────────────────────────────────────────────────────────────

	create(kind: MatchEventKind, moment: Moment, side: Side | null, sideFrom: SideSource): Draft {
		const { line, sentence, phase } = moment
		const slot = `${kind}-${line.index}`
		const turn = (this.ids.get(slot) ?? 0) + 1
		this.ids.set(slot, turn)
		const id = turn === 1 ? slot : `${slot}-${turn}`
		const at = saidOrShown(moment, moment.at)
		const draft: Draft = {
			event: {
				id,
				kind,
				side,
				phase: at?.phase ?? phase ?? 'first',
				minute: at?.minute ?? null,
				added: at?.added ?? null,
				offsetMs: line.offsetMs,
				player: null,
				otherPlayer: null,
				quote: sentence.quote,
			},
			sideFrom: side ? sideFrom : null,
			playerKey: null,
			otherKey: null,
			playerRank: 0,
			otherRank: 0,
			toldAt: line.offsetMs,
			points: 0,
			dropped: false,
			removed: this.removed.has(id),
			patch: this.changed[id],
		}
		// The user wrote it down before it was heard.
		if (
			this.added.some(
				({ event, at: when }) =>
					event.kind === kind && when <= line.offsetMs + 15_000 && line.offsetMs - when <= 120_000 && (!side || !event.side || event.side === side),
			)
		)
			draft.dropped = true
		this.drafts.push(draft)
		return draft
	}

	setPlayer(draft: Draft, named: Named | null, rank: number) {
		if (!named) return
		// "Tiago Lopes", and "o Tiago" after that: the longer one stays.
		if (named.name && draft.event.player && sameName(named.key, draft.playerKey)) {
			if (named.name.split(' ').length > draft.event.player.split(' ').length && !named.key.includes(':'))
				[draft.event.player, draft.playerKey] = [named.name, named.key]
			draft.playerRank = Math.max(rank, draft.playerRank)
			return
		}
		if (rank <= draft.playerRank && draft.event.player !== null) return
		// The other team's player did not do it, unless nobody said which team it was.
		const side = draft.event.ownGoal && draft.event.side ? other(draft.event.side) : draft.event.side
		if (side && named.side && named.side !== side) {
			if (draft.sideFrom !== 'context' || rank < 2) return
			draft.event.side = draft.event.ownGoal ? other(named.side) : named.side
			draft.sideFrom = 'player'
		}
		if (named.name === null && draft.event.player !== null) return
		draft.event.player = named.name
		draft.playerKey = named.key
		draft.playerRank = rank
		if (!draft.event.side && named.side) {
			draft.event.side = draft.event.ownGoal ? other(named.side) : named.side
			draft.sideFrom = 'player'
		} else if (draft.sideFrom === 'context' && named.side && rank >= 2) draft.sideFrom = 'player'
		else if (draft.event.side && draft.sideFrom !== 'context' && !draft.event.ownGoal) this.learn(named.key, draft.event.side)
		if (sameName(draft.playerKey, draft.otherKey)) this.clearOther(draft)
	}

	setOther(draft: Draft, named: Named | null, rank: number, side: Side | null) {
		if (!named || named.name === null || rank <= draft.otherRank) return
		if (side && named.side && named.side !== side) return
		if (sameName(named.key, draft.playerKey)) return
		if (side && draft.sideFrom !== 'context') this.learn(named.key, side)
		draft.event.otherPlayer = named.name
		draft.otherKey = named.key
		draft.otherRank = rank
	}

	private clearOther(draft: Draft) {
		draft.event.otherPlayer = null
		draft.otherKey = null
		draft.otherRank = 0
	}

	/** Nobody says yet whose the goal is: most likely the team they had just spoken of, if nothing better comes. */
	guess(draft: Draft, at: number) {
		this.settleGuess()
		if (!draft.event.side && this.spokenOf && at - this.spokenOf.at <= 20_000) this.guessed = { draft, side: this.spokenOf.side }
	}

	settleGuess() {
		if (this.guessed && !this.guessed.draft.event.side) this.setSide(this.guessed.draft, this.guessed.side, 'context')
		this.guessed = null
	}

	/** Whose it is comes from what was going on, or from the shot before it, and not from its own words. */
	lent(draft: Draft) {
		return draft.sideFrom === 'context' || (draft.sideFrom === 'player' && draft.playerRank < 2)
	}

	setSide(draft: Draft, side: Side | null, from: SideSource) {
		if (!side) return
		const order: SideSource[] = [null, 'context', 'player', 'score', 'said']
		if (draft.event.side && order.indexOf(from) <= order.indexOf(draft.sideFrom)) return
		if (draft.event.side && draft.sideFrom !== 'context' && draft.event.side !== side) return
		draft.event.side = side
		draft.sideFrom = from
		if (from === 'said' || from === 'score') this.learn(draft.playerKey, draft.event.ownGoal ? other(side) : side)
	}

	// ── The score ─────────────────────────────────────────────────────────────

	/** Each score a spoken one can be: "2-1" alone may be told from either side. */
	readings(spoken: SpokenScore, sentence: ParsedSentence): Score[] {
		const { first, second } = spoken
		if (spoken.ordered) {
			const [one, two] = spoken.ordered.map((mark) => this.team(sentence, mark))
			if (one && two && one !== two) return [one === 'home' ? { home: first, away: second } : { home: second, away: first }]
			return []
		}
		const side = this.team(sentence, spoken.team)
		if (side) return [side === 'home' ? { home: first, away: second } : { home: second, away: first }]
		return first === second
			? [{ home: first, away: second }]
			: [
					{ home: first, away: second },
					{ home: second, away: first },
				]
	}

	/** Goals so far, as the user left them; `all` counts the ones they removed too. */
	score(at: number, all = false, without?: Draft): Score {
		const score = { ...this.base }
		for (const draft of this.drafts) {
			if (draft === without || draft.dropped || (draft.removed && !all) || draft.event.phase === 'shootout') continue
			const side = draft.patch?.side !== undefined ? draft.patch.side : draft.event.side
			if ((draft.patch?.kind ?? draft.event.kind) === 'goal' && side) score[side] += 1
		}
		for (const { event, at: when } of this.added) {
			if (event.kind === 'goal' && event.side && when <= at && event.phase !== 'shootout') score[event.side] += 1
		}
		return score
	}
}

/** "Golo aos 23 minutos" happened at 23, even if the clock here says 24. */
export function saidOrShown({ sentence }: Pick<Moment, 'sentence'>, at: MatchMinute | null): MatchMinute | null {
	const said = sentence.minute
	if (!at || !said || at.phase === 'halftime' || at.phase === 'finished') return at
	const minute = at.phase === 'second' && said.minute <= 45 ? said.minute + 45 : said.minute
	const shown = at.minute + (at.added ?? 0)
	if (Math.abs(minute + (said.added ?? 0) - shown) > 2 || minute > (at.phase === 'first' ? 45 : at.phase === 'second' ? 90 : 120)) return at
	return { minute, added: said.added ?? (at.added !== null && minute === at.minute ? at.added : null), phase: at.phase }
}

/** Whether a minute said in the sentence is one that has gone by: "golo de Pavlidis aos 12 minutos". */
export function longGone({ sentence, at }: Moment): boolean {
	const said = sentence.minute
	if (!said || !at) return false
	if (said.half === 'first' && at.phase !== 'first') return true
	const now = at.minute + (at.added ?? 0)
	const minute = said.half === 'second' && said.minute <= 45 ? said.minute + 45 : said.minute
	if (at.phase === 'second' && said.minute <= 45 && Math.abs(said.minute + 45 - now) <= 3) return false
	return minute < now - 3
}
