/**
 * Added: what happened in the match, from its commentary: `NarrationLine[]` in, events, score and
 * minutes out. Rules only: no model, no service, and the same lines always give the same match, so
 * it is simply run again whenever a line is heard or the user corrects something.
 *
 *   text ─▶ marked text (names.ts) ─▶ cues (extract*.ts) ─▶ the clock (clock.ts)
 *                                                        └▶ the stories (goals.ts, play.ts) ─▶ events
 */
import { type Clock, readClock, type TimedCue } from './clock'
import type { Cue } from './cues'
import { parseLine, type ParsedLine } from './extract'
import { Goals } from './goals'
import { type Draft, Ledger, type Moment } from './ledger'
import { Momentum } from './momentum'
import { castOf, setupKey } from './names'
import { Play } from './play'
import type {
	EventPatch,
	MatchAnalysis,
	MatchCorrections,
	MatchEvent,
	MatchMinute,
	MatchPhase,
	MatchSetup,
	NarrationLine,
	Score,
	Side,
	TeamStats,
} from './types'

export function emptyCorrections(): MatchCorrections {
	return { removed: [], changed: {}, added: [], clock: [] }
}

// ── Lines are read once ───────────────────────────────────────────────────────

/** More lines than a match has; the oldest go first. */
const MOST_REMEMBERED = 12_000
const remembered = new Map<string, Map<string, ParsedLine>>()

function reader(setup: MatchSetup) {
	const key = setupKey(setup)
	let lines = remembered.get(key)
	if (!lines) {
		// One match at a time, and the one before it.
		for (const old of [...remembered.keys()].slice(0, -1)) remembered.delete(old)
		lines = new Map()
		remembered.set(key, lines)
	}
	const cast = castOf(setup)
	const known = lines
	return (text: string, tail: string) => {
		const id = tail ? `${tail}\n${text}` : text
		let line = known.get(id)
		if (!line) {
			line = parseLine(text, tail, cast)
			if (known.size >= MOST_REMEMBERED) known.delete(known.keys().next().value as string)
			known.set(id, line)
		}
		return line
	}
}

interface ReadLine {
	line: NarrationLine
	parsed: ParsedLine
}

function clockCuesOf(lines: ReadLine[]): TimedCue[] {
	const cues: TimedCue[] = []
	for (const { line, parsed } of lines) {
		for (const sentence of parsed.sentences)
			for (const cue of sentence.clock) cues.push({ line: line.index, offsetMs: line.offsetMs, quote: sentence.quote, cue })
	}
	return cues
}

// ── The stories ───────────────────────────────────────────────────────────────

class MatchReader {
	readonly ledger: Ledger
	readonly momentum: Momentum
	private play: Play
	private goals: Goals
	private last: { minute: number; phase: MatchPhase; at: number } | null = null

	constructor(ledger: Ledger, clock: Clock, began: number) {
		this.ledger = ledger
		this.play = new Play(ledger)
		this.momentum = new Momentum(ledger)
		const kickedOff = clock.course.some((event) => event.kind === 'kickoff')
		const early = clock.minuteAt(began)
		this.goals = new Goals(
			ledger,
			kickedOff || clock.phaseAt(began) === 'before' || (early !== null && early.phase === 'first' && early.minute <= 3),
			began,
			this.play,
		)
		this.play.goals = this.goals
	}

	read({ line, parsed }: ReadLine, clock: Clock) {
		if (parsed.sentences.length === 0) return
		let phase = clock.phaseAt(line.offsetMs)
		let at = clock.minuteAt(line.offsetMs)
		// "Golo! E acabou o jogo": what comes before the whistle in a line came before it in the match.
		const over = phase === 'halftime' || phase === 'finished'
		const whistle =
			clock.phaseAt(line.offsetMs - 1) === phase ? -1 : parsed.sentences.findIndex(({ clock: cues }) => cues.some((cue) => cue.type === 'course'))
		const since = { phase, at }
		if (whistle >= 0) [phase, at] = [clock.phaseAt(line.offsetMs - 1), clock.minuteAt(line.offsetMs - 1)]
		this.follow(at, line.offsetMs)
		const scores = parsed.sentences.flatMap((sentence) => sentence.scores.map((spoken) => ({ spoken, sentence })))
		for (const [index, sentence] of parsed.sentences.entries()) {
			const { cues, touches } = sentence
			if (index === whistle + (over ? 1 : 0) && whistle >= 0) {
				phase = since.phase
				at = since.at
				this.follow(at, line.offsetMs)
			}
			this.ledger.meet(sentence, line.offsetMs)
			// While a goal is told, everything is its replay.
			if (!this.goals.telling(line.offsetMs)) this.momentum.hear(sentence, at, line.offsetMs)
			const fouler = this.ledger.person(sentence, sentence.roles.fouler)
			if (fouler && !sentence.recap) this.ledger.fouler = { named: fouler, at: line.offsetMs }
			const busy = cues.length > 0 || sentence.scores.length > 0
			if (!busy && touches.length === 0) continue
			const moment: Moment = { line, sentence, phase, at, scores }
			let touched = 0
			const pass = (until: number) => {
				for (; touched < touches.length && touches[touched].at < until; touched += 1)
					this.ledger.touch(sentence, touches[touched].mention, line.offsetMs)
			}
			if (phase === 'before') {
				for (const cue of cues) if (cue.kind === 'attendance') this.play.attendance(cue, moment)
				continue
			}
			if (sentence.changing) this.play.changing(moment)
			for (const cue of cues) {
				pass(cue.at + 1)
				this.tell(cue, moment)
			}
			pass(Infinity)
			if (!cues.some((cue) => cue.kind === 'goal') && !sentence.recap) this.goals.details(moment)
			for (const score of sentence.scores) this.goals.spoken(score, moment)
		}
	}

	/** Nothing goes on being told across the break, or while the recording was paused. */
	private follow(now: MatchMinute | null, at: number) {
		if (!now) return
		this.momentum.minute(now, at)
		const minute = now.minute + (now.added ?? 0)
		const { last } = this
		if (last && last.phase === now.phase && minute - last.minute > (at - last.at) / 60_000 + 2.5) {
			this.goals.skip()
			this.play.cut()
		} else if (last && last.phase !== now.phase && now.phase !== 'halftime' && now.phase !== 'finished') {
			this.goals.cut()
			this.play.cut()
		}
		this.last = { minute, phase: now.phase, at }
	}

	private tell(cue: Cue, moment: Moment) {
		const { play, goals } = this
		switch (cue.kind) {
			case 'goal':
				return goals.goal(cue, moment)
			case 'noGoal':
				return goals.noGoal(cue, moment)
			case 'disallowed':
				return goals.disallowed(cue, moment)
			case 'confirmed':
				return goals.confirmed(cue, moment)
			case 'review':
				return goals.reviewing(cue, moment)
			case 'penalty':
				return goals.penaltyGiven(cue, moment)
			case 'noPenalty':
				return goals.noPenalty(cue, moment)
			case 'taker':
				return goals.taker(cue, moment)
			case 'penaltyMissed':
			case 'miss':
				return goals.missed(cue, moment)
			case 'restart':
				return goals.restart(moment.line.offsetMs)
			case 'yellow':
				return play.yellow(cue, moment)
			case 'red':
				return play.redCard(cue, moment)
			case 'shot':
			case 'chance':
				return play.shot(cue, moment)
			case 'corner':
				return play.corner(cue, moment)
			case 'offside':
				return play.offside(cue, moment)
			case 'injury':
				return play.injury(cue, moment)
			case 'substitution':
				return play.substitution(cue, moment)
			case 'attendance':
				return play.attendance(cue, moment)
		}
	}
}

// ── The match as it is shown ──────────────────────────────────────────────────

const PHASES: MatchPhase[] = ['before', 'first', 'halftime', 'second', 'extraFirst', 'extraSecond', 'shootout', 'finished']

/** The half a minute belongs to, when the user moves an event to it. */
function phaseOf(minute: number, phase: MatchPhase): MatchPhase {
	if (phase === 'shootout') return phase
	if (minute <= 45) return 'first'
	if (minute <= 90) return 'second'
	return minute <= 105 ? 'extraFirst' : 'extraSecond'
}

function patched(event: MatchEvent, patch: EventPatch | undefined): MatchEvent {
	if (!patch || Object.keys(patch).length === 0) return event
	const changed: MatchEvent = { ...event, ...patch, manual: true }
	delete changed.uncertain
	if (patch.minute !== undefined) {
		if (patch.minute !== null && !(event.minute === patch.minute)) changed.phase = phaseOf(patch.minute, event.phase)
		if (patch.added === undefined && patch.minute !== event.minute) changed.added = null
	}
	return changed
}

interface Placed {
	event: MatchEvent
	/** Where in the match it goes: a point of the recording. */
	at: number
	turn: number
}

function settled(draft: Draft): MatchEvent {
	const { event } = draft
	const copy: MatchEvent = { ...event }
	if (event.kind === 'goal' && event.phase !== 'shootout' && (draft.points < 3 || !event.side || draft.sideFrom === 'context')) copy.uncertain = true
	for (const key of ['manner', 'ownGoal', 'outcome', 'decision', 'about', 'secondYellow', 'count', 'uncertain'] as const)
		if (copy[key] === undefined) delete copy[key]
	return copy
}

/** Where an event the user placed by its minute goes among the ones heard. */
function placeOf(event: MatchEvent, clock: Clock, heardAt: number): number {
	if (event.minute === null) return heardAt
	// Pressed in that very minute: then it was there, and not in the middle of it.
	const there = clock.minuteAt(heardAt)
	if (there && there.phase === event.phase && there.minute === event.minute && (there.added ?? 0) === (event.added ?? 0)) return heardAt
	return clock.offsetOf(event.minute, event.added, event.phase) ?? heardAt
}

const noStats = (): TeamStats => ({ shots: 0, shotsOnTarget: 0, chances: 0, corners: 0, offsides: 0, yellowCards: 0, redCards: 0, substitutions: 0 })

function statsOf(events: MatchEvent[]): Record<Side, TeamStats> {
	const stats = { home: noStats(), away: noStats() }
	for (const { kind, side, outcome, ownGoal, phase } of events) {
		if (!side || phase === 'shootout') continue
		const team = stats[side]
		if (kind === 'goal' && !ownGoal) {
			team.shots += 1
			team.shotsOnTarget += 1
		} else if (kind === 'shot' || kind === 'penaltyMissed' || (kind === 'chance' && outcome)) {
			team.shots += 1
			if (outcome === 'saved') team.shotsOnTarget += 1
		}
		if (kind === 'chance') team.chances += 1
		else if (kind === 'corner') team.corners += 1
		else if (kind === 'offside') team.offsides += 1
		else if (kind === 'yellowCard') team.yellowCards += 1
		else if (kind === 'redCard') team.redCards += 1
		else if (kind === 'substitution') team.substitutions += 1
	}
	return stats
}

function courseEvents(clock: Clock): MatchEvent[] {
	return clock.course.map(({ kind, line, offsetMs, quote, at, phase, count, uncertain }) => ({
		id: `${kind}-${line}`,
		kind,
		side: null,
		phase: at?.phase ?? phase,
		minute: at?.minute ?? null,
		added: at?.added ?? null,
		offsetMs,
		player: null,
		otherPlayer: null,
		quote,
		...(count !== undefined ? { count } : {}),
		...(uncertain ? { uncertain } : {}),
	}))
}

const byTime = (a: { offsetMs: number; index: number }, b: { offsetMs: number; index: number }) => a.offsetMs - b.offsetMs || a.index - b.index

export function analyseMatch(
	lines: NarrationLine[],
	setup: MatchSetup,
	corrections: MatchCorrections,
	provisional: NarrationLine | null = null,
): MatchAnalysis {
	const read = reader(setup)
	const ordered = lines.every((line, at) => at === 0 || byTime(lines[at - 1], line) <= 0) ? lines : [...lines].sort(byTime)
	let tail = ''
	const heard: ReadLine[] = ordered.map((line) => {
		const parsed = read(line.text, tail)
		tail = parsed.tail
		return { line, parsed }
	})
	const removed = new Set(corrections.removed)
	const end = ordered[ordered.length - 1]?.offsetMs ?? 0
	const cues = clockCuesOf(heard)
	const clock = readClock(cues, corrections.clock, removed, end)
	const added = corrections.added.map((event) => ({ event, at: placeOf(event, clock, event.offsetMs) }))
	const ledger = new Ledger(castOf(setup), removed, corrections.changed, added)
	const match = new MatchReader(ledger, clock, ordered[0]?.offsetMs ?? 0)
	for (const one of heard) match.read(one, clock)
	ledger.settleGuess()

	// Everything together, in the order it happened.
	const placed: Placed[] = []
	let turn = 0
	const place = (event: MatchEvent, patch: EventPatch | undefined) => {
		const shown = patched(event, patch)
		placed.push({
			event: shown,
			at: patch?.minute != null && patch.minute !== event.minute ? placeOf(shown, clock, event.offsetMs) : event.offsetMs,
			turn: turn++,
		})
	}
	for (const event of courseEvents(clock)) place(event, corrections.changed[event.id])
	for (const draft of ledger.drafts) if (!draft.dropped && !draft.removed) place(settled(draft), draft.patch)
	for (const { event, at } of added) if (!removed.has(event.id)) placed.push({ event: { ...event, manual: true }, at, turn: turn++ })
	const starts = new Set(['kickoff', 'secondHalf', 'extraTime', 'shootout'])
	const ends = new Set(['halftime', 'fulltime'])
	const rank = ({ event: { kind } }: Placed) => (starts.has(kind) ? 0 : ends.has(kind) ? 2 : 1)
	placed.sort((a, b) => a.at - b.at || rank(a) - rank(b) || a.turn - b.turn)

	const score: Score = { ...ledger.base }
	const events = placed.map(({ event }) => {
		if (event.kind !== 'goal') {
			if (!event.score) return event
			const { score: _, ...rest } = event
			return rest
		}
		if (event.side && event.phase !== 'shootout') score[event.side] += 1
		return { ...event, score: { ...score } }
	})
	const stats = statsOf(events)
	const momentum = match.momentum.points(events)
	const crowd = events.filter((event) => event.kind === 'attendance' && event.count !== undefined)
	const live = events.some((event) => event.kind !== 'attendance')
	const phase = clock.phaseAt(end) ?? (live ? 'first' : 'before')
	return {
		phase: PHASES.includes(phase) ? phase : 'before',
		score,
		events: provisional ? [...events, ...stillSpoken(provisional, read(provisional.text, tail), match, clock, cues, corrections, removed)] : events,
		stats,
		attendance: crowd[crowd.length - 1]?.count ?? null,
		momentum,
		minuteAt: clock.minuteAt,
	}
}

/** What the words still being spoken add: shown, but not counted. Runs last, on the finished match. */
function stillSpoken(
	line: NarrationLine,
	parsed: ParsedLine,
	match: MatchReader,
	clock: Clock,
	cues: TimedCue[],
	corrections: MatchCorrections,
	removed: ReadonlySet<string>,
): MatchEvent[] {
	const one: ReadLine = { line, parsed }
	const { drafts } = match.ledger
	const known = drafts.length
	const spoken = clockCuesOf([one])
	const course =
		spoken.length === 0
			? []
			: courseEvents(readClock([...cues, ...spoken], corrections.clock, removed, line.offsetMs)).filter(
					(event) => event.id === `${event.kind}-${line.index}`,
				)
	match.read(one, clock)
	const events = drafts
		.slice(known)
		.filter((draft) => !draft.dropped && !draft.removed)
		.map(settled)
	return [...course, ...events].map((event) => ({ ...event, provisional: true }))
}
