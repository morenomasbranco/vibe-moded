/** Added: the kicks from the penalty spot after extra time: one each, in turn, and none of them counts for the score. */
import type { Cue } from './cues'
import { type Draft, type Ledger, type Moment, type Named, other, sameName, type SideSource } from './ledger'
import type { Side } from './types'

const SECOND = 1000

export class Shootout {
	kick: { draft: Draft; at: number } | null = null

	constructor(private ledger: Ledger) {}

	/** "Agora Otamendi… golo!": the last one named before the kick. */
	private walkedUp(cue: Cue, { sentence, line }: Moment, side: Side | null): Named | null {
		const before = sentence.touches.filter((touch) => touch.at < cue.at && sentence.mentions[touch.mention].mark === 'P').pop()
		const named = before ? this.ledger.person(sentence, before.mention) : (this.ledger.ball?.player ?? null)
		if (!before && line.offsetMs - (this.ledger.ball?.at ?? 0) > 15 * SECOND) return null
		return named && side && named.side && named.side !== side ? null : named
	}

	kicked(kind: 'goal' | 'penaltyMissed', cue: Cue, moment: Moment, side: Side | null, from: SideSource): Draft | null {
		const { ledger, kick } = this
		const at = moment.line.offsetMs
		const { roles } = moment.sentence
		const said = ledger.person(moment.sentence, kind === 'goal' ? (roles.scorer ?? roles.named ?? roles.shooter) : (cue.player ?? roles.shooter), side)
		const player = said ?? this.walkedUp(cue, moment, side)
		const same =
			kick &&
			at - kick.at <= 14 * SECOND &&
			(!side || !kick.draft.event.side || side === kick.draft.event.side) &&
			(!player || !kick.draft.playerKey || sameName(player.key, kick.draft.playerKey))
		if (same && kick.draft.event.kind === kind) {
			ledger.setSide(kick.draft, side, from)
			ledger.setPlayer(kick.draft, player, 2)
			return kick.draft
		}
		if (cue.weight < 1) return null
		// One each, in turn.
		const turn = side ?? (kick?.draft.event.side ? other(kick.draft.event.side) : null)
		const draft = ledger.create(kind, moment, turn, side ? from : 'context')
		draft.event.manner = 'penalty'
		draft.points = 3
		ledger.setPlayer(draft, player, 2)
		this.kick = { draft, at }
		return draft
	}
}
