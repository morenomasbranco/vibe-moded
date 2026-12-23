/** Added: the stories that do not change the score, each told once: shots, corners, cards, changes. */
import type { Cue } from './cues'
import type { Goals } from './goals'
import { type Draft, type Ledger, longGone, type Moment, type Named, other, sameName, type SideSource } from './ledger'
import type { Side } from './types'

const SECOND = 1000

interface Told {
	draft: Draft
	since: number
}

const fits = (a: Side | null, b: Side | null) => !a || !b || a === b

export class Play {
	private attempt: Told | null = null
	/** A shot with nobody's name on it yet, and no end. */
	private bare: { cue: Cue; moment: Moment; at: number } | null = null
	private half: { cue: Cue; moment: Moment; at: number } | null = null
	private alone: { cue: Cue; moment: Moment; at: number } | null = null
	private lastCorner: Told | null = null
	private lastOffside: Told | null = null
	private lastInjury: Told | null = null
	private card: Told | null = null
	private red: Told | null = null
	private secondOf: { key: string; at: number } | null = null
	private crowd: Draft | null = null
	private changes: Told[] = []
	private changingUntil = -Infinity
	goals!: Goals

	constructor(private ledger: Ledger) {}

	/** Known by the team or the player named, or by who had the ball a moment ago. */
	private side(cue: Cue, moment: Moment, within: number): [Side | null, SideSource] {
		const [side, from] = this.ledger.sideOf(cue, moment.sentence)
		if (side) return [side, from]
		const attacking = within > 0 ? this.ledger.attacking(moment.line.offsetMs, within) : null
		return attacking ? [attacking, 'context'] : [null, null]
	}

	/** The recording was paused, or the half ended: nothing told so far goes on. */
	cut() {
		this.attempt = null
		this.bare = null
		this.half = null
		this.alone = null
		this.lastCorner = null
		this.lastOffside = null
		this.lastInjury = null
		this.card = null
		this.secondOf = null
	}

	// ── Shots and chances ─────────────────────────────────────────────────────

	/** The shot that turned out to be a goal. One that was saved, or hit the post, was another shot. */
	take(at: number, side: Side | null): Draft | null {
		const { attempt, bare, alone } = this
		this.bare = null
		this.alone = null
		if (!attempt || at - attempt.draft.toldAt > 25 * SECOND || !fits(side, attempt.draft.event.side)) {
			const loose = bare ?? alone
			if (!loose || at - loose.at > 15 * SECOND) return null
			// Nothing was written down for it: what it said still counts.
			const draft = this.ledger.create('shot', loose.moment, null, null)
			draft.dropped = true
			draft.event.manner = loose.cue.manner
			this.ledger.setPlayer(draft, this.ledger.person(loose.moment.sentence, loose.cue.player, side), 1)
			return draft
		}
		this.attempt = null
		if (attempt.draft.event.outcome || attempt.draft.missed) return null
		attempt.draft.dropped = true
		return attempt.draft
	}

	shot(cue: Cue, moment: Moment) {
		const { ledger, goals } = this
		const { sentence, line, phase } = moment
		const at = line.offsetMs
		if (phase === 'halftime' || phase === 'finished' || phase === 'shootout' || longGone(moment)) return
		if (cue.weight === 2) goals.played(at, this.side(cue, moment, 0)[0])
		if (goals.telling(at) || goals.penaltyShot(cue, moment)) return
		if (cue.outcome && goals.missDetails(moment, cue.outcome)) return
		const keeper = ledger.person(sentence, cue.other)
		let [side, from] = this.side(cue, moment, 0)
		if (!side && keeper?.side) [side, from] = [other(keeper.side), 'player']
		const player = ledger.person(sentence, cue.player, side)
		const last = this.attempt && at - this.attempt.draft.toldAt <= 40 * SECOND ? this.attempt : null
		if (last && this.sameShot(last, cue, at, side, player)) {
			this.fillShot(last.draft, cue, side, from, player, keeper)
			if (cue.weight > 0) last.draft.toldAt = at
			return
		}
		const { bare } = this
		if (cue.weight === 0) {
			// "Que defesa! … o remate surpreendente de Rios": two halves of a shot nobody told outright.
			const half = this.half && at - this.half.at <= 12 * SECOND ? this.half : null
			this.half = { cue, moment, at }
			if (!bare && half && (half.cue.outcome === 'saved' ? cue.manner !== undefined || cue.player !== undefined : cue.outcome === 'saved' && half.cue.player !== undefined)) {
				this.half = null
				const [end, taken] = half.cue.outcome === 'saved' ? [half, { cue, moment }] : [{ cue, moment }, half]
				const shooter = ledger.person(taken.moment.sentence, taken.cue.player)
				// "… e a defesa!" "De Costas, e o remate surpreendente…": the save goes on in the next sentence.
				const named = end === half ? /^(?:d[eoa] )+P(\d+)/.exec(sentence.text) : null
				const by = keeper ?? ledger.person(end.moment.sentence, end.cue.other) ?? (named ? ledger.person(sentence, Number(named[1])) : null)
				if (shooter?.side) [side, from] = [shooter.side, 'player']
				else if (by?.side) [side, from] = [other(by.side), 'player']
				this.writeShot({ ...taken.cue, outcome: 'saved' }, half.moment, side, from, shooter, by)
				return
			}
			// How a nameless shot ended: enough to write it down.
			if (!bare || !cue.outcome || at - bare.at > 12 * SECOND) return
			this.bare = null
			this.writeShot({ ...bare.cue, outcome: cue.outcome }, bare.moment, side, from, null, keeper)
			return
		}
		if (cue.kind === 'shot' && !cue.outcome && !player && !side) {
			this.bare = { cue, moment, at }
			return
		}
		if (cue.kind === 'chance' && cue.weight === 1 && !cue.outcome) {
			this.alone = { cue, moment, at }
			return
		}
		this.writeShot(cue, moment, side, from, player, keeper)
	}

	private writeShot(cue: Cue, moment: Moment, side: Side | null, from: SideSource, player: Named | null, keeper: Named | null) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (!side) {
			const attacking = ledger.attacking(at, 8 * SECOND)
			if (attacking) [side, from] = [attacking, 'context']
		}
		const alone = this.alone && at - this.alone.at <= 12 * SECOND ? this.alone : null
		const draft = ledger.create(cue.kind === 'chance' || alone ? 'chance' : 'shot', alone?.moment ?? moment, side, from)
		this.fillShot(draft, cue, side, from, player, keeper)
		if (alone) ledger.setPlayer(draft, ledger.person(alone.moment.sentence, alone.cue.player, draft.event.side), 1)
		this.attempt = { draft, since: at }
		this.bare = null
		this.alone = null
	}

	private sameShot(last: Told, cue: Cue, at: number, side: Side | null, player: Named | null): boolean {
		const { event, playerKey, toldAt } = last.draft
		if (!fits(side, event.side)) return false
		if (player && playerKey && !sameName(player.key, playerKey)) return false
		if (cue.outcome && event.outcome && cue.outcome !== event.outcome) {
			// "Defende para o poste", "defesa para canto, por cima": one shot, two words for its end.
			return cue.weight < 2 && at - toldAt <= 6 * SECOND
		}
		if (cue.another && at - toldAt >= 3 * SECOND && cue.weight === 2) return false
		if (cue.weight === 2 && event.outcome && at - toldAt > 20 * SECOND && !(player && playerKey)) return false
		// An outcome by itself belongs to what was just said.
		return cue.weight > 0 || at - toldAt <= 15 * SECOND
	}

	private fillShot(draft: Draft, cue: Cue, side: Side | null, from: SideSource, player: Named | null, keeper: Named | null) {
		const { ledger } = this
		ledger.setSide(draft, side, from)
		ledger.setPlayer(draft, player, 2)
		draft.event.outcome ??= cue.outcome
		draft.event.manner ??= cue.manner
		if (cue.missed) draft.missed = true
		if (draft.event.outcome === 'saved' && keeper) {
			ledger.setOther(draft, keeper, 2, draft.event.side ? other(draft.event.side) : null)
			if (!keeper.side && draft.event.side && draft.sideFrom !== 'context') ledger.learn(keeper.key, other(draft.event.side))
		}
	}

	// ── Corners and offsides ──────────────────────────────────────────────────

	corner(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (this.idle(moment) || this.goals.telling(at)) return
		let [side, from] = this.side(cue, moment, 0)
		if (!side && this.attempt && at - this.attempt.draft.toldAt <= 10 * SECOND) [side, from] = [this.attempt.draft.event.side, 'context']
		const { lastCorner: last } = this
		if (
			last &&
			at - last.draft.toldAt <= 60 * SECOND &&
			at - last.since <= 150 * SECOND &&
			fits(side, last.draft.sideFrom === 'context' ? null : last.draft.event.side) &&
			!(cue.another && at - last.since >= 6 * SECOND)
		) {
			if (side && last.draft.sideFrom === 'context' && from !== 'context') last.draft.event.side = null
			ledger.setSide(last.draft, side, from)
			this.cornerTaker(last.draft, cue, moment)
			last.draft.toldAt = at
			return
		}
		if (cue.weight === 0) return
		if (!side) {
			const attacking = ledger.attacking(at, 8 * SECOND)
			if (attacking) [side, from] = [attacking, 'context']
		}
		const draft = ledger.create('corner', moment, side, from)
		this.cornerTaker(draft, cue, moment)
		this.lastCorner = { draft, since: at }
		this.goals.played(at)
	}

	private cornerTaker(draft: Draft, cue: Cue, moment: Moment) {
		this.ledger.setPlayer(draft, this.ledger.person(moment.sentence, cue.player, draft.event.side), 2)
	}

	offside(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (cue.weight === 0 || this.idle(moment)) return
		const [side, from] = this.side(cue, moment, 8 * SECOND)
		const player = ledger.person(moment.sentence, cue.player ?? this.runner(cue, moment, side), side)
		if (this.goals.offside(moment, from === 'context' ? null : side, player)) return
		const { lastOffside: last } = this
		if (
			last &&
			at - last.draft.toldAt <= 45 * SECOND &&
			fits(from === 'context' ? null : side, last.draft.event.side) &&
			!(player && last.draft.playerKey && !sameName(player.key, last.draft.playerKey))
		) {
			ledger.setSide(last.draft, side, from)
			ledger.setPlayer(last.draft, player, 2)
			last.draft.toldAt = at
			return
		}
		const draft = ledger.create('offside', moment, side, from)
		ledger.setPlayer(draft, player, 2)
		this.lastOffside = { draft, since: at }
		this.goals.played(at)
	}

	/** "Suárez isolado… fora de jogo do avançado do Sporting": the last of theirs who had the ball. */
	private runner(cue: Cue, { sentence }: Moment, side: Side | null): number | undefined {
		if (!side) return undefined
		const theirs = sentence.touches.filter(
			({ at, mention }) => at < cue.at && sentence.mentions[mention].mark === 'P' && this.ledger.person(sentence, mention)?.side === side,
		)
		return theirs[theirs.length - 1]?.mention
	}

	private idle(moment: Moment) {
		return moment.phase === 'halftime' || moment.phase === 'finished' || moment.phase === 'shootout' || longGone(moment)
	}

	// ── Cards ─────────────────────────────────────────────────────────────────

	yellow(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (moment.phase === 'finished' || longGone(moment)) return
		const [side, from] = this.side(cue, moment, 0)
		let player = ledger.person(moment.sentence, cue.player, side)
		const { fouler } = ledger
		// "Falta de Hjulmand sobre Veiga. E vê o amarelo!"
		if (
			!player &&
			cue.weight === 2 &&
			fouler &&
			at - fouler.at <= 30 * SECOND &&
			fits(side, fouler.named.side) &&
			!(this.card && this.card.since >= fouler.at)
		)
			player = fouler.named
		const last = this.card && at - this.card.draft.toldAt <= 150 * SECOND && !this.card.draft.dropped ? this.card : null
		if (cue.weight === 0) {
			// "É o segundo!", of a player who was booked before.
			if (cue.secondYellow && last && this.booked(last.draft.playerKey, last.draft)) this.sendOff(moment, last.draft, true)
			return
		}
		const same =
			last &&
			!(player && last.draft.playerKey && !sameName(player.key, last.draft.playerKey)) &&
			fits(side, last.draft.event.side) &&
			!(cue.another && at - last.since > 20 * SECOND && !player)
		if (same) {
			this.fillCard(last.draft, side, from, player)
			last.draft.toldAt = at
			if (cue.weight === 2) last.draft.event.uncertain = undefined
			if (cue.secondYellow && this.booked(last.draft.playerKey, last.draft)) this.sendOff(moment, last.draft, true)
			return
		}
		if (
			this.red &&
			at - this.red.draft.toldAt <= 90 * SECOND &&
			fits(side, this.red.draft.event.side) &&
			(!player || !this.red.draft.playerKey || sameName(player.key, this.red.draft.playerKey))
		)
			return
		if (!player && cue.secondYellow && this.recall(at)) {
			const known = this.recall(at)!
			this.sendOff(moment, null, true, known, known.side ?? side)
			return
		}
		if (player && this.booked(player.key, null)) {
			// Told again, or his second: only the red card tells which.
			if (cue.secondYellow) this.sendOff(moment, null, true, player, side)
			else this.secondOf = { key: player.key, at }
			return
		}
		const draft = ledger.create('yellowCard', moment, side, from)
		this.fillCard(draft, side, from, player)
		if (cue.weight === 1) draft.event.uncertain = true
		this.card = { draft, since: at }
	}

	private fillCard(draft: Draft, side: Side | null, from: SideSource, player: Named | null) {
		this.ledger.setSide(draft, side, from)
		this.ledger.setPlayer(draft, player, 2)
	}

	/** Who has just been booked again, when the next words are only "segundo amarelo!" or "está expulso!". */
	private recall(at: number): Named | null {
		const { secondOf } = this
		const first = secondOf && at - secondOf.at <= 60 * SECOND ? this.booked(secondOf.key, null) : undefined
		return first ? { name: first.event.player, side: first.event.side, key: secondOf!.key } : null
	}

	private booked(key: string | null, except: Draft | null): Draft | undefined {
		return key
			? this.ledger.drafts.find(
					(draft) => draft !== except && draft.event.kind === 'yellowCard' && !draft.dropped && !draft.removed && sameName(draft.playerKey, key),
				)
			: undefined
	}

	redCard(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (moment.phase === 'finished' || longGone(moment)) return
		const [side, from] = this.side(cue, moment, 0)
		const player = ledger.person(moment.sentence, cue.player, side)
		const last = this.red && at - this.red.draft.toldAt <= 240 * SECOND ? this.red : null
		if (last && !(player && last.draft.playerKey && !sameName(player.key, last.draft.playerKey)) && fits(side, last.draft.event.side)) {
			this.fillCard(last.draft, side, from, player)
			if (last.draft.event.player || last.draft.event.side) last.draft.event.uncertain = undefined
			if (cue.secondYellow) last.draft.event.secondYellow = true
			if (cue.weight > 0) last.draft.toldAt = at
			return
		}
		if (cue.weight === 0 || moment.phase === 'halftime') return
		const card = this.card && at - this.card.draft.toldAt <= 100 * SECOND && !this.card.draft.dropped ? this.card.draft : null
		const booked = card && fits(side, card.event.side) && !(player && card.playerKey && !sameName(player.key, card.playerKey)) ? card : null
		const straight = /\bdireto\b|\bvar\b/.test(moment.sentence.text)
		const second =
			!straight &&
			(cue.secondYellow ||
				Boolean(player && this.secondOf && sameName(player.key, this.secondOf.key) && at - this.secondOf.at <= 120 * SECOND) ||
				Boolean(this.booked(player?.key ?? booked?.playerKey ?? null, booked)))
		const recalled = !player && !booked ? this.recall(at) : null
		if (recalled && fits(side, recalled.side)) {
			this.sendOff(moment, null, true, recalled, side ?? recalled.side)
			return
		}
		this.sendOff(moment, booked, second || (booked !== null && !straight), player, side, from)
	}

	/** A red card; the yellow just shown, if that is how it came, is part of it. */
	private sendOff(moment: Moment, yellow: Draft | null, second: boolean, player: Named | null = null, side: Side | null = null, from: SideSource = 'player') {
		const { ledger } = this
		const draft = ledger.create('redCard', moment, side ?? yellow?.event.side ?? null, side ? from : (yellow?.sideFrom ?? null))
		ledger.setPlayer(draft, player, 2)
		if (yellow) {
			if (yellow.playerKey) ledger.setPlayer(draft, { name: yellow.event.player, side: yellow.event.side, key: yellow.playerKey }, 2)
			yellow.dropped = true
			this.card = null
		}
		if (second) draft.event.secondYellow = true
		if (!draft.event.player && !draft.event.side) draft.event.uncertain = true
		this.red = { draft, since: moment.line.offsetMs }
		this.secondOf = null
	}

	// ── Injuries, the crowd ───────────────────────────────────────────────────

	injury(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (this.idle(moment)) return
		const [side, from] = this.side(cue, moment, 0)
		const player = ledger.person(moment.sentence, cue.player, side)
		const { lastInjury: last } = this
		if (
			last &&
			at - last.draft.toldAt <= 150 * SECOND &&
			fits(side, last.draft.event.side) &&
			!(player && last.draft.playerKey && !sameName(player.key, last.draft.playerKey))
		) {
			this.fillCard(last.draft, side, from, player)
			last.draft.toldAt = at
			return
		}
		if (cue.weight === 0 || (cue.weight === 1 && !player)) return
		const draft = ledger.create('injury', moment, side, from)
		this.fillCard(draft, side, from, player)
		this.lastInjury = { draft, since: at }
	}

	attendance(cue: Cue, moment: Moment) {
		if (cue.weight === 0 || !cue.count) return
		const round = (count: number) => count % 1000 === 0
		if (!this.crowd) {
			this.crowd = this.ledger.create('attendance', moment, null, null)
			this.crowd.event.count = cue.count
		} else if (round(this.crowd.event.count!) && !round(cue.count)) this.crowd.event.count = cue.count
	}

	// ── Substitutions ─────────────────────────────────────────────────────────

	/** Changes are being told: "entra Trincão" is one of them, and not a run into the box. */
	changing(moment: Moment) {
		if (moment.phase !== 'finished' && moment.phase !== 'before') this.changingUntil = moment.line.offsetMs + 45 * SECOND
	}

	substitution(cue: Cue, moment: Moment) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (moment.phase === 'finished' || moment.phase === 'shootout' || longGone(moment)) return
		const pairs = Math.max(cue.on?.length ?? 0, cue.off?.length ?? 0)
		const whole = (cue.on?.length ?? 0) > 0 && (cue.off?.length ?? 0) > 0
		if (!whole && cue.weight === 0 && at > this.changingUntil) return
		if (cue.weight === 0 && whole) return
		const team = ledger.team(moment.sentence, cue.team)
		for (let step = 0; step < pairs; step += 1) {
			const on = ledger.person(moment.sentence, cue.on?.[step], team)
			const off = ledger.person(moment.sentence, cue.off?.[step], team)
			if (on || off) this.change(moment, on, off, team, whole)
		}
	}

	private change(moment: Moment, on: Named | null, off: Named | null, team: Side | null, whole: boolean) {
		const { ledger } = this
		const at = moment.line.offsetMs
		if (on && off && (sameName(on.key, off.key) || (on.side && off.side && on.side !== off.side))) return
		const side = team ?? on?.side ?? off?.side ?? null
		const from: SideSource = team ? 'said' : 'player'
		const known = this.changes.find(({ draft }) => (on && sameName(draft.playerKey, on.key)) || (off && sameName(draft.otherKey, off.key)))
		const half =
			known ??
			(whole
				? undefined
				: this.changes.find(
						({ draft, since }) =>
							at - since <= 60 * SECOND && fits(side, draft.event.side) && ((on && !draft.playerKey) || (off && !draft.otherKey)),
					))
		let draft = half?.draft
		if (known && at - known.since > 240 * SECOND) return
		// "Sai X" of someone who came on, or "entra X" of someone who left: not a change that can be.
		if (
			!draft &&
			this.changes.some((other) => (on && sameName(other.draft.otherKey, on.key)) || (off && !whole && sameName(other.draft.playerKey, off.key)))
		)
			return
		if (!draft) {
			draft = ledger.create('substitution', moment, side, from)
			this.changes.push({ draft, since: at })
			this.changingUntil = Math.max(this.changingUntil, at + 25 * SECOND)
		}
		ledger.setSide(draft, side, from)
		if (!draft.playerKey) ledger.setPlayer(draft, on, 2)
		if (!draft.otherKey && off) {
			ledger.setOther(draft, off, 2, draft.event.side)
			if (draft.event.side) ledger.learn(off.key, draft.event.side)
		}
		draft.toldAt = at
	}
}
