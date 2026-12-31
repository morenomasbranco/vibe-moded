/**
 * Added: what the prints do not say but this computer already knows. Every match that starts leaves its
 * ground, its coaches and its names here, and the next print of the same teams is completed with them.
 * Nothing is asked of any site: the grounds of most clubs come with the app.
 */
import { readConfig, writeConfig } from '~/lib/config-store'
import { competitionOf } from '../chronicle/place'
import { squadOf } from '../names'
import { plainName, teamProfile } from '../teams'
import type { MatchOfficials, MatchSetup, MatchTeam, Side } from '../types'

interface KnownTeam {
	/** Where it plays at home. */
	stadium?: string
	coach?: string
	names: string[]
}

interface Known {
	teams: Record<string, KnownTeam>
	officials: string[]
}

/** Something filled in from here, for the user to confirm. */
export type Guess = 'stadium' | Side

const KEY = 'match.known'
const MOST_NAMES = 60
const MOST_OFFICIALS = 300
const SIDES: Side[] = ['home', 'away']

const known = () => readConfig<Known>(KEY, { teams: {}, officials: [] })
const keyOf = (team: MatchTeam) => plainName(teamProfile(team.name).name)

/** The newest first, each once. */
const together = (fresh: string[], old: string[], most: number) => [...new Set([...fresh.map((name) => name.trim()).filter(Boolean), ...old])].slice(0, most)

/** A final is on neutral ground: it is nobody's stadium. */
const isAtHome = ({ competition }: MatchSetup) => !competitionOf(competition)?.neutral

/** The match is starting with this: the user is satisfied with it. */
export function remember(setup: MatchSetup) {
	const { teams, officials } = known()
	const next = { ...teams }
	for (const side of SIDES) {
		const team = setup[side]
		const key = keyOf(team)
		if (!key) continue
		const before = next[key] ?? { names: [] }
		const stadium = (side === 'home' && isAtHome(setup) && setup.stadium.trim()) || before.stadium
		const coach = team.coach?.trim() || before.coach
		next[key] = { ...(stadium && { stadium }), ...(coach && { coach }), names: together(squadOf(team), before.names, MOST_NAMES) }
	}
	writeConfig<Known>(KEY, { teams: next, officials: together(Object.values(setup.officials ?? {}), officials, MOST_OFFICIALS) })
}

const accents = (name: string) => name.normalize('NFD').replace(/[^\p{M}]/gu, '').length

/** A name that was hard to read, as it was written the last time: "Vitor Baró" → "Vítor Baró". */
function written(name: string, names: string[]) {
	const same = names.filter((other) => plainName(other) === plainName(name)).sort((a, b) => accents(b) - accents(a))[0]
	return same && accents(same) > accents(name) ? same : name
}

/** The names of a print put right with those of other matches; `doubtful` are the only ones touched. */
export function spellNames(setup: MatchSetup, doubtful: string[]): { setup: MatchSetup; doubtful: string[] } {
	const { teams, officials } = known()
	const doubts = new Set(doubtful)
	const spell = (name: string, names: string[]) => {
		const right = doubts.has(name) ? written(name, names) : name
		if (right !== name) doubts.delete(name)
		return right
	}
	const spellTeam = (team: MatchTeam): MatchTeam => {
		const names = teams[keyOf(team)]?.names ?? []
		const all = (list: string[]) => list.map((name) => spell(name, names))
		return { ...team, players: all(team.players), ...(team.bench && { bench: all(team.bench) }) }
	}
	const roles = Object.entries(setup.officials ?? {}).map(([role, name]) => [role, spell(name, officials)])
	const spelled = { ...setup, home: spellTeam(setup.home), away: spellTeam(setup.away), officials: Object.fromEntries(roles) as MatchOfficials }
	return { setup: spelled, doubtful: doubtful.filter((name) => doubts.has(name)) }
}

/** The ground and the coaches that are still missing, when they are known. */
export function completeSetup(setup: MatchSetup): { setup: MatchSetup; guesses: Guess[] } {
	const { teams } = known()
	const guesses: Guess[] = []
	let next = setup
	const home = setup.home.name.trim() ? teamProfile(setup.home.name) : null
	if (home && !setup.stadium.trim() && isAtHome(setup)) {
		const stadium = teams[keyOf(setup.home)]?.stadium ?? (home.country ? null : home.stadium)
		if (stadium) {
			next = { ...next, stadium }
			guesses.push('stadium')
		}
	}
	for (const side of SIDES) {
		const coach = teams[keyOf(setup[side])]?.coach
		if (!coach || setup[side].coach?.trim()) continue
		next = { ...next, [side]: { ...next[side], coach } }
		guesses.push(side)
	}
	return { setup: next, guesses }
}
