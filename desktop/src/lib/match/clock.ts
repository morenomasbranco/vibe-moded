/**
 * Added: the match clock, put together from the whistles and the minutes heard, and from what the
 * user says. Between two of those it runs with the recording's own clock. One minute that does not
 * fit is taken for a slip of the tongue (or of the speech engine); two that agree move the clock.
 */
import type { AddedCue, ClockCue, CourseCue, MinuteCue } from './extract-course'
import type { ClockAnchor, MatchMinute, MatchPhase } from './types'

const MINUTE = 60_000
/** The minute each half starts from, and how long it is. */
export const BASE: Partial<Record<MatchPhase, number>> = { first: 0, second: 45, extraFirst: 90, extraSecond: 105 }
export const LENGTH: Partial<Record<MatchPhase, number>> = { first: 45, second: 45, extraFirst: 15, extraSecond: 15 }
const ORDER: MatchPhase[] = ['before', 'first', 'halftime', 'second', 'extraFirst', 'extraSecond', 'shootout', 'finished']
/** No half goes on longer than this after its time is up. */
const MOST_ADDED = 20
/** For so long is a half still said to be at its last minute. */
const STILL_WHOLE = 12
/** A break nobody said was over ends by itself. */
const BREAK = 15.5 * MINUTE

export type CourseEventKind = 'kickoff' | 'halftime' | 'secondHalf' | 'extraTime' | 'shootout' | 'fulltime' | 'addedTime'

export interface CourseEvent {
	kind: CourseEventKind
	line: number
	offsetMs: number
	quote: string
	at: MatchMinute | null
	phase: MatchPhase
	count?: number
	uncertain?: boolean
}

export interface TimedCue {
	line: number
	offsetMs: number
	quote: string
	cue: ClockCue
}

interface Anchor {
	offsetMs: number
	/** Since the half began. */
	elapsed: number
}

interface Segment {
	phase: MatchPhase
	from: number
	anchors: Anchor[]
	/** Its beginning was heard, so the minutes said only fine-tune it. */
	heard: boolean
	/** How sure its clock is: 1 a minute that may be about something else, 2 a minute of now, 4 the user. */
	trust: number
	/** Stopped at this minute: a break. */
	still?: MatchMinute
}

interface Vote {
	phase: MatchPhase
	offsetMs: number
	elapsed: number
	weight: number
	ahead: boolean
}

export interface Clock {
	/** Null while nothing has told what part of the match this is. */
	phaseAt: (offsetMs: number) => MatchPhase | null
	minuteAt: (offsetMs: number) => MatchMinute | null
	/** The point of the recording a minute was at, to put what the user adds in its place. */
	offsetOf: (minute: number, added: number | null, phase: MatchPhase) => number | null
	course: CourseEvent[]
}

const running = (phase: MatchPhase) => BASE[phase] !== undefined
const minuteOf = (elapsed: number) => Math.floor(Math.max(0, elapsed) / MINUTE) + 1

function elapsedIn(segment: Segment, offsetMs: number): number | null {
	const { anchors } = segment
	if (anchors.length === 0) return null
	let last = anchors[0]
	let next: Anchor | undefined
	for (const anchor of anchors) {
		if (anchor.offsetMs <= offsetMs) last = anchor
		else {
			next = anchor
			break
		}
	}
	const elapsed = Math.max(0, last.elapsed + offsetMs - last.offsetMs)
	// Never later than the minute heard next.
	return next && next !== last ? Math.min(elapsed, next.elapsed) : elapsed
}

function minuteIn(segment: Segment, offsetMs: number): MatchMinute | null {
	const { phase, still } = segment
	if (still) return still
	if (!running(phase)) return null
	const elapsed = elapsedIn(segment, offsetMs)
	if (elapsed === null) return null
	const [minute, length] = [minuteOf(elapsed), LENGTH[phase]!]
	return minute > length
		? { minute: BASE[phase]! + length, added: Math.min(minute - length, MOST_ADDED), phase }
		: { minute: BASE[phase]! + minute, added: null, phase }
}

class ClockReader {
	segments: Segment[] = []
	course: CourseEvent[] = []
	private dissent: Vote | null = null
	/** The recording skips parts of the match (it was paused, or cut): minutes said are believed when they run ahead. */
	private skips = false
	private extraAnnounced: number | null = null
	private quietUntil: Partial<Record<CourseEventKind, number>> = {}

	constructor(private removed: ReadonlySet<string>) {}

	get current(): Segment | undefined {
		return this.segments[this.segments.length - 1]
	}

	private get phase(): MatchPhase | null {
		return this.current?.phase ?? null
	}

	private elapsed(offsetMs: number) {
		const { current } = this
		return current && !current.still ? elapsedIn(current, offsetMs) : null
	}

	private begin(phase: MatchPhase, from: number, anchors: Anchor[], heard: boolean, trust: number, still?: MatchMinute) {
		this.dissent = null
		this.segments.push({ phase, from, anchors, heard, trust, still })
	}

	/** Tells an event, unless the user said that it did not happen; then its retelling is not heard either. */
	private tell(kind: CourseEventKind, cue: TimedCue, extra: Partial<CourseEvent> = {}): boolean {
		if ((this.quietUntil[kind] ?? -Infinity) >= cue.offsetMs) return false
		if (this.removed.has(`${kind}-${cue.line}`)) {
			this.quietUntil[kind] = cue.offsetMs + 6 * MINUTE
			return false
		}
		const { current } = this
		const at = current ? minuteIn(current, cue.offsetMs) : null
		this.course.push({ kind, line: cue.line, offsetMs: cue.offsetMs, quote: cue.quote, at, phase: current?.phase ?? 'first', ...extra })
		return true
	}

	// ── What happens by itself ────────────────────────────────────────────────

	/** Breaks end and halves are over even when nobody says so. */
	advance(offsetMs: number) {
		for (let turn = 0; turn < 4; turn += 1) {
			const { current } = this
			if (!current) return
			const elapsed = this.elapsed(offsetMs)
			if (current.phase === 'halftime' && offsetMs - current.from > BREAK + MINUTE) {
				this.begin('second', current.from + BREAK, [{ offsetMs: current.from + BREAK, elapsed: 0 }], false, 1)
			} else if (current.phase === 'first' && elapsed !== null && elapsed > 65 * MINUTE) {
				// Neither the end of the first half nor the start of the second was heard.
				const restart = offsetMs - elapsed + 62 * MINUTE
				this.begin('halftime', restart - BREAK, [], false, 1, { minute: 45, added: null, phase: 'halftime' })
				this.begin('second', restart, [{ offsetMs: restart, elapsed: 0 }], false, 1)
			} else if (this.extraAnnounced !== null && current.phase === 'second' && offsetMs - this.extraAnnounced > 6 * MINUTE) {
				this.startExtra(this.extraAnnounced + 5 * MINUTE, 1)
			} else if (current.phase === 'extraFirst' && (current.still ? offsetMs - current.from > 4 * MINUTE : (elapsed ?? 0) > 19 * MINUTE)) {
				const from = current.still ? current.from + 2 * MINUTE : offsetMs - elapsed! + 17 * MINUTE
				this.begin('extraSecond', from, [{ offsetMs: from, elapsed: 0 }], false, 1)
			} else return
		}
	}

	private startExtra(offsetMs: number, trust: number) {
		this.extraAnnounced = null
		this.begin('extraFirst', offsetMs, [{ offsetMs, elapsed: 0 }], trust > 1, trust)
	}

	// ── The user ──────────────────────────────────────────────────────────────

	user(anchor: ClockAnchor) {
		const { phase, offsetMs } = anchor
		// Whatever was heard that comes later in a match than what the user says did not happen.
		while (this.current && ORDER.indexOf(this.current.phase) > ORDER.indexOf(phase)) {
			const { from, phase: wrong } = this.segments.pop()!
			const kind = { halftime: 'halftime', second: 'secondHalf', finished: 'fulltime', shootout: 'shootout', first: 'kickoff' }[wrong as string]
			this.course = this.course.filter((event) => event.kind !== kind || event.offsetMs < from)
		}
		if (!running(phase)) {
			if (this.phase === phase) return
			this.begin(phase, offsetMs, [], true, 4, stillAt(phase, this.phase))
			return
		}
		const elapsed = Math.max(0, (anchor.minute - BASE[phase]! - 0.5) * MINUTE)
		const start = offsetMs - elapsed
		const { current } = this
		if (current?.phase === phase && !current.still) {
			current.anchors = current.heard ? [...current.anchors.filter((other) => other.offsetMs < offsetMs), { offsetMs, elapsed }] : [{ offsetMs, elapsed }]
			if (!current.heard) current.from = this.boundary(start, 1)
			current.trust = 4
			this.dissent = null
			return
		}
		this.begin(phase, this.boundary(start, 0), [{ offsetMs, elapsed }], false, 4)
	}

	/** Where a half that began at `start` can begin, given what came before it (`skip` segments from the end). */
	private boundary(start: number, skip: number) {
		const before = this.segments[this.segments.length - 1 - skip]
		if (before) return Math.max(start, before.from + 1)
		return start <= 0 ? -Infinity : start
	}

	// ── The whistles ──────────────────────────────────────────────────────────

	courseCue(timed: TimedCue, cue: CourseCue) {
		const { offsetMs } = timed
		const { weight } = cue
		const { phase, current } = this
		const elapsed = this.elapsed(offsetMs)
		const minutes = elapsed === null ? null : elapsed / MINUTE
		const start: Anchor[] = [{ offsetMs, elapsed: 0 }]
		/** The clock says it is about time; `sooner` is how early it may be believed all the same. */
		const due = (at: number, sooner: number) =>
			minutes === null || minutes >= at || (weight >= 2 && minutes >= sooner) || weight === 3 || (this.skips && weight >= 2)
		const doubt = (at: number) => (minutes !== null && minutes < at ? { uncertain: true } : {})
		switch (cue.kind) {
			case 'kickoff': {
				// Minutes heard before the whistle were about other matches.
				const mistaken =
					phase === 'first' &&
					!current!.heard &&
					current!.trust < 4 &&
					weight >= 2 &&
					(current!.trust < 2 || current!.anchors.length < 2 || minutes! < 4)
				if (phase !== null && !mistaken) {
					if (phase === 'halftime' && weight >= 2 && offsetMs - current!.from > 8 * MINUTE) this.courseCue(timed, { ...cue, kind: 'secondHalf' })
					return
				}
				if (phase === null && weight < 2 && this.course.length > 0) return
				if (this.removed.has(`kickoff-${timed.line}`) || (this.quietUntil.kickoff ?? -Infinity) >= offsetMs) {
					this.tell('kickoff', timed)
					return
				}
				this.segments = []
				this.begin('first', offsetMs, start, true, 3)
				this.tell('kickoff', timed)
				return
			}
			case 'halftime': {
				if (phase !== null && phase !== 'first') return
				if (phase === null ? weight < 2 : !due(43, 32)) return
				const at: MatchMinute = {
					minute: 45,
					added: minutes !== null && minutes >= 45 ? Math.min(minuteOf(elapsed!) - 45, MOST_ADDED) : null,
					phase: 'first',
				}
				if (!this.tell('halftime', timed, { at, phase: 'first', ...doubt(40) })) return
				if (phase === null) this.begin('first', -Infinity, [], false, 1)
				this.begin('halftime', offsetMs, [], true, 3, { minute: 45, added: null, phase: 'halftime' })
				return
			}
			case 'secondHalf': {
				if (phase === 'extraFirst' && (current!.still || (minutes ?? 0) > 13) && weight >= 2) this.courseCue(timed, { ...cue, kind: 'extraSecond' })
				// The break ended by itself a moment ago: now it is known when.
				const late = phase === 'second' && !current!.heard && current!.trust <= 1 && (minutes ?? 0) < 6
				if (phase !== 'halftime' && !late && !((phase === null || phase === 'first') && weight >= 2 && due(45, 32))) return
				if (late) this.segments.pop()
				if (phase === null) this.begin('first', -Infinity, [], false, 1)
				this.begin('second', offsetMs, start, true, 3)
				if (!this.tell('secondHalf', timed)) this.segments.pop()
				return
			}
			case 'extraTime': {
				if (this.extraAnnounced !== null) return
				if (phase === 'finished' && offsetMs - current!.from < 8 * MINUTE) this.reopen()
				if (this.phase !== 'second' || !((this.elapsed(offsetMs) ?? Infinity) >= 43 * MINUTE || this.skips)) return
				if (this.tell('extraTime', timed)) this.extraAnnounced = offsetMs
				return
			}
			case 'extraStart': {
				if (phase === 'finished' && offsetMs - current!.from < 12 * MINUTE) this.reopen()
				if (this.phase !== 'second') return
				const told = this.extraAnnounced !== null
				this.startExtra(offsetMs, 3)
				if (!told) this.tell('extraTime', timed)
				return
			}
			case 'extraHalf': {
				if (phase === 'extraFirst' && !current!.still)
					this.begin('extraFirst', offsetMs, [], true, 3, { minute: 105, added: null, phase: 'extraFirst' })
				return
			}
			case 'extraSecond': {
				if (phase === 'extraFirst') this.begin('extraSecond', offsetMs, start, true, 3)
				return
			}
			case 'shootout': {
				if (phase === 'finished' && offsetMs - current!.from < 10 * MINUTE) this.reopen()
				const over =
					(this.phase === 'extraSecond' && (minutes ?? 15) >= 12) ||
					(this.phase === 'extraFirst' && (minutes ?? 0) >= 14) ||
					(this.phase === 'second' && ((minutes ?? 45) >= 45 || this.skips))
				if (!over) return
				const at: MatchMinute = { minute: this.phase === 'second' ? 90 : 120, added: null, phase: 'shootout' }
				if (!this.tell('shootout', timed, { at, phase: 'shootout' })) return
				this.extraAnnounced = null
				this.begin('shootout', offsetMs, [], true, 3, at)
				return
			}
			case 'decided': {
				if (phase !== 'shootout' || offsetMs - current!.from < 3 * MINUTE || !this.tell('fulltime', timed, { at: current!.still ?? null, phase }))
					return
				this.begin('finished', offsetMs, [], true, 3, { minute: current!.still?.minute ?? 120, added: null, phase: 'finished' })
				return
			}
			case 'fulltime': {
				if (phase === 'halftime' || phase === 'before' || phase === 'finished') return
				if (phase === null && weight < 2) return
				if (phase === 'first' && !(minutes === null ? weight === 3 : minutes >= 80)) return
				if (phase === 'second' && (!due(43, 38) || this.extraAnnounced !== null)) return
				if ((phase === 'extraFirst' && (minutes ?? 0) < 28) || (phase === 'extraSecond' && !due(13, 12))) return
				const at = current ? minuteIn(current, offsetMs) : null
				if (
					!this.tell('fulltime', timed, {
						at,
						phase: phase === null || phase === 'first' ? 'second' : phase,
						...(phase === 'second' ? doubt(40) : {}),
					})
				)
					return
				if (phase === null) this.begin('second', -Infinity, [], false, 1)
				this.begin('finished', offsetMs, [], true, 3, at ? { ...at, phase: 'finished' } : undefined)
				return
			}
		}
	}

	/** The match was not over after all. */
	private reopen() {
		this.segments.pop()
		this.course = this.course.filter((event) => event.kind !== 'fulltime')
	}

	// ── The minutes said ──────────────────────────────────────────────────────

	/** Each way of understanding "vinte minutos": the twentieth, or the twentieth of the second half. */
	private readings(cue: MinuteCue): { phase: MatchPhase; elapsed: number }[] {
		const { minute, half, added } = cue
		const extra = added ? added * MINUTE : 0
		const reading = (phase: MatchPhase, of: number) => ({ phase, elapsed: (of - BASE[phase]! - 0.5) * MINUTE + extra + (extra ? 0.5 * MINUTE - 1 : 0) })
		if (half === 'extra' || minute > 97 || (minute > 90 && this.extraAnnounced !== null)) {
			const of = minute <= 30 ? 90 + minute : minute
			return of > 120 ? [] : [reading(of > 105 ? 'extraSecond' : 'extraFirst', of)]
		}
		if (minute > 45) return [reading('second', minute)]
		if (half === 'first') return [reading('first', minute)]
		if (half === 'second') return [reading('second', minute + 45)]
		const { phase } = this
		if (phase === 'extraFirst' || phase === 'extraSecond') return minute <= 15 ? [reading(phase, BASE[phase]! + minute)] : []
		return phase === 'second' ? [reading('second', minute + 45)] : [reading('first', minute)]
	}

	minuteCue(timed: TimedCue, cue: MinuteCue) {
		if (cue.weight === 0) return
		const { offsetMs } = timed
		const { current } = this
		for (const { phase, elapsed } of this.readings(cue)) {
			const start = offsetMs - elapsed
			const vote: Vote = { phase, offsetMs, elapsed, weight: cue.weight, ahead: true }
			if (!current) {
				// "Noventa minutos de futebol pela frente" says nothing of the clock.
				if (cue.minute === 90 || cue.minute === 45) return
				this.begin(phase, this.boundary(start, 0), [{ offsetMs, elapsed }], false, cue.weight)
				return
			}
			if (current.phase === phase && !current.still) {
				if (this.fineTune(current, vote, cue.weight)) return
				continue
			}
			if (this.otherPhase(current, vote, cue)) return
		}
	}

	/** A minute of the half being played. False when it does not fit, and is not believed yet. */
	private fineTune(current: Segment, vote: Vote, weight: number): boolean {
		const { offsetMs, elapsed } = vote
		const now = elapsedIn(current, offsetMs)
		if (now === null) {
			current.anchors = [{ offsetMs, elapsed }]
			current.trust = weight
			return true
		}
		const difference = minuteOf(elapsed) - minuteOf(now)
		const whole = LENGTH[current.phase]!
		// "Minuto 90" goes on being said while the added time is played.
		if (minuteOf(elapsed) === whole && difference < 0 && -difference <= STILL_WHOLE && (current.trust >= 2 || current.heard)) {
			this.dissent = null
			return true
		}
		if (Math.abs(difference) <= (weight === 2 ? 3 : 1)) {
			this.dissent = null
			if (weight === 2 && difference !== 0) {
				// As little as it takes for the clock to say the minute that was said.
				const low = (minuteOf(elapsed) - 1) * MINUTE
				current.anchors.push({ offsetMs, elapsed: difference > 0 ? low : low + MINUTE - 1 })
			}
			if (weight === 2 && current.trust < 2) current.trust = 2
			return true
		}
		if (current.trust === 4) return true
		const anchor = { offsetMs, elapsed }
		if (weight === 2 && current.trust < 2 && !current.heard) {
			// The only minute heard so far may have been about something else.
			current.anchors = [anchor]
			current.from = this.boundary(offsetMs - elapsed, 1)
			current.trust = 2
			this.dissent = null
			return true
		}
		vote.ahead = difference > 0
		if (this.believed(vote)) {
			const first = this.dissent!
			const alone = !current.heard && current.anchors.length === 1
			current.anchors = alone ? [first, anchor] : [...current.anchors.filter((other) => other.offsetMs < first.offsetMs), first, anchor]
			if (alone) current.from = this.boundary(first.offsetMs - first.elapsed, 1)
			this.dissent = null
			return true
		}
		if (this.skips && vote.ahead) {
			current.anchors.push(anchor)
			return true
		}
		if (!this.dissent || weight >= this.dissent.weight) this.dissent = vote
		return false
	}

	/** Whether a minute that does not fit agrees with the one before it that did not either. */
	private believed(vote: Vote): boolean {
		const { dissent } = this
		if (!dissent || dissent.phase !== vote.phase || dissent.weight + vote.weight < 3 || dissent.offsetMs === vote.offsetMs) return false
		const drift = vote.elapsed - dissent.elapsed - (vote.offsetMs - dissent.offsetMs)
		if (Math.abs(drift) <= 1.5 * MINUTE) return true
		// Both ahead of the clock, and in order: the recording left something out.
		if (dissent.ahead && vote.ahead && vote.elapsed > dissent.elapsed && dissent.weight + vote.weight === 4) {
			this.skips = true
			return true
		}
		return false
	}

	/** A minute of a half that has not started, as far as is known. */
	private otherPhase(current: Segment, vote: Vote, cue: MinuteCue): boolean {
		const { offsetMs, elapsed, phase } = vote
		const start = offsetMs - elapsed
		const anchor = { offsetMs, elapsed }
		if (ORDER.indexOf(phase) < ORDER.indexOf(current.phase)) {
			// Said "estamos nos 44" after an interval that was not one.
			const last = this.segments[this.segments.length - 2]
			const was = last && last.phase === phase ? elapsedIn(last, offsetMs) : null
			if (
				cue.weight === 2 &&
				was !== null &&
				!last.still &&
				Math.abs(was - elapsed) < 2 * MINUTE &&
				offsetMs - current.from < 6 * MINUTE &&
				current.trust < 4 &&
				!(current.phase === 'halftime' && offsetMs - current.from > 3 * MINUTE)
			) {
				const wrong = current.phase === 'halftime' ? 'halftime' : 'fulltime'
				if (current.phase !== 'halftime' && current.phase !== 'finished') return false
				this.segments.pop()
				this.course = this.course.filter((event) => event.kind !== wrong || event.offsetMs < current.from)
				return true
			}
			return false
		}
		if (current.phase === 'halftime' && phase === 'second') {
			// The second half is on: nobody said when it started.
			if (cue.weight < 2 && !(cue.minute > 47)) return false
			const from = start > current.from + 4 * MINUTE || elapsed > 6 * MINUTE || this.skips ? Math.max(start, current.from + 1) : null
			if (from === null) return false
			this.begin('second', from, [anchor], false, cue.weight)
			return true
		}
		if (current.phase === 'first' && phase === 'second') {
			const now = elapsedIn(current, offsetMs)
			const own = cue.minute > 45 ? (cue.minute - 45.5) * MINUTE : elapsed
			if (!current.heard && current.trust < 4 && now !== null && Math.abs(own - now) <= 3 * MINUTE) {
				// "Vinte minutos" was the twentieth of the second half all along.
				current.phase = 'second'
				return true
			}
			const over = now === null || now > 46 * MINUTE
			const only = !current.heard && current.trust < 2 && cue.weight === 2
			if (only) this.segments.pop()
			else if (
				!(over && current.trust < 4) &&
				!(cue.weight >= 1 && this.believed(vote)) &&
				!(this.skips && cue.weight === 2 && (now ?? 0) > 40 * MINUTE)
			) {
				if (!this.dissent || cue.weight >= this.dissent.weight) this.dissent = vote
				return false
			}
			this.begin(
				'second',
				only ? this.boundary(start, 0) : Math.max(start, (current.anchors[current.anchors.length - 1]?.offsetMs ?? current.from) + 1),
				[anchor],
				false,
				cue.weight,
			)
			return true
		}
		if (phase === 'extraFirst' && current.phase === 'second' && cue.weight === 2 && (this.extraAnnounced !== null || cue.half === 'extra')) {
			this.startExtra(Math.max(start, current.from + 1), 2)
			this.current!.anchors = [anchor]
			return true
		}
		if (phase === 'extraSecond' && current.phase === 'extraFirst' && cue.weight === 2) {
			this.begin('extraSecond', Math.max(start, current.from + 1), [anchor], false, 2)
			return true
		}
		return false
	}

	addedCue(timed: TimedCue, cue: AddedCue) {
		const { offsetMs } = timed
		const { phase } = this
		if (phase !== null && !running(phase)) return
		const elapsed = this.elapsed(offsetMs)
		const length = phase ? LENGTH[phase]! : 45
		if (elapsed !== null) {
			const left = length - elapsed / MINUTE
			if (cue.weight === 2 ? left > 6 || left < -4 : left > 3.5 || left < -2) return
		} else if (cue.weight < 2) return
		const from = this.current?.from ?? -Infinity
		if (this.course.some((event) => event.kind === 'addedTime' && event.offsetMs >= from && offsetMs - event.offsetMs < 20 * MINUTE)) return
		this.tell('addedTime', timed, { count: cue.count })
	}
}

function stillAt(phase: MatchPhase, before: MatchPhase | null): MatchMinute | undefined {
	if (phase === 'halftime') return { minute: 45, added: null, phase }
	if (phase === 'before') return undefined
	return { minute: before === 'extraFirst' || before === 'extraSecond' ? 120 : 90, added: null, phase }
}

/** `cues` in the order heard; `end` is where the recording is now. */
export function readClock(cues: TimedCue[], anchors: ClockAnchor[], removed: ReadonlySet<string>, end: number): Clock {
	const reader = new ClockReader(removed)
	const users = [...anchors].sort((a, b) => a.offsetMs - b.offsetMs)
	let next = 0
	const catchUp = (offsetMs: number) => {
		for (; next < users.length && users[next].offsetMs <= offsetMs; next += 1) {
			reader.advance(users[next].offsetMs)
			reader.user(users[next])
		}
		reader.advance(offsetMs)
	}
	for (const timed of cues) {
		catchUp(timed.offsetMs)
		if (timed.cue.type === 'course') reader.courseCue(timed, timed.cue)
		else if (timed.cue.type === 'minute') reader.minuteCue(timed, timed.cue)
		else reader.addedCue(timed, timed.cue)
	}
	for (const user of users.slice(next)) {
		reader.advance(user.offsetMs)
		reader.user(user)
	}
	reader.advance(Math.max(end, users[users.length - 1]?.offsetMs ?? 0))
	const { segments, course } = reader
	const segmentAt = (offsetMs: number) => {
		let found: Segment | undefined
		for (const segment of segments) {
			if (segment.from > offsetMs) break
			found = segment
		}
		return found
	}
	const minuteAt = (offsetMs: number) => {
		const segment = segmentAt(offsetMs)
		return segment ? minuteIn(segment, offsetMs) : null
	}
	for (const event of course) {
		// The clock may have been set right since.
		if (event.kind !== 'halftime' && event.kind !== 'shootout' && event.kind !== 'fulltime') event.at = minuteAt(event.offsetMs)
	}
	return {
		course,
		minuteAt,
		phaseAt: (offsetMs) => (segments.length === 0 ? null : (segmentAt(offsetMs)?.phase ?? 'before')),
		offsetOf: (minute, added, phase) => {
			for (const segment of segments) {
				if (segment.phase !== phase || !running(phase) || segment.still) continue
				const elapsed = (minute - BASE[phase]! + (added ?? 0) - 0.5) * MINUTE
				const anchor = segment.anchors.reduce<Anchor | null>((nearest, other) => (!nearest || other.elapsed <= elapsed ? other : nearest), null)
				if (anchor) return anchor.offsetMs + elapsed - anchor.elapsed
			}
			return null
		},
	}
}
