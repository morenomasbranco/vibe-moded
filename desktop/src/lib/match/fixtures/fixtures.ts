/** Added: the matches still to be played, as the VAR site gives them, put the way this app writes teams. */
import { clubIn, plainName } from '../teams'
import type { MatchSetup } from '../types'
import type { Print } from '../print/read'
import { sameTeam } from '../print/names'

export interface Fixture {
	id: string
	home: string
	away: string
	/** Null for one that is only known from the television listings. */
	competition: string | null
	/** "pt", "gb-eng", "eu"… */
	country: string | null
	/** When it starts, in milliseconds; only the day counts when it is not `timed`. */
	start: number
	timed: boolean
	/** Of a district or an amateur league. */
	district: boolean
	/** As the site writes them: it is asked with the same words. */
	asked: { home: string; away: string; competition: string | null }
}

const HOUR = 3600e3
/** "A.F. Aveiro", "AFA de Vila do Conde", "A.F.P. Amarante": the associations that run the district and the amateur leagues. */
const ASSOCIATION = /(?<![\p{L}.])A\.?F\.?[AP]?\.?(?!\p{L})/u
/** The Portuguese competitions a newsroom looks for first, in this order. */
const FIRST = ['liga portugal', 'taca de portugal', 'taca da liga', 'supertaca', 'liga portugal 2', 'liga 3', 'campeonato de portugal']
const text = (value: unknown) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

/** The club of a district may have the name of a known one and be another. */
const nameOf = (name: string, country: string | null, district: boolean) => (country && !district && clubIn(name, country)) || name

/** "Rayo" and "Rayo Vallecano": one has every word of the other. */
function alike(a: string, b: string) {
	if (sameTeam(a, b)) return true
	const [fewer, more] = [plainName(a).split(' '), plainName(b).split(' ')].sort((one, other) => one.length - other.length)
	return fewer.join('').length > 3 && fewer.every((word) => more.includes(word))
}

const sameMatch = (a: Fixture, b: Fixture) => Math.abs(a.start - b.start) <= 3 * HOUR && alike(a.home, b.home) && alike(a.away, b.away)

/** The football matches of what the site answered, the soonest first. Anything that is not one is left out. */
export function fixturesOf(answer: unknown): Fixture[] {
	const read = (Array.isArray(answer) ? answer : []).flatMap((value: unknown): Fixture[] => {
		const { id, h, a, comp, mod, pais, inicio, semHora, distrital } = (value ?? {}) as Record<string, unknown>
		const home = text(h)
		const away = text(a)
		if (mod !== 'futebol' || !home || !away || typeof inicio !== 'number' || !Number.isFinite(inicio)) return []
		const country = text(pais) || null
		const competition = text(comp) || null
		const district = distrital === true || (country === 'pt' && ASSOCIATION.test(competition ?? ''))
		return [
			{
				id: text(id) || `${home}|${away}|${inicio}`,
				home: nameOf(home, country, district),
				away: nameOf(away, country, district),
				competition,
				country,
				start: inicio,
				timed: semHora !== true,
				district,
				asked: { home: String(h), away: String(a), competition },
			},
		]
	})
	// The television listings repeat matches that have a competition of their own.
	const known = read.filter(({ competition }) => competition)
	return [...known, ...read.filter((fixture) => !fixture.competition && !known.some((other) => sameMatch(fixture, other)))].sort((a, b) => a.start - b.start)
}

export const isSameMatch = ({ home, away }: Pick<Fixture, 'home' | 'away'>, setup: MatchSetup) =>
	sameTeam(home, setup.home.name) && sameTeam(away, setup.away.name)

/** The match of the form, when it is one of these. */
export const findFixture = (fixtures: Fixture[], setup: MatchSetup) => fixtures.find((fixture) => isSameMatch(fixture, setup)) ?? null

/** What it says, as if a print had said it. The teams stay as they were written when they are the same. */
export function printOf(fixture: Fixture, setup: MatchSetup): Print {
	const { home, away, competition } = fixture
	const names = isSameMatch(fixture, setup) ? [setup.home.name, setup.away.name] : [home, away]
	const [first, second] = names.map((name) => ({ name, players: [], bench: [], coach: null }))
	return { home: first, away: second, competition, stadium: null, officials: {}, date: null, doubtful: [] }
}

export interface Group {
	key: string
	competition: string | null
	country: string | null
	fixtures: Fixture[]
}

/** By competition: the Portuguese ones first, the district leagues after the other countries, and what has no competition last. */
export function groupsOf(fixtures: Fixture[], countryName: (code: string) => string): Group[] {
	const groups = new Map<string, Group>()
	for (const fixture of fixtures) {
		const { country, competition } = fixture
		const key = `${country ?? ''}|${competition ?? ''}`
		const group = groups.get(key) ?? { key, competition, country, fixtures: [] }
		group.fixtures.push(fixture)
		groups.set(key, group)
	}
	const rank = ({ competition, country, fixtures: [first] }: Group) => {
		if (!competition) return FIRST.length + 3
		if (first.district) return FIRST.length + 2
		if (country !== 'pt') return FIRST.length + 1
		const place = FIRST.indexOf(plainName(competition))
		return place < 0 ? FIRST.length : place
	}
	const place = ({ country }: Group) => (country ? countryName(country) : '')
	// The matches come in order: a competition stands by its first one, not by its name, among those of the same country.
	return [...groups.values()].sort((a, b) => rank(a) - rank(b) || place(a).localeCompare(place(b)))
}

export const dayOf = (time: number) => new Date(time).toLocaleDateString('sv')

/** Those of the search, in every one of its words. */
export function searchFixtures(fixtures: Fixture[], search: string) {
	const words = plainName(search).split(' ').filter(Boolean)
	return fixtures.filter(({ home, away, competition, asked }) => {
		const all = plainName([home, away, competition, asked.home, asked.away].join(' '))
		return words.every((word) => all.includes(word))
	})
}

/** The ground of a match, in what the site knows of it: "Palco do jogo: Estádio do Dragão (Porto)." */
export function groundIn(answer: unknown): string | null {
	const { dados } = (answer ?? {}) as { dados?: unknown }
	for (const fact of Array.isArray(dados) ? dados : []) {
		const found = /^Palco do jogo: (.+?)(?:\s+\([^()]*\))?\.?$/u.exec(text((fact as { texto?: unknown } | null)?.texto))
		if (found) return found[1]
	}
	return null
}
