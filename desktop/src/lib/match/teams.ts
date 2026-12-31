/**
 * Added: what the "Jogo" mode knows about teams: how prose calls them, what a commentator calls them,
 * and where they play. The data is in `teams/`; a name is found however it is typed ("SL Benfica",
 * "V. Guimarães", "Man City"), with or without accents, capitals and dots.
 *
 * Only what is certain is written down: a wrong nickname or stadium in a newsroom is worse than none.
 */
import { EUROPE } from './teams/europe'
import { PORTUGAL } from './teams/portugal'
import type { TeamGroup, TeamRow } from './teams/row'
import { COUNTRIES, WORLD_CLUBS } from './teams/world'
import type { TeamProfile } from './types'

const GROUPS: TeamGroup[] = [PORTUGAL, COUNTRIES, ...EUROPE, ...WORLD_CLUBS]

interface TeamEntry {
	profile: TeamProfile
	/** Heard only when the other team cannot be called the same: "minhotos", "espanhóis". */
	shared: string[]
}

/** Lower case, no accents, no dots or dashes: how names are compared. */
export function plainName(text: string) {
	return text
		.toLowerCase()
		.replace(/ø/g, 'o')
		.replace(/æ/g, 'ae')
		.replace(/ß/g, 'ss')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/['’`´]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

const list = (text = '') =>
	text
		.split(',')
		.map((item) => item.trim())
		.filter(Boolean)

/** "o+nacional" → "o nacional", "do nacional"…: for a name that is an ordinary word by itself. */
function withArticle(item: string) {
	const [article, name] = item.split('+')
	const forms = article === 'a' ? ['a', 'da', 'a', 'na', 'pela'] : ['o', 'do', 'ao', 'no', 'pelo']
	return [...new Set(forms)].map((form) => `${form} ${plainName(name)}`)
}

function entryOf(row: TeamRow, group: TeamGroup): TeamEntry {
	const [name, article, written, aloud, os, as, stadium, city] = row
	const heard = list(aloud)
	const bareName = heard[0] !== '!'
	const own = [...list(os), ...list(as)].filter((nickname) => !nickname.endsWith('*'))
	const shared = [...list(os), ...list(as)].filter((nickname) => nickname.endsWith('*')).map((nickname) => plainName(nickname))
	const people = group.people ? [group.people] : []
	const nicknames = [...list(os).map((nickname) => nickname.replace('*', '')), ...people]
	const spoken = [
		...(bareName ? [plainName(name)] : []),
		...list(written)
			.filter((item) => !item.startsWith('~'))
			.map(plainName),
		...heard.filter((item) => item !== '!').flatMap((item) => (item.includes('+') ? withArticle(item) : [plainName(item)])),
		...own.map(plainName),
	]
	return {
		profile: {
			name,
			article,
			spoken: [...new Set(spoken)].filter((item) => item.length > 1),
			nicknames,
			feminineNicknames: list(as).map((nickname) => nickname.replace('*', '')),
			stadium: stadium || null,
			city: city || null,
			country: group.country === true,
			known: true,
		},
		shared: [...shared, ...people.map(plainName)],
	}
}

/** Words that say what kind of club it is, not which one. */
const GENERIC = new Set(
	'fc cf sc ac afc cfc cd gd ud ad cs sad ssc ss as us rc bk fk nk sk hnk if bsc sv vfb vfl tsg club clube futebol football calcio de do da of the e and'.split(
		' ',
	),
)
const withoutGeneric = (key: string) =>
	key
		.split(' ')
		.filter((word) => !GENERIC.has(word))
		.join(' ')

let index: { exact: Map<string, TeamEntry>; loose: Map<string, TeamEntry | null> } | null = null

/** Built on first use. A loose name that two teams share finds neither. */
function teamIndex() {
	if (index) return index
	const exact = new Map<string, TeamEntry>()
	const loose = new Map<string, TeamEntry | null>()
	for (const group of GROUPS) {
		for (const row of group.rows) {
			const entry = entryOf(row, group)
			for (const written of [row[0], ...list(row[2])]) {
				const key = plainName(written)
				if (!exact.has(key)) exact.set(key, entry)
				const looseKey = withoutGeneric(key)
				if (!looseKey) continue
				loose.set(looseKey, loose.has(looseKey) && loose.get(looseKey) !== entry ? null : entry)
			}
		}
	}
	index = { exact, loose }
	return index
}

/** The groups of clubs, by the code of the country they play in. */
const PEOPLES: Record<string, string> = {
	es: 'espanhóis',
	'gb-eng': 'ingleses',
	it: 'italianos',
	de: 'alemães',
	fr: 'franceses',
	nl: 'neerlandeses',
	be: 'belgas',
	tr: 'turcos',
	gr: 'gregos',
	'gb-sct': 'escoceses',
	br: 'brasileiros',
	ar: 'argentinos',
	sa: 'sauditas',
}

/** How a club of that country is written here: in Spain "Atlético" is the one of Madrid, and in Portugal another. */
export function clubIn(name: string, country: string): string | null {
	const group = country === 'pt' ? PORTUGAL : [...EUROPE, ...WORLD_CLUBS].find(({ people }) => people && people === PEOPLES[country])
	const key = plainName(name)
	const own = (row: TeamRow) => [row[0], ...list(row[2])].map(plainName)
	return key ? (group?.rows.find((row) => own(row).includes(key))?.[0] ?? null) : null
}

function find(name: string): TeamEntry | null {
	const { exact, loose } = teamIndex()
	const key = plainName(name)
	if (!key) return null
	return exact.get(key) ?? loose.get(withoutGeneric(key)) ?? null
}

// ── Reserves, youth and women ─────────────────────────────────────────────────

const WOMEN = /\s*(?:\((?:f|fem\.?|feminin[oa]|w|women)\)|[-–]?\s*(?:fem\.|feminin[oa]|femenino|women|ladies))\s*$/iu
const RESERVES = /\s+(?:"b"|«b»|b|ii)$/iu
const YOUTH = /\s*[-(]?\s*(?:sub|u)[- ]?(\d{2})\)?$/iu
const JUNIORS = /\s+(juniores|júniores|juvenis|iniciados)$/iu

export function isWomensTeam(name: string) {
	return WOMEN.test(name.trim())
}

/** "encarnados" → "encarnadas", "leões" → "leoas"; null for one that has no feminine worth writing. */
export function feminineNickname(nickname: string): string | null {
	if (/^leões/u.test(nickname)) return nickname.replace(/^leões/u, 'leoas')
	if (/\s/u.test(nickname)) return null
	if (nickname === 'espanhóis') return 'espanholas'
	if (/(?:istas|enses|elgas|croatas|otas)$/u.test(nickname)) return nickname
	if (/ães$/u.test(nickname)) return nickname.replace(/ães$/u, 'ãs')
	if (/eses$/u.test(nickname)) return nickname.replace(/eses$/u, 'esas')
	if (/ões$/u.test(nickname)) return nickname === 'dragões' ? null : nickname.replace(/ões$/u, 'ãs')
	if (/^(?:cónegos|galos|gansos|canarinhos|canários|castores|fogaceiros|mineiros|lobos)$/u.test(nickname)) return null
	return /[^aeiou]os$|[ei]os$/u.test(nickname) ? nickname.replace(/os$/u, 'as') : null
}

function womensProfile(profile: TeamProfile): TeamProfile {
	const feminine = profile.nicknames.map(feminineNickname).filter((nickname) => nickname !== null)
	const feminineNicknames = [...new Set([...profile.feminineNicknames, ...feminine])]
	return {
		...profile,
		nicknames: [],
		feminineNicknames,
		spoken: [...new Set([...profile.spoken, ...feminine.map(plainName)])],
		stadium: null,
	}
}

function unknownTeam(name: string): TeamProfile {
	const plain = plainName(name)
	return { name, article: 'o', spoken: plain ? [plain] : [], nicknames: [], feminineNicknames: [], stadium: null, city: null, country: false, known: false }
}

export function teamProfile(name: string): TeamProfile {
	const typed = name.replace(/\s+/gu, ' ').trim()
	const known = find(typed)
	if (known) return known.profile
	if (WOMEN.test(typed)) {
		const rest = teamProfile(typed.replace(WOMEN, ''))
		return rest.name ? womensProfile(rest) : unknownTeam(typed)
	}
	for (const [pattern, suffix] of [
		[RESERVES, () => 'B'],
		[YOUTH, (match) => `sub-${match[1]}`],
		[JUNIORS, (match) => match[1].toLowerCase()],
	] as [RegExp, (match: RegExpExecArray) => string][]) {
		const match = pattern.exec(typed)
		const first = match && find(typed.slice(0, match.index))?.profile
		// Their own names and nicknames, but not the first team's ground.
		if (match && first) {
			const own = `${first.name} ${suffix(match)}`
			return { ...first, name: own, spoken: [plainName(own), ...first.spoken], stadium: null }
		}
	}
	return unknownTeam(typed)
}

/**
 * What each team can be called in a match between these two: what is only theirs, plus the names of a
 * region or country ("minhotos", "espanhóis") when the other team cannot be called the same.
 */
export function spokenNames(home: string, away: string): { home: string[]; away: string[] } {
	const all = (name: string) => {
		const base = name.replace(WOMEN, '').replace(RESERVES, '').replace(YOUTH, '').replace(JUNIORS, '')
		return [...teamProfile(name).spoken, ...((find(name) ?? find(base))?.shared ?? [])]
	}
	const [homeNames, awayNames] = [all(home), all(away)]
	return {
		home: homeNames.filter((item) => !awayNames.includes(item)),
		away: awayNames.filter((item) => !homeNames.includes(item)),
	}
}
