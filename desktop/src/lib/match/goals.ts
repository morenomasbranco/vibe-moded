/**
 * Added: the stories that change the score. A goal is told over many lines (the shout, the scorer,
 * the replay, the new score), and may still be taken back: all of it is one event. The score said
 * out loud confirms a goal, tells whose it was, and gives away the ones that were not understood.
 */
import type { Cue, ParsedSentence, SpokenScore } from './cues'
import {
	type Draft,
	type GoalStory,
	type Ledger,
	longGone,
	type Moment,
	type Named,
	other,
	parried,
	type PenaltyStory,
	sameName,
	saidOrShown,
	type SideSource,
} from './ledger'
import { Shootout } from './shootout'
import type { Manner, Score, Side } from './types'

const SECOND = 1000
/** How long a goal goes on being told, unless play starts again. */
const GOAL_STORY = 100 * SECOND
const REVIEW_STORY = 7 * 60 * SECOND
const PENALTY_STORY = 8 * 60 * SECOND

const LOOSE_MANNERS = new Set<Manner | undefined>([undefined, 'counter', 'corner', 'solo'])

export class Goals {
	story: GoalStory | null = null
	penalty: PenaltyStory | null = null
	private review: { draft: Draft; since: number; decided: number | null; about: Cue['about'] } | null = null
	private annulled: { draft: Draft; at: number } | null = null
	/** "Golo" heard where it could mean anything; the score may still tell that it was one. */
	private hint: { at: number; moment: Moment; side: Side | null } | null = null
	private rise: { side: Side; total: number; line: number } | null = null
	private shootout: Shootout
	private scoreHeard = false

	constructor(
		private ledger: Ledger,
		/** Whether the recording began before the match did. */
		private wholeMatch: boolean,
		private began: number,
		/** The shot or chance just told, which a goal takes the place of. */
		private attempt: { take: (at: number, side: Side | null) => Draft | null },
	) {
		this.shootout = new Shootout(ledger)
	}

	/** While a goal is being told, shots and crosses are its replay. */
	telling(at: number): boolean {
		return (
			this.story !== null &&
			!this.story.restarted &&
			!this.story.draft.dropped &&
			at - this.story.since <= 75 * SECOND &&
			at - this.story.draft.toldAt <= 40 * SECOND
		)
	}

	private open(at: number): GoalStory | null {
		const { story, review } = this
		if (!story) return null
		const reviewed = review && review.decided === null && review.since >= story.since - 5 * SECOND && at - review.since <= REVIEW_STORY
		const age = at - story.since
		return reviewed || age <= GOAL_STORY || (age <= 200 * SECOND && at - story.draft.toldAt <= 30 * SECOND) ? story : null
	}

	// ── Goals ─────────────────────────────────────────────────────────────────

	goal(cue: Cue, moment: Moment) {
		const { ledger } = this
		const { sentence, line, phase } = moment
		const at = line.offsetMs
		const { roles } = sentence
		let [side, from] = this.ledger.sideOf(cue, sentence)
		const scorer = ledger.person(sentence, roles.scorer ?? roles.named, side)
		if (!side && scorer?.side) [side, from] = [cue.ownGoal ? other(scorer.side) : scorer.side, 'player']
		if (phase === 'shootout') {
			if (cue.weight >= 1) this.shootout.kicked('goal', cue, moment, side, from)
			return
		}
		if (phase === 'halftime' || phase === 'finished') return
		if (longGone(moment)) return
		const story = this.open(at)
		const penalty = this.pending(at)
		if (cue.relation === 'levels' && !side) {
			// "Está empatado o jogo": whoever was behind by one.
			const { home, away } = ledger.score(at, true, story?.draft)
			if (Math.abs(home - away) === 1) [side, from] = [home < away ? 'home' : 'away', 'score']
			else if (cue.weight === 1) return
		}
		if (cue.manner === 'penalty' && cue.weight === 1 && !penalty && !story) return
		if (story && !this.isNew(cue, moment, story, side, from)) {
			this.retell(story, cue, moment, side, from)
			return
		}
		if (cue.weight === 0 || this.alreadyTold(cue, moment, side, scorer)) {
			if (cue.weight === 0 && !sentence.recap) this.hint = { at, moment, side }
			return
		}
		if (cue.weight === 1 && !side && !penalty && !sentence.exclaimed) {
			this.hint = { at, moment, side }
			return
		}
		this.write(moment, cue, side, from)
	}

	/** Another goal, or the same one told again? */
	private isNew(cue: Cue, moment: Moment, story: GoalStory, side: Side | null, from: SideSource): boolean {
		const at = moment.line.offsetMs
		const { draft } = story
		const age = at - story.since
		if (cue.weight < 2) return false
		const now = this.ledger.score(at, true)
		const risen = moment.scores.some(({ spoken, sentence }) =>
			this.ledger
				.readings(spoken, sentence)
				.some((score) => score.home + score.away === now.home + now.away + 1 && score.home >= now.home && score.away >= now.away),
		)
		const same = moment.scores.some(({ spoken, sentence }) =>
			this.ledger.readings(spoken, sentence).some((score) => score.home === now.home && score.away === now.away),
		)
		if (same) return false
		if (risen && age > 20 * SECOND && draft.event.side !== null) return true
		const told = draft.sideFrom === 'said' || draft.sideFrom === 'player' || draft.sideFrom === 'score'
		if (side && from !== 'context' && told && draft.event.side && side !== draft.event.side) return age > 45 * SECOND
		return story.restarted && cue.weight >= 2 && age > 60 * SECOND
	}

	/** A goal of some time ago, said again for whoever has just tuned in. */
	private alreadyTold(cue: Cue, moment: Moment, side: Side | null, scorer: Named | null): boolean {
		if (cue.weight === 3) return false
		const at = moment.line.offsetMs
		const now = this.ledger.score(at, true)
		if (
			now.home + now.away > 0 &&
			moment.scores.some(({ spoken, sentence }) =>
				this.ledger.readings(spoken, sentence).some((score) => score.home === now.home && score.away === now.away),
			)
		)
			return true
		const last = [...this.ledger.drafts].reverse().find((draft) => draft.event.kind === 'goal' && !draft.dropped)
		if (!last) return false
		const same = !side || !last.event.side || side === last.event.side
		if (
			scorer &&
			!moment.sentence.exclaimed &&
			this.ledger.drafts.some((draft) => draft.event.kind === 'goal' && !draft.dropped && sameName(draft.playerKey, scorer.key))
		)
			return true
		const since = last.event.minute !== null && moment.at ? moment.at.minute - last.event.minute : (at - last.event.offsetMs) / (60 * SECOND)
		return same && since <= 4 && !moment.sentence.exclaimed && !scorer
	}

	private write(moment: Moment, cue: Cue | null, side: Side | null, from: SideSource): Draft {
		const { ledger } = this
		const at = moment.line.offsetMs
		const penalty = this.pending(at)
		if (penalty && !side && penalty.draft.event.side) [side, from] = [penalty.draft.event.side, penalty.draft.sideFrom === 'context' ? 'context' : 'player']
		if (penalty && side && penalty.draft.sideFrom === 'context') ledger.setSide(penalty.draft, side, from)
		const attempt = this.attempt.take(at, side)
		if (!side && attempt?.event.side) [side, from] = [attempt.event.side, attempt.sideFrom === 'context' || at - attempt.toldAt > 12 * SECOND ? 'context' : 'player']
		if (!side) {
			const attacking = ledger.attacking(at, 12 * SECOND)
			if (attacking) [side, from] = [attacking, 'context']
		}
		if (cue?.ownGoal && from === 'context') [side, from] = [null, null]
		const draft = ledger.create('goal', moment, side, from)
		ledger.guess(draft, at)
		if (cue?.ownGoal) draft.event.ownGoal = true
		this.story = { draft, since: at, restarted: false }
		this.hint = null
		this.rise = null
		if (penalty) {
			penalty.resolved = at
			draft.event.manner = 'penalty'
			ledger.setPlayer(draft, penalty.taker, 2)
		}
		if (attempt && !cue?.ownGoal) {
			draft.event.manner ??= attempt.event.manner
			if (attempt.event.player && attempt.event.outcome !== 'saved')
				ledger.setPlayer(draft, { name: attempt.event.player, side: attempt.event.side, key: attempt.playerKey ?? '' }, 1)
		}
		if (cue) this.retell(this.story, cue, moment, side, from)
		const { called } = ledger
		const recent = called && !ledger.stranger(called.named) && at - called.at <= (called.named.key.includes(':') ? 15 : 5) * SECOND
		if (recent && draft.playerRank === 0 && !draft.event.ownGoal) {
			if (draft.sideFrom === null || draft.sideFrom === 'context') ledger.setSide(draft, called.named.side, 'player')
			ledger.setPlayer(draft, called.named, 1)
		}
		return draft
	}

	private retell(story: GoalStory, cue: Cue, moment: Moment, side: Side | null, from: SideSource) {
		const { ledger } = this
		const { draft } = story
		if (cue.weight > 0) draft.toldAt = moment.line.offsetMs
		draft.points += cue.weight + (cue.weight === 2 && moment.sentence.exclaimed ? 0.5 : 0)
		if (cue.ownGoal && cue.weight > 0 && !draft.event.ownGoal) {
			draft.event.ownGoal = true
			// The shout may have been given to whoever touched it last.
			if (draft.playerRank < 3) [draft.event.player, draft.playerKey, draft.playerRank] = [null, null, 0]
			if (draft.sideFrom === 'context') [draft.event.side, draft.sideFrom] = [null, null]
		}
		const changed = side && from !== 'context' && draft.sideFrom === 'context' && draft.event.side !== side
		ledger.setSide(draft, side, from)
		if (changed && draft.playerRank < 2) [draft.event.player, draft.playerKey, draft.playerRank] = [null, null, 0]
		if (cue.weight === 2 && cue.manner && !draft.event.ownGoal && draft.event.manner !== 'penalty') draft.event.manner = cue.manner
		if (cue.relation && !draft.event.side) {
			const before = ledger.score(moment.line.offsetMs, true, draft)
			const ahead: Side | null = before.home > before.away ? 'home' : before.away > before.home ? 'away' : null
			if (ahead && (cue.relation === 'extends' || cue.relation === 'levels' || cue.relation === 'reduces'))
				ledger.setSide(draft, cue.relation === 'extends' ? ahead : other(ahead), 'score')
		}
		this.date(draft, moment)
		this.details(moment, cue)
	}

	/** "Está feito o 1-0, aos 23 minutos": the minute they give it. */
	private date(draft: Draft, { sentence }: Moment) {
		const { event } = draft
		if (event.minute === null || sentence.minute?.weight !== 1) return
		const at = saidOrShown({ sentence }, { minute: event.minute, added: event.added, phase: event.phase })
		if (at) [event.minute, event.added] = [at.minute, at.added]
	}

	/** Scorer, assist and manner from whatever is said while the goal is being told. */
	details(moment: Moment, cue: Cue | null = null) {
		const { ledger } = this
		const { sentence, line } = moment
		const story = this.open(line.offsetMs)
		if (!story || story.draft.dropped || story.restarted) return
		const { draft } = story
		if (draft.event.kind !== 'goal' || longGone(moment)) return
		const { roles } = sentence
		const { side } = draft.event
		const scoring = ledger.onlyTeam(sentence)
		// "O Sporting não marca há três jogos": the other team's business.
		if (!cue && scoring && side && scoring !== side && draft.sideFrom !== 'context') return
		const whose = draft.event.ownGoal ? (side ? other(side) : null) : side
		const plain = cue !== null && cue.weight > 0
		const assist = roles.assist ?? undefined
		if (roles.scorer !== undefined) ledger.setPlayer(draft, ledger.person(sentence, roles.scorer, whose), roles.declared ? 4 : plain ? 3 : 2)
		const named = ledger.person(sentence, roles.named, whose)
		if (named && !ledger.stranger(named)) ledger.setPlayer(draft, named, 2)
		if (roles.shooter !== undefined && roles.shooter !== assist && !draft.event.ownGoal && !parried(sentence, cue))
			ledger.setPlayer(draft, ledger.person(sentence, roles.shooter, whose), 1)
		if (cue && draft.playerRank === 0 && !draft.event.ownGoal && !parried(sentence, cue)) {
			const last = [...sentence.touches].reverse().find((touch) => touch.at < cue.at && sentence.mentions[touch.mention].mark === 'P')
			if (last && last.mention !== roles.crosser && last.mention !== assist && cue.at - last.at < 60)
				ledger.setPlayer(draft, ledger.person(sentence, last.mention, whose), 1)
			// "Portugal volta a marcar, Conceição numa jogada individual": the only one in it.
			const players = sentence.mentions.flatMap(({ mark }, index) => (mark === 'P' ? [index] : []))
			if (
				!last &&
				plain &&
				players.length === 1 &&
				players[0] !== assist &&
				players[0] !== roles.keeper &&
				sentence.touches.some((touch) => touch.mention === players[0])
			)
				ledger.setPlayer(draft, ledger.person(sentence, players[0], whose), 1)
		}
		// Told in full: somebody saw it.
		if (draft.playerRank >= 3 && draft.playerKey?.includes(':')) draft.points = Math.max(draft.points, 2.5) + 0.25
		if (assist !== undefined) draft.points += 0.5
		if (!draft.event.ownGoal) {
			ledger.setOther(draft, ledger.person(sentence, assist, side), 2, draft.event.side)
			if (cue && roles.crosser !== undefined) ledger.setOther(draft, ledger.person(sentence, roles.crosser, side), 1, draft.event.side)
			if (roles.manner && LOOSE_MANNERS.has(draft.event.manner) && !sentence.recap) draft.event.manner = roles.manner
		}
	}

	restart(at: number) {
		if (this.story && at - this.story.since >= 20 * SECOND) this.story.restarted = true
	}

	/** Play went on: whatever comes next is another goal. Sooner when the other team has the ball. */
	played(at: number, side: Side | null = null) {
		if (!this.story) return
		const { since, draft } = this.story
		const others = side !== null && draft.event.side !== null && side !== draft.event.side
		if (at - since >= (others ? 15 : 50) * SECOND) this.story.restarted = true
	}

	// ── Taken back ────────────────────────────────────────────────────────────

	noGoal(cue: Cue, moment: Moment) {
		const { story } = this
		if (!story || cue.weight === 0) return
		const age = moment.line.offsetMs - story.since
		if (story.draft.event.kind !== 'goal') return
		if (age <= 25 * SECOND && !this.review) story.draft.dropped = true
		else if (this.open(moment.line.offsetMs) && (this.review || age <= 60 * SECOND)) this.annul(story.draft, moment, true)
	}

	private annul(draft: Draft, moment: Moment, doubt: boolean) {
		draft.event.kind = 'disallowedGoal'
		draft.event.uncertain = doubt || undefined
		draft.toldAt = moment.line.offsetMs
		this.annulled = { draft, at: moment.line.offsetMs }
		if (this.review && this.review.decided === null) {
			this.review.decided = moment.line.offsetMs
			this.review.draft.event.decision = 'overturned'
			this.ledger.setSide(this.review.draft, draft.event.side, 'player')
		}
	}

	disallowed(cue: Cue, moment: Moment) {
		const at = moment.line.offsetMs
		if (cue.weight === 0) return
		if (this.annulled && at - this.annulled.at <= 180 * SECOND) {
			this.annulled.draft.event.uncertain = undefined
			this.details(moment)
			return
		}
		const story = this.open(at) ?? (this.story && at - this.story.since <= REVIEW_STORY && !this.story.restarted ? this.story : null)
		const [side, from] = this.ledger.sideOf(cue, moment.sentence)
		if (
			story &&
			story.draft.event.kind === 'goal' &&
			!(side && story.draft.event.side && side !== story.draft.event.side && story.draft.sideFrom !== 'context')
		) {
			this.annul(story.draft, moment, false)
			this.varWord(cue, moment, 'overturned', story.draft.event.side)
			return
		}
		if (cue.weight < 2 || moment.phase === 'halftime' || moment.phase === 'finished' || longGone(moment)) return
		const attempt = this.attempt.take(at, side)
		const draft = this.ledger.create('disallowedGoal', moment, side ?? attempt?.event.side ?? null, side ? from : 'context')
		if (attempt?.event.player) this.ledger.setPlayer(draft, { name: attempt.event.player, side: attempt.event.side, key: attempt.playerKey ?? '' }, 1)
		this.ledger.setPlayer(
			draft,
			this.ledger.person(moment.sentence, moment.sentence.roles.scorer ?? this.onlyOne(moment.sentence, draft.event.side), draft.event.side),
			2,
		)
		this.annulled = { draft, at }
		this.varWord(cue, moment, 'overturned', draft.event.side)
	}

	/** "Golo anulado ao Sporting, estava adiantado Trincão": the one of theirs who is named. */
	private onlyOne(sentence: ParsedSentence, side: Side | null): number | undefined {
		const theirs = sentence.mentions.flatMap((_, mark) => (side && this.ledger.person(sentence, mark)?.side === side ? [mark] : []))
		return theirs.length === 1 ? theirs[0] : undefined
	}

	/** The recording was paused: what was being told is over by now. */
	skip() {
		this.story = null
		this.hint = null
		this.rise = null
		this.shootout.kick = null
	}

	/** The half ended: nothing told so far goes on. */
	cut() {
		this.skip()
		if (this.penalty) this.penalty.resolved ??= -Infinity
		if (this.review) this.review.decided ??= -Infinity
	}

	/** The flag goes up right after the shout. */
	offside(moment: Moment, side: Side | null, player: Named | null = null): boolean {
		const { story, annulled } = this
		const at = moment.line.offsetMs
		// "Golo anulado ao Famalicão! Estava em fora de jogo Sorriso": why, and who.
		if (annulled && at - annulled.at <= 60 * SECOND && !(side && annulled.draft.event.side && side !== annulled.draft.event.side)) {
			this.ledger.setPlayer(annulled.draft, player, 1)
			return true
		}
		if (side && story?.draft.event.side && side !== story.draft.event.side) {
			this.played(at)
			return false
		}
		// With the new score said, a flag this late is for another move.
		if (story?.settled && at - story.since > 15 * SECOND) return false
		if (!story || story.restarted || story.draft.event.kind !== 'goal' || at - story.since > 45 * SECOND)
			return story?.draft.event.kind === 'disallowedGoal' && at - story.since <= 180 * SECOND
		this.annul(story.draft, moment, true)
		return true
	}

	// ── The VAR ───────────────────────────────────────────────────────────────

	reviewing(cue: Cue, moment: Moment) {
		const at = moment.line.offsetMs
		const { review } = this
		if (cue.weight === 0) return
		if (review && at - review.since <= REVIEW_STORY && (review.decided === null || at - review.decided <= 60 * SECOND)) {
			review.draft.toldAt = at
			review.draft.event.about = review.about ??= cue.about
			return
		}
		if (this.annulled && at - this.annulled.at <= 60 * SECOND) return
		const goal = this.open(at)
		const side =
			goal && !goal.restarted && at - goal.since <= 180 * SECOND
				? goal.draft.event.side
				: cue.about === 'penalty' || !cue.about
					? (this.pending(at)?.draft.event.side ?? null)
					: null
		const draft = this.ledger.create('var', moment, side, 'player')
		Object.assign(draft.event, { decision: 'review', about: cue.about })
		this.review = { draft, since: at, decided: null, about: cue.about }
	}

	confirmed(cue: Cue, moment: Moment) {
		const at = moment.line.offsetMs
		if (cue.weight === 0) return
		const { story, review, annulled } = this
		if (review && review.decided === null && at - review.since <= REVIEW_STORY) {
			review.decided = at
			review.draft.event.decision = 'confirmed'
		} else if (cue.weight === 2 && !review) this.varWord(cue, moment, 'confirmed', story?.draft.event.side ?? null)
		if (cue.about === 'penalty' || cue.about === 'card') return
		if (annulled && at - annulled.at <= REVIEW_STORY && annulled.draft.event.kind === 'disallowedGoal' && cue.about === 'goal') {
			annulled.draft.event.kind = 'goal'
			annulled.draft.event.uncertain = undefined
			annulled.draft.points += 3
			this.annulled = null
		} else if (story && at - story.since <= REVIEW_STORY) {
			story.draft.points += 3
			story.draft.toldAt = at
		}
	}

	/** "O VAR anula o golo": the review was not told before its decision. */
	private varWord(cue: Cue, moment: Moment, decision: 'confirmed' | 'overturned', side: Side | null) {
		if (!/\b(?:var|video ?arbitro)\b/.test(moment.sentence.text) || (this.review && moment.line.offsetMs - this.review.since <= REVIEW_STORY)) return
		const draft = this.ledger.create('var', moment, side, 'player')
		Object.assign(draft.event, { decision, about: cue.about })
		this.review = { draft, since: moment.line.offsetMs, decided: moment.line.offsetMs, about: cue.about }
	}

	/** A review that ended in a penalty or a card changed what the referee had seen. */
	private reviewed(at: number, about: Cue['about']) {
		const { review } = this
		if (!review || review.decided !== null || at - review.since > REVIEW_STORY || (review.about && review.about !== about)) return
		review.decided = at
		review.draft.event.decision = 'overturned'
	}

	// ── Penalties ─────────────────────────────────────────────────────────────

	private pending(at: number): PenaltyStory | null {
		const { penalty } = this
		return penalty && penalty.resolved === null && at - penalty.since <= PENALTY_STORY ? penalty : null
	}

	penaltyGiven(cue: Cue, moment: Moment) {
		const { ledger, penalty } = this
		const { sentence, line, phase } = moment
		const at = line.offsetMs
		let [side, from] = this.ledger.sideOf({ ...cue, player: cue.other }, sentence)
		const open = this.pending(at)
		if (open) {
			ledger.setSide(open.draft, side, from)
			if (cue.weight > 0) open.draft.toldAt = at
			this.parties(open, cue, sentence)
			return
		}
		if (cue.weight < 2 || phase === 'halftime' || phase === 'finished' || phase === 'shootout' || longGone(moment)) return
		if (penalty?.resolved && at - penalty.resolved <= 100 * SECOND && !cue.another) return
		const story = this.open(at)
		if (story && !story.restarted && at - story.since <= 50 * SECOND) return
		if (!side) {
			const attacking = ledger.attacking(at, 10 * SECOND)
			if (attacking) [side, from] = [attacking, 'context']
		}
		const draft = ledger.create('penaltyAwarded', moment, side, from)
		this.penalty = { draft, since: at, taker: null, resolved: null, missed: null, winner: null, culprit: null }
		this.parties(this.penalty, cue, sentence)
		this.reviewed(at, 'penalty')
	}

	/** The one brought down plays for the team that has the penalty; the other one does not. */
	private parties(penalty: PenaltyStory, cue: Cue, sentence: ParsedSentence) {
		const { ledger } = this
		penalty.winner ??= ledger.person(sentence, cue.other)
		penalty.culprit ??= ledger.person(sentence, cue.rival)
		const { side } = penalty.draft.event
		if (!side || penalty.draft.sideFrom === 'context') return
		ledger.learn(penalty.winner?.key ?? null, side)
		ledger.learn(penalty.culprit?.key ?? null, other(side))
	}

	noPenalty(cue: Cue, moment: Moment) {
		const at = moment.line.offsetMs
		const open = this.pending(at)
		if (cue.weight === 0) return
		if (!open) {
			// The referee had let play go on, and he was right.
			const { review } = this
			if (!review || review.decided !== null || at - review.since > REVIEW_STORY || review.about === 'goal') return
			review.decided = at
			Object.assign(review.draft.event, { decision: 'confirmed', about: 'penalty' })
			return
		}
		open.draft.event.decision = 'overturned'
		open.resolved = at
		this.reviewed(at, 'penalty')
	}

	taker(cue: Cue, moment: Moment) {
		const open = this.pending(moment.line.offsetMs)
		if (!open) return
		const taker = this.ledger.person(moment.sentence, cue.player, open.draft.event.side)
		if (!taker || (taker.side && open.draft.event.side && taker.side !== open.draft.event.side && open.draft.sideFrom !== 'context')) return
		open.taker = taker
		this.ledger.setPlayer(open.draft, taker, 2)
	}

	missed(cue: Cue, moment: Moment) {
		const { ledger, penalty } = this
		const { sentence, line, phase } = moment
		const at = line.offsetMs
		const [side, from] = this.ledger.sideOf(cue, sentence)
		const outcome = moment.sentence.cues.find((one) => one.outcome)?.outcome
		const keeper = ledger.person(sentence, sentence.roles.keeper)
		if (phase === 'shootout') {
			const draft = this.shootout.kicked('penaltyMissed', cue, moment, side ?? (keeper?.side ? other(keeper.side) : null), side ? from : 'player')
			if (draft) this.finishMiss(draft, outcome, keeper)
			return
		}
		const open = this.pending(at)
		if (!open) {
			if (penalty?.missed && at - (penalty.resolved ?? 0) <= 60 * SECOND) {
				this.finishMiss(penalty.missed, outcome, keeper)
				if (cue.kind === 'penaltyMissed') ledger.setPlayer(penalty.missed, ledger.person(sentence, cue.player, penalty.missed.event.side), 2)
				return
			}
			if (cue.kind !== 'penaltyMissed' || cue.weight < 2 || phase === 'halftime' || phase === 'finished' || longGone(moment) || penalty?.resolved) return
		} else if (cue.kind === 'miss' && !(open.taker || at - open.since >= 15 * SECOND)) return
		const draft = ledger.create(
			'penaltyMissed',
			moment,
			open?.draft.event.side ?? side ?? (keeper?.side ? other(keeper.side) : null),
			open ? open.draft.sideFrom : (from ?? 'player'),
		)
		draft.event.manner = 'penalty'
		const player = ledger.person(sentence, cue.player, draft.event.side)
		if (open?.taker) ledger.setPlayer(draft, open.taker, 2)
		else if (player && !sameName(player.key, keeper?.key ?? null)) ledger.setPlayer(draft, player, 2)
		this.finishMiss(draft, outcome, keeper)
		if (open) {
			open.resolved = at
			open.missed = draft
		} else this.penalty = { draft, since: at, taker: null, resolved: at, missed: draft, winner: null, culprit: null }
	}

	/** The shot of a penalty that was given: how it ended is the penalty's. */
	penaltyShot(cue: Cue, moment: Moment): boolean {
		const at = moment.line.offsetMs
		const open = this.pending(at)
		if (!open || !(open.taker || at - open.since >= 20 * SECOND) || cue.kind === 'chance') return false
		if (cue.outcome && cue.outcome !== 'blocked' && cue.weight > 0) this.missed({ ...cue, kind: 'miss' }, moment)
		return true
	}

	private finishMiss(draft: Draft, outcome: Cue['outcome'], keeper: Named | null) {
		draft.event.outcome ??= outcome
		if (draft.event.outcome === 'saved' && keeper) this.ledger.setOther(draft, keeper, 2, draft.event.side ? other(draft.event.side) : null)
	}

	/** How a miss went on, told a moment later: "…para fora!", "defesa de Trubin". */
	missDetails(moment: Moment, outcome: Cue['outcome']): boolean {
		const { penalty } = this
		const at = moment.line.offsetMs
		if (!penalty?.missed || at - (penalty.resolved ?? 0) > 40 * SECOND) return false
		this.finishMiss(penalty.missed, outcome, this.ledger.person(moment.sentence, moment.sentence.roles.keeper))
		return true
	}

	// ── The score said out loud ───────────────────────────────────────────────

	spoken(spoken: SpokenScore, moment: Moment) {
		const { ledger, story } = this
		const { sentence, line, phase } = moment
		const at = line.offsetMs
		if (phase === 'before' || phase === 'shootout' || sentence.recap || longGone(moment)) return
		const readings = this.ledger.readings(spoken, sentence)
		if (readings.length === 0) return
		const plain = spoken.team !== undefined || spoken.ordered !== undefined
		const now = ledger.score(at, true)
		const kept = ledger.score(at)
		const total = now.home + now.away
		const first = !this.scoreHeard
		this.scoreHeard = true
		const recent = story && !story.draft.dropped && story.draft.event.kind === 'goal' && at - story.since <= 150 * SECOND ? story : null
		if (recent && readings.some((score) => score.home + score.away === total + (recent.draft.event.side ? 0 : 1))) recent.settled = true
		const is = (score: Score, to: Score) => score.home === to.home && score.away === to.away
		const rises = (from: Score) => (['home', 'away'] as Side[]).filter((side) => readings.some((score) => is(score, { ...from, [side]: from[side] + 1 })))
		// A goal nobody could give to a team, until the score did.
		const orphan = ledger.drafts
			.filter((draft) => draft.event.kind === 'goal' && !draft.event.side && !draft.dropped && !draft.removed && draft.event.phase !== 'shootout')
			.pop()
		if (orphan && orphan !== recent?.draft && rises(now).length === 1) {
			ledger.setSide(orphan, rises(now)[0], 'score')
			orphan.points += 3
			return
		}
		if (recent && !recent.draft.event.side) {
			// The goal nobody knew whose it was.
			const sides = rises(now)
			const hint = sides.length === 2 ? ledger.onlyTeam(sentence) : null
			// "Golo! … do Benfica … está feito o 1-0": the team they had just spoken of, to be confirmed.
			const spoken = sides.length === 2 && !hint && ledger.spokenOf && ledger.spokenOf.at >= recent.since ? ledger.spokenOf.side : null
			const side = sides.length === 1 ? sides[0] : (hint ?? spoken)
			if (side) {
				ledger.setSide(recent.draft, side, spoken ? 'context' : 'score')
				recent.draft.points += 3
				this.date(recent.draft, moment)
			}
			return
		}
		if (recent && ledger.lent(recent.draft) && !readings.some((score) => is(score, now))) {
			const sides = rises(ledger.score(at, true, recent.draft))
			if (sides.length === 1 && sides[0] !== recent.draft.event.side) {
				recent.draft.event.side = null
				ledger.setSide(recent.draft, sides[0], 'score')
				recent.draft.points += 3
				if (recent.draft.playerRank < 2) [recent.draft.event.player, recent.draft.playerKey, recent.draft.playerRank] = [null, null, 0]
				return
			}
		}
		if (readings.some((score) => is(score, now) || is(score, kept))) {
			if (recent && total > 0) {
				this.date(recent.draft, moment)
				recent.draft.points += 3
				if (recent.draft.sideFrom === 'context' && (readings.length === 1 || now.home === now.away)) recent.draft.sideFrom = 'score'
			}
			this.rise = null
			return
		}
		if (first && this.missedBefore(readings, plain, moment, now)) return
		if (total + 1 !== spoken.first + spoken.second) {
			if (at - (story?.since ?? at) > 20 * SECOND && readings.length === 1) this.contradicted(readings[0], at)
			return
		}
		this.risen(rises(now), spoken, plain, moment)
	}

	/** The score they give leaves out a goal that was only half heard: it was none. */
	private contradicted(said: Score, at: number) {
		const { ledger } = this
		const goals = ledger.drafts.filter((draft) => draft.event.kind === 'goal' && !draft.dropped && !draft.removed && draft.event.phase !== 'shootout')
		for (const draft of goals.reverse()) {
			const without = ledger.score(at, true, draft)
			if (without.home !== said.home || without.away !== said.away) continue
			if (draft.points < 3) draft.dropped = true
			else draft.points = 2
			return
		}
	}

	/** The recording starts in the middle of the match, and there were goals already. */
	private missedBefore(readings: Score[], plain: boolean, moment: Moment, now: Score): boolean {
		const at = moment.line.offsetMs
		if (this.wholeMatch || at - this.began > 6 * 60 * SECOND || now.home + now.away > 0 || (!plain && readings.length > 1) || this.hint) return false
		this.ledger.base = { home: readings[0].home, away: readings[0].away }
		return true
	}

	/** One more than the goals understood: one was not. */
	private risen(sides: Side[], spoken: SpokenScore, plain: boolean, moment: Moment) {
		const { ledger, hint } = this
		const at = moment.line.offsetMs
		const heard = hint && at - hint.at <= 60 * SECOND ? hint : null
		const guess =
			sides.length === 2
				? (ledger.onlyTeam(moment.sentence) ?? heard?.side ?? (ledger.spokenOf && at - ledger.spokenOf.at <= 12 * SECOND ? ledger.spokenOf.side : null))
				: null
		const side = sides.length === 1 ? sides[0] : guess
		if (!side) return
		const { rise } = this
		const again = rise !== null && rise.side === side && rise.total === spoken.first + spoken.second && rise.line !== moment.line.index
		const playing = moment.phase !== 'halftime' && moment.phase !== 'finished'
		if (!heard && !plain && !again && spoken.form !== 'made') {
			this.rise = { side, total: spoken.first + spoken.second, line: moment.line.index }
			return
		}
		const from: SideSource = sides.length === 1 || plain ? 'score' : 'context'
		const story = this.story
		this.write(heard?.moment ?? moment, null, side, from)
		const { draft } = this.story!
		if (!playing) {
			// Known only at the break: when it was, nobody said.
			this.story = story
			Object.assign(draft.event, { minute: null, added: null, phase: moment.phase === 'halftime' ? 'first' : 'second' })
		}
		draft.points = heard && from === 'score' ? 3 : 2
		this.rise = null
		if (playing) this.details(moment)
	}
}
