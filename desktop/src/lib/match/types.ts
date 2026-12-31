/**
 * Added: the "Jogo" mode. While a match commentary is recorded, the live transcript is read line by
 * line for what happens in the match, and a chronicle is written from it, in European Portuguese.
 *
 * Everything is worked out on this computer by rules, with no model and no service:
 *
 *   lines of narration ──analyseMatch──▶ MatchAnalysis ──writeChronicle──▶ Chronicle
 *
 * Both are pure functions of a `MatchDocument`, so they are simply run again whenever a line is
 * heard or the user corrects something, and a saved match reads the same when it is reopened.
 */

export type Side = 'home' | 'away'

export interface MatchTeam {
	/** As the user typed it: "Benfica", "SL Benfica", "FC Porto B". Empty when not given. */
	name: string
	/** The eleven, or the whole squad, one name each: the surest way to know who is whose. */
	players: string[]
	/** The substitutes, when they were given apart. */
	bench?: string[]
	coach?: string
}

export type OfficialRole = 'referee' | 'assistant1' | 'assistant2' | 'fourth' | 'var' | 'avar'
export type MatchOfficials = Partial<Record<OfficialRole, string>>

export interface MatchSetup {
	home: MatchTeam
	away: MatchTeam
	competition: string
	stadium: string
	officials?: MatchOfficials
}

/** One settled line of the narration, in Portuguese. */
export interface NarrationLine {
	/** The live transcript's own index: stable, growing, not necessarily contiguous. */
	index: number
	/** From the start of the recording. */
	offsetMs: number
	text: string
}

export type MatchPhase =
	| 'before'
	| 'first'
	| 'halftime'
	| 'second'
	/** Between the end of normal time and extra time, and between its halves, the phase before stays. */
	| 'extraFirst'
	| 'extraSecond'
	| 'shootout'
	| 'finished'

export type MatchEventKind =
	// The course of the match
	| 'kickoff'
	| 'halftime'
	| 'secondHalf'
	| 'extraTime'
	| 'shootout'
	| 'fulltime'
	| 'addedTime'
	// What happens in it
	| 'goal'
	| 'disallowedGoal'
	| 'penaltyAwarded'
	| 'penaltyMissed'
	| 'yellowCard'
	| 'redCard'
	| 'var'
	| 'shot'
	| 'chance'
	| 'corner'
	| 'offside'
	| 'injury'
	| 'substitution'
	| 'attendance'

/** How a goal was scored, or a shot taken. */
export type Manner = 'penalty' | 'header' | 'freeKick' | 'longRange' | 'volley' | 'overhead' | 'counter' | 'corner' | 'solo' | 'tapIn' | 'chip'

export type ShotOutcome = 'saved' | 'post' | 'wide' | 'over' | 'blocked'

/** What the VAR is doing or decided. */
export type VarDecision = 'review' | 'confirmed' | 'overturned'

export interface MatchEvent {
	/** `${kind}-${line index}` (`-2`… when a line holds several); `manual-…` for the user's own. */
	id: string
	kind: MatchEventKind
	/** Whose event it is: who scored (for an own goal, who benefits), was booked, shot, was offside… */
	side: Side | null
	phase: MatchPhase
	/** Match minute as football counts it (23, 45, 90); null while the clock is unknown. */
	minute: number | null
	/** Of 45+2, the 2. */
	added: number | null
	/** Where in the recording it was heard. */
	offsetMs: number
	/** Scorer, booked, shooter, taker, injured, the one who came ON in a substitution. */
	player: string | null
	/** goal: who assisted. substitution: who went OFF. saved shot or penalty: the goalkeeper. */
	otherPlayer: string | null
	manner?: Manner
	ownGoal?: boolean
	outcome?: ShotOutcome
	decision?: VarDecision
	/** var: what was looked at, when it was said. */
	about?: 'goal' | 'penalty' | 'card'
	/** redCard: from a second yellow. */
	secondYellow?: boolean
	/** attendance: spectators. addedTime: minutes given. */
	count?: number
	/** goal: the score right after it. Filled by the analysis, never by hand. */
	score?: Score
	/** The words it was read from, as heard. Empty for a manual event. */
	quote: string
	/** Read from words that could mean something else; shown so the user checks it. */
	uncertain?: boolean
	/** Read from the words still being spoken: shown lighter, never in the chronicle, not editable. */
	provisional?: boolean
	/** Added or changed by the user. */
	manual?: boolean
}

export interface Score {
	home: number
	away: number
}

export interface TeamStats {
	shots: number
	shotsOnTarget: number
	chances: number
	corners: number
	offsides: number
	yellowCards: number
	redCards: number
	substitutions: number
}

/** The match was at `minute` of `phase` at this point of the recording, says the user. */
export interface ClockAnchor {
	offsetMs: number
	phase: MatchPhase
	minute: number
}

/** The part of an event the user can change. */
export type EventPatch = Partial<
	Pick<MatchEvent, 'kind' | 'side' | 'minute' | 'added' | 'player' | 'otherPlayer' | 'manner' | 'ownGoal' | 'outcome' | 'decision' | 'secondYellow' | 'count'>
>

export interface MatchCorrections {
	/** Ids of detected events that did not happen. */
	removed: string[]
	/** Id of a detected event → what is different. */
	changed: Record<string, EventPatch>
	/** Events the user added (`manual: true`, ids `manual-…`). */
	added: MatchEvent[]
	clock: ClockAnchor[]
}

/** Which team was on top in one minute of play, as far as the commentary tells. */
export interface MomentumPoint {
	phase: MatchPhase
	minute: number
	added: number | null
	/** From 1, all the home team's, to -1, all the away team's. */
	value: number
}

export interface MatchAnalysis {
	phase: MatchPhase
	score: Score
	/** In match order, corrections applied. */
	events: MatchEvent[]
	stats: Record<Side, TeamStats>
	attendance: number | null
	/** One for each minute of play that was heard, in order; a minute the recording skipped is missing. */
	momentum: MomentumPoint[]
	/** Turns a point of the recording into a match minute; null while the clock is unknown. */
	minuteAt: (offsetMs: number) => MatchMinute | null
}

export interface MatchMinute {
	minute: number
	added: number | null
	phase: MatchPhase
}

export interface ChronicleParagraph {
	/** Stable while the events it tells stay the same. */
	id: string
	/** Minute(s) it covers, e.g. `23'` or `45+2'`; null for opening and closing paragraphs. */
	label: string | null
	text: string
	/** Still growing: a spell of play that is not over. */
	open?: boolean
}

export interface Chronicle {
	title: string
	/** One or two sentences under the title; null before there is anything to say. */
	lead: string | null
	paragraphs: ChronicleParagraph[]
}

export interface ChronicleOptions {
	/** Different for every match: it picks the voice, the imagery and every turn of phrase. */
	seed: number
	/** Paragraph id (or `title`, `lead`) → how many times the user asked for other words. */
	rerolls: Record<string, number>
}

/** Everything about one match, saved beside the recording's transcript as `match.json`. */
export interface MatchDocument {
	version: 1
	createdAt: string
	setup: MatchSetup
	seed: number
	rerolls: Record<string, number>
	corrections: MatchCorrections
	lines: NarrationLine[]
	/** `full`: the lines are the complete transcription made after Stop, not the live one. */
	source?: 'live' | 'full'
}

/** What the app knows about a team, from `teams.ts`; a sensible guess for one it does not know. */
export interface TeamProfile {
	/** How a sentence calls it: "Benfica" for "SL Benfica"; "Vitória SC" for "V. Guimarães". */
	name: string
	/** "o Benfica", "a Académica", "Portugal" (none). */
	article: 'o' | 'a' | 'os' | 'as' | ''
	/** Everything a commentator may call it, lower case, without accents: "aguias", "encarnados". */
	spoken: string[]
	/** Plural names for prose that take "os", as written mid-sentence: "encarnados", "minhotos". */
	nicknames: string[]
	/** The ones that take "as": "águias", "panteras". */
	feminineNicknames: string[]
	stadium: string | null
	city: string | null
	country: boolean
	known: boolean
}
