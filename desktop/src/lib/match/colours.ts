/** Added: which colour each side has in a chart: its own, unless the two could be mixed up. */
import { teamProfile } from './teams'
import { type Colour, COLOURS } from './teams/colours'
import type { Side } from './types'

export type { Colour } from './teams/colours'

/** What a team without a colour of its own is drawn in, the first that goes with the other's. */
const FALLBACK: Record<Side, Colour[]> = { home: ['red', 'blue', 'green'], away: ['blue', 'red', 'plain'] }

/** Too close to each other to be told apart, some of them only for a colour-blind reader. */
const CLOSE = new Set(['orange yellow', 'blue purple', 'green orange', 'green yellow'])
const apart = (one: Colour, two: Colour) => one !== two && !CLOSE.has([one, two].sort().join(' '))

let worn: Map<string, Colour[]> | null = null

function coloursOf(name: string): Colour[] {
	worn ??= new Map(COLOURS.flatMap(([wears, teams]) => teams.split(', ').map((team) => [team, wears.split(' ') as Colour[]] as const)))
	// "Benfica B" and "Sporting (F)" play in the club's.
	const known = teamProfile(name).name
	return worn.get(known) ?? worn.get(known.replace(/ (?:B|sub-\d+|juniores|júniores|juvenis|iniciados)$/u, '')) ?? []
}

export function matchColours(home: string, away: string): Record<Side, Colour> {
	const [ours, theirs] = [coloursOf(home), coloursOf(away)]
	const first = ours[0] ?? FALLBACK.home.find((colour) => !theirs[0] || apart(colour, theirs[0]))!
	const second = [...theirs, ...FALLBACK.away].find((colour) => apart(first, colour))!
	return { home: first, away: second }
}
