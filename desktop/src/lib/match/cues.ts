/** Added: what one sentence of the commentary says happened, before it is known what is new in it. */
import type { ClockCue, MinuteCue } from './extract-course'
import type { Mention } from './names'
import type { Manner, ShotOutcome, VarDecision } from './types'

export type CueKind =
	| 'goal'
	/** "Não é golo": takes back a shout just heard. */
	| 'noGoal'
	| 'disallowed'
	| 'confirmed'
	| 'review'
	| 'penalty'
	| 'noPenalty'
	| 'taker'
	| 'penaltyMissed'
	/** "Falha!", which only means something while a penalty is being taken. */
	| 'miss'
	| 'yellow'
	| 'red'
	| 'shot'
	| 'chance'
	| 'corner'
	| 'offside'
	| 'injury'
	| 'substitution'
	| 'attendance'
	/** Play starts again from the centre. */
	| 'restart'

/** 3 shouted, 2 said plainly, 1 could be, 0 only adds to something already told. */
export type Weight = 0 | 1 | 2 | 3

/** What a goal does to the score, when it is said in words: "reduz", "empata", "faz o segundo". */
export type Relation = 'opens' | 'levels' | 'extends' | 'reduces' | 'turns'

/** Mentions are given by their number in the sentence. */
export interface Cue {
	kind: CueKind
	at: number
	weight: Weight
	/** The team it is for. */
	team?: number
	/** The team it is against: the event is the other one's. */
	against?: number
	player?: number
	other?: number
	/** A player of the other side: the one fouled in a booking, the one who cuts the ball for a corner. */
	rival?: number
	manner?: Manner
	outcome?: ShotOutcome
	/** "Não conseguiu finalizar", "que perdida": it is over, and it was no goal. */
	missed?: boolean
	ownGoal?: boolean
	secondYellow?: boolean
	/** Which decision a review confirmed or changed. */
	about?: 'goal' | 'penalty' | 'card'
	decision?: VarDecision
	relation?: Relation
	/** "Faz o segundo": how many the team has now. */
	nth?: number
	/** "Mais um", "novo", "outro": never the one just told. */
	another?: boolean
	/** substitution: who comes on and who goes off, in order. */
	on?: number[]
	off?: number[]
	count?: number
}

export interface SpokenScore {
	at: number
	/** As said: first and second number. */
	first: number
	second: number
	/** Whose the higher number is, or the first one when `ordered`. */
	team?: number
	/** "T0 2, T1 1": each number is of the team beside it. */
	ordered?: [number, number]
	/** `made`: "está feito o 2-1"; `state`: "está 2-1", "vence por 2-1". */
	form: 'made' | 'state'
}

/** Who did what, for a goal or shot already known. */
export interface Roles {
	scorer?: number
	/** Said to be the one: "golo de Pavlidis", and not only doing what scorers do. */
	declared?: boolean
	assist?: number
	/** Crossed or passed just before, but nobody called it an assist. */
	crosser?: number
	shooter?: number
	keeper?: number
	/** Who gave away a foul. */
	fouler?: number
	/** The sentence is just a name: "Pavlidis! Vangelis Pavlidis!" */
	named?: number
	manner?: Manner
	ownGoal?: boolean
}

/** An attack told in a sentence: how near the goal it sounds, and whose it is. */
export interface Push {
	/** 1 in the area, less on the way there. */
	weight: number
	/** Who attacks, or who is attacked; neither when it is whoever had the ball in the sentence before. */
	by?: number
	against?: number
}

export interface ParsedSentence {
	quote: string
	text: string
	mentions: Mention[]
	cues: Cue[]
	scores: SpokenScore[]
	roles: Roles
	/** Who had the ball, in order: a player or a team that is the subject of something. */
	touches: { at: number; mention: number }[]
	/** The ones of `touches` that keep the ball, and are not somebody stopping the other team. */
	holds: number[]
	pushes: Push[]
	/** The match minute said in it, whatever it was said about. */
	minute: MinuteCue | null
	/** What it says of the clock and the whistles. */
	clock: ClockCue[]
	/** It tells something from before: another match, another season, or earlier in this one. */
	recap: boolean
	/** It tells something from earlier in this match, or shows it again. */
	past: boolean
	/** It says who plays for whom: "Trincão, do Sporting". */
	belongs: { player: number; team: number }[]
	/** It speaks of changing players. */
	changing: boolean
	exclaimed: boolean
}
