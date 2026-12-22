import type { Manner, MatchEventKind, MatchPhase, ShotOutcome, VarDecision } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'

/** The interface's names for what `types.ts` lists, in the language of the app. */

export const phaseLabel: Record<MatchPhase, () => string> = {
	before: m.matchPhaseBefore,
	first: m.matchPhaseFirst,
	halftime: m.matchPhaseHalftime,
	second: m.matchPhaseSecond,
	extraFirst: m.matchPhaseExtraFirst,
	extraSecond: m.matchPhaseExtraSecond,
	shootout: m.matchPhaseShootout,
	finished: m.matchPhaseFinished,
}

export const kindLabel: Record<MatchEventKind, () => string> = {
	goal: m.matchKindGoal,
	disallowedGoal: m.matchKindDisallowedGoal,
	penaltyAwarded: m.matchKindPenaltyAwarded,
	penaltyMissed: m.matchKindPenaltyMissed,
	chance: m.matchKindChance,
	shot: m.matchKindShot,
	yellowCard: m.matchKindYellowCard,
	redCard: m.matchKindRedCard,
	var: m.matchKindVar,
	substitution: m.matchKindSubstitution,
	injury: m.matchKindInjury,
	corner: m.matchKindCorner,
	offside: m.matchKindOffside,
	attendance: m.matchKindAttendance,
	addedTime: m.matchKindAddedTime,
	kickoff: m.matchKindKickoff,
	halftime: m.matchKindHalftime,
	secondHalf: m.matchKindSecondHalf,
	extraTime: m.matchKindExtraTime,
	shootout: m.matchKindShootout,
	fulltime: m.matchKindFulltime,
}

export const PLAY_KINDS: MatchEventKind[] = [
	'goal',
	'chance',
	'shot',
	'yellowCard',
	'redCard',
	'substitution',
	'penaltyAwarded',
	'penaltyMissed',
	'disallowedGoal',
	'var',
	'corner',
	'offside',
	'injury',
]

export const COURSE_KINDS: MatchEventKind[] = ['kickoff', 'addedTime', 'halftime', 'secondHalf', 'extraTime', 'shootout', 'fulltime', 'attendance']

export const mannerLabel: Record<Manner, () => string> = {
	header: m.matchMannerHeader,
	penalty: m.matchMannerPenalty,
	freeKick: m.matchMannerFreeKick,
	longRange: m.matchMannerLongRange,
	volley: m.matchMannerVolley,
	overhead: m.matchMannerOverhead,
	counter: m.matchMannerCounter,
	corner: m.matchMannerCorner,
	solo: m.matchMannerSolo,
	tapIn: m.matchMannerTapIn,
	chip: m.matchMannerChip,
}

export const outcomeLabel: Record<ShotOutcome, () => string> = {
	saved: m.matchOutcomeSaved,
	post: m.matchOutcomePost,
	wide: m.matchOutcomeWide,
	over: m.matchOutcomeOver,
	blocked: m.matchOutcomeBlocked,
}

export const decisionLabel: Record<VarDecision, () => string> = {
	review: m.matchDecisionReview,
	confirmed: m.matchDecisionConfirmed,
	overturned: m.matchDecisionOverturned,
}
