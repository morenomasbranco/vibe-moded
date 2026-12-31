/**
 * Added: who is who in a sentence. Teams, players and grounds are found in the words as heard and
 * replaced by marks, so that every rule after this one is about grammar only:
 *
 *   "Golo do Benfica, Paulides, a passe de Di Maria" → "golo do T0, P1, a passe de P2"
 *
 * T is one of the two teams, P someone who may be a player, N someone who is not (referee, coach),
 * O another team, H the ground of this match, L any other place.
 */
import { numberAt } from './numbers'
import { nameTolerance, soundDistance, soundOf } from './sound'
import { plainName, spokenNames, teamProfile } from './teams'
import { EUROPE } from './teams/europe'
import { PORTUGAL } from './teams/portugal'
import { COUNTRIES, WORLD_CLUBS } from './teams/world'
import type { Word } from './text'
import type { MatchSetup, MatchTeam, Side } from './types'
import { COMMON, GROUNDS, isVerb, NOT_PLAYING, PARTICLES, PROPER } from './vocabulary'

export interface Person {
	/** As the user wrote it. */
	name: string
	side: Side
}

export interface Mention {
	mark: 'T' | 'P' | 'N'
	/** Where the mark is in the marked text. */
	at: number
	/** Of a team, or of a player whose candidates all play for the same one. */
	side: Side | null
	/** The players of the squads it can be. Empty for a name that is in neither. */
	people: Person[]
	/** As heard. */
	heard: string
	/** The same for the same name, however it is spelled. */
	key: string
}

export interface Marked {
	text: string
	mentions: Mention[]
	/** Where in `text` the words from `from` onwards start. */
	from: number
}

interface Fixed {
	words: string[]
	mark: 'T' | 'O' | 'H' | 'L'
	side: Side | null
	/** Only after an article: "o Vitória", but not "a vitória". */
	articled?: boolean
	/** Only with a capital, because it is also a word. */
	capital?: boolean
}

interface Variant {
	words: string[]
	sound: string
	/** 3 the whole name, 2 the surname, 1 the rest. */
	rank: number
	person: Person
}

interface Official {
	words: string[]
	sound: string
	/** More than the surname, which may be a player's too. */
	full: boolean
}

interface HeardTeam {
	side: Side
	distance: number
}

export interface Cast {
	fixed: Map<string, Fixed[]>
	exact: Map<string, Variant[]>
	variants: Variant[]
	/** What the two teams are called, by sound: matched loosely, which is safe for two names only. */
	teamSounds: { sound: string; side: Side }[]
	players: Record<Side, number>
	/** Who referees and who coaches: people who are named often and never play. */
	officials: Official[]
	heardNames: Map<string, Variant[] | null>
	heardTeams: Map<string, HeardTeam | null>
}

const ARTICLES = new Set(['o', 'a', 'do', 'da', 'no', 'na', 'ao', 'pelo', 'pela', 'os', 'dos', 'aos', 'nos'])
const SIDES: Side[] = ['home', 'away']
/** In so many names that it says nothing of which club. */
const KIND_OF_CLUB = new Set(
	'clube club futebol football desportivo desportiva associacao academica uniao grupo sport sporting atletico atletica juventude recreativo recreio sociedade santa sao vila feminino feminina sub juniores juvenis'.split(
		' ',
	),
)

// ── The cast of a match ───────────────────────────────────────────────────────

/** "10 - Di María (C)" → "Di María". */
function bareName(name: string) {
	return name
		.replace(/\([^)]*\)/g, ' ')
		.replace(/^[\s\d.,ºª#-]+/u, '')
		.replace(/[\s,;-]+$/u, '')
		.replace(/\s+/g, ' ')
}

function variantsOf(person: Person): Variant[] {
	const words = plainName(bareName(person.name)).split(' ').filter(Boolean)
	if (words.length === 0) return []
	const variants: Variant[] = []
	const add = (some: string[], rank: number) => variants.push({ words: some, sound: soundOf(some.join('')), rank, person })
	add(words, 3)
	if (words.length === 1) return variants
	const junior = /^(?:junior|jr|filho|neto)$/.test(words[words.length - 1]) && words.length > 1
	const last = junior ? words.length - 2 : words.length - 1
	if (words.length > 2) add(words.slice(-2), 2)
	if (!PARTICLES.has(words[last])) add([words[last]], 2)
	for (let at = 0; at < words.length; at += 1) {
		if (at !== last && !PARTICLES.has(words[at]) && words[at].length > 2) add([words[at]], 1)
	}
	return variants
}

/** "João Pedro Pinheiro" → the whole name, "João Pinheiro", "Pedro Pinheiro" and "Pinheiro". */
function officialNames(name: string): Official[] {
	const words = plainName(bareName(name)).split(' ').filter(Boolean)
	if (words.length === 0) return []
	const forms = [words, [words[0], words[words.length - 1]], words.slice(-2)].filter((form) => form.length > 1)
	const unique = forms.filter((form, at) => forms.findIndex((other) => other.join(' ') === form.join(' ')) === at)
	const surname = words[words.length - 1]
	return [
		...unique.map((form) => ({ words: form, sound: soundOf(form.join('')), full: true })),
		...(surname.length > 3 && !COMMON.has(surname) ? [{ words: [surname], sound: soundOf(surname), full: false }] : []),
	]
}

/** Everybody a team can put on the pitch. */
export const squadOf = (team: MatchTeam) => [...team.players, ...(team.bench ?? [])]

const bystanders = ({ home, away, officials = {} }: MatchSetup) => [...Object.values(officials), ...[home.coach, away.coach].flatMap((coach) => coach ?? [])]

/** "Estádio da Luz" → "luz"; null for one that is named after somebody. */
function groundName(stadium: string) {
	const match = /^(?:estadio|parque|campo) (?:do|da|de|dos|das) ((?!municipal|jogos)[a-z ]+)$/.exec(plainName(stadium))
	return match ? match[1] : null
}

const GENERIC: [string, Side][] = [
	...['equipa da casa', 'conjunto da casa', 'formacao da casa', 'turma da casa', 'os da casa', 'dos da casa', 'aos da casa', 'jogadores da casa', 'equipa visitada', 'visitados', 'donos da casa', 'anfitrioes'].map((text) => [text, 'home'] as [string, Side]),
	...['equipa visitante', 'conjunto visitante', 'formacao visitante', 'turma visitante', 'equipa de fora', 'visitantes', 'forasteiros', 'equipa forasteira', 'conjunto forasteiro'].map((text) => [text, 'away'] as [string, Side]),
] // prettier-ignore

/** Every other team that has a name in the data, so that its goals are not taken for this match's. */
function otherTeams(own: Set<string>): Fixed[] {
	const others: Fixed[] = []
	for (const group of [PORTUGAL, COUNTRIES, ...EUROPE, ...WORLD_CLUBS]) {
		for (const [name, , written = '', , , , stadium = '', city = ''] of group.rows) {
			if (own.has(name)) continue
			for (const item of [name, ...written.split(',').filter((text) => !text.trim().startsWith('~'))]) {
				const plain = plainName(item)
				if (plain.length > 3 && !COMMON.has(plain)) others.push({ words: plain.split(' '), mark: 'O', side: null, capital: true })
			}
			for (const place of [plainName(city), groundName(stadium)]) {
				if (place && place.length > 3 && !COMMON.has(place)) others.push({ words: place.split(' '), mark: 'L', side: null, capital: true })
			}
		}
	}
	return others
}

function buildCast(setup: MatchSetup): Cast {
	const names: Record<Side, string> = { home: setup.home.name.trim(), away: setup.away.name.trim() }
	const spoken = names.home || names.away ? spokenNames(names.home, names.away) : { home: [], away: [] }
	const profiles = { home: teamProfile(names.home), away: teamProfile(names.away) }
	const cast: Cast = {
		fixed: new Map(),
		exact: new Map(),
		variants: [],
		teamSounds: [],
		players: { home: 0, away: 0 },
		officials: bystanders(setup).flatMap(officialNames),
		heardNames: new Map(),
		heardTeams: new Map(),
	}
	const put = (fixed: Fixed) => {
		const list = cast.fixed.get(fixed.words[0])
		if (!list) cast.fixed.set(fixed.words[0], [fixed])
		else if (!list.some((other) => other.words.join(' ') === fixed.words.join(' ') && !other.articled)) list.push(fixed)
	}
	for (const side of SIDES) {
		if (!names[side]) continue
		const nicknames = new Set([...profiles[side].nicknames, ...profiles[side].feminineNicknames].map(plainName))
		for (const item of spoken[side]) {
			const words = item.split(' ')
			const articled = words.length > 1 && ARTICLES.has(words[0])
			const name = articled ? words.slice(1) : words
			put({
				words: name,
				mark: 'T',
				side,
				articled: articled || (name.length === 1 && COMMON.has(name[0])),
				capital: name.length === 1 && COMMON.has(name[0]),
			})
			const sound = soundOf(name.join(''))
			if (!nicknames.has(name.join(' ')) && !articled && sound.length >= 5) cast.teamSounds.push({ sound, side })
		}
	}
	for (const side of SIDES) {
		// "O Real", "o City", "o Arrifanense": a word of the name, when it is not in the other's.
		const rivals = [...spoken[side === 'home' ? 'away' : 'home'], plainName(names[side === 'home' ? 'away' : 'home'])]
		for (const word of plainName(`${names[side]} ${profiles[side].name}`).split(' ')) {
			if (word.length < 4 || KIND_OF_CLUB.has(word) || PARTICLES.has(word) || COMMON.has(word) || rivals.some((name) => name.split(' ').includes(word)))
				continue
			put({ words: [word], mark: 'T', side, capital: true })
			const sound = soundOf(word)
			if (!spoken[side].includes(word) && sound.length >= 6) cast.teamSounds.push({ sound, side })
		}
	}
	for (const [text, side] of GENERIC) put({ words: text.split(' '), mark: 'T', side })
	const here = (text: string | null, side: Side) => {
		const plain = text && plainName(text)
		if (plain && plain.length > 2) put({ words: plain.split(' '), mark: side === 'home' ? 'H' : 'L', side: null, capital: true })
	}
	here(setup.stadium, 'home')
	here(groundName(setup.stadium), 'home')
	for (const side of SIDES) {
		if (!names[side]) continue
		here(profiles[side].city, side)
		here(profiles[side].stadium, side)
		here(groundName(profiles[side].stadium ?? ''), side)
	}
	for (const [ground, team] of Object.entries(GROUNDS)) {
		const home = profiles.home.name === team || (profiles.away.name !== team && !names.home)
		put({ words: [ground], mark: home ? 'H' : 'L', side: null, capital: true })
	}
	for (const other of otherTeams(new Set([profiles.home.name, profiles.away.name]))) put(other)
	for (const list of cast.fixed.values()) list.sort((a, b) => b.words.length - a.words.length)
	for (const side of SIDES) {
		for (const name of squadOf(setup[side])) {
			const variants = variantsOf({ name: name.trim(), side })
			if (variants.length > 0) cast.players[side] += 1
			for (const variant of variants) {
				cast.variants.push(variant)
				const key = variant.words.join('')
				const list = cast.exact.get(key)
				if (list) list.push(variant)
				else cast.exact.set(key, [variant])
			}
		}
	}
	return cast
}

let lastCast: { key: string; cast: Cast } | null = null

export function setupKey(setup: MatchSetup) {
	return JSON.stringify([setup.home.name, squadOf(setup.home), setup.away.name, squadOf(setup.away), setup.stadium, bystanders(setup)])
}

export function castOf(setup: MatchSetup): Cast {
	const key = setupKey(setup)
	if (lastCast?.key !== key) lastCast = { key, cast: buildCast(setup) }
	return lastCast.cast
}

// ── Finding them ──────────────────────────────────────────────────────────────

/** Names that are ordinary words too: taken with a capital in the middle of a sentence. */
const ALSO_NAMES = new Set('costa leao neve nobre forte branco rosa marco luz prata ramos rocha leite jovem campos'.split(' '))

function best(variants: Variant[]): Variant[] {
	const top = Math.max(...variants.map((variant) => variant.rank))
	const seen = new Set<Person>()
	return variants.filter((variant) => variant.rank === top && !seen.has(variant.person) && seen.add(variant.person))
}

/** The players whose name sounds like these words. */
function soundsLike(cast: Cast, heard: string, factor: number): Variant[] | null {
	const cached = cast.heardNames.get(heard + factor)
	if (cached !== undefined) return cached
	const sound = soundOf(heard)
	let nearest = Infinity
	let found: Variant[] = []
	if (sound.length > 3) {
		for (const variant of cast.variants) {
			if (variant.sound.length < 4) continue
			// First names are common to many people: they must be as heard.
			const limit = nameTolerance(variant.sound.length) * factor * (variant.rank === 1 ? 0.5 : 1)
			const distance = soundDistance(sound, variant.sound, Math.min(limit, nearest + 0.01))
			if (distance > limit || distance > nearest + 0.01) continue
			if (distance < nearest - 0.01) found = []
			nearest = Math.min(nearest, distance)
			found.push(variant)
		}
	}
	const result = found.length > 0 ? best(found) : null
	cast.heardNames.set(heard + factor, result)
	return result
}

/** One of the two teams, misheard: "Bemfica", "bem fica", "esportinho". */
function soundsLikeTeam(cast: Cast, words: Word[], at: number, length: number): HeardTeam | null {
	const some = words.slice(at, at + length)
	const heard = some.map((word) => word.plain).join(' ')
	const cached = cast.heardTeams.get(heard)
	if (cached !== undefined) return cached
	let found: HeardTeam | null = null
	const ordinary = some.every((word) => COMMON.has(word.plain) || PROPER.has(word.plain))
	if (!(ordinary && length === 1) && some.every((word) => /^\p{L}/u.test(word.plain))) {
		const sound = soundOf(some.map((word) => word.raw).join(''))
		for (const team of cast.teamSounds) {
			if (length > 1 && team.sound.length < 6) continue
			const limit = ordinary ? 0.3 : team.sound.length < 6 ? 0.5 : team.sound.length * 0.17
			const distance = soundDistance(sound, team.sound, limit)
			if (distance <= limit && (!found || distance < found.distance)) found = { side: team.side, distance }
		}
	}
	cast.heardTeams.set(heard, found)
	return found
}

/** The best way to read one of the teams from here on, over one, two or three words. */
function misheardTeam(cast: Cast, words: Word[], at: number): { side: Side; length: number } | null {
	if (cast.teamSounds.length === 0) return null
	let best: (HeardTeam & { length: number }) | null = null
	const room = ARTICLES.has(words[at].plain) || PARTICLES.has(words[at].plain) || words[at].plain === 'e' ? 1 : Math.min(3, words.length - at)
	for (let length = 1; length <= room; length += 1) {
		const heard = soundsLikeTeam(cast, words, at, length)
		if (heard && (!best || heard.distance < best.distance)) best = { ...heard, length }
	}
	return best
}

function fixedAt(cast: Cast, words: Word[], at: number, cased: boolean): Fixed | null {
	const list = cast.fixed.get(words[at].plain)
	if (!list) return null
	const before = words[at - 1]?.plain
	for (const fixed of list) {
		if (fixed.words.length > words.length - at) continue
		if (fixed.words.some((word, step) => words[at + step].plain !== word)) continue
		if (fixed.articled && !ARTICLES.has(before)) continue
		const small = fixed.capital && cased && !words[at].capital
		// "no estádio da luz", all in small letters, but not "luz verde".
		if (
			small &&
			!((fixed.mark === 'H' || fixed.mark === 'L') && GROUNDS[words[at].plain] && /^[nd]?[ao]$/.test(before ?? '') && words[at + 1]?.plain !== 'verde')
		)
			continue
		if (!cased && fixed.capital && COMMON.has(fixed.words.join(' ')) && !GROUNDS[fixed.words[0]]) continue
		return fixed
	}
	return null
}

interface Found {
	length: number
	people: Person[]
}

/** A player of the squads at a word: the whole name, the surname or the first name, as written or as it sounds. */
function personAt(cast: Cast, words: Word[], at: number, room: number): Found | null {
	if (cast.variants.length === 0) return null
	const first = words[at]
	const plain = (length: number) => words.slice(at, at + length).map((word) => word.plain.replace(/'/g, ''))
	for (let length = Math.min(3, room); length > 0; length -= 1) {
		const variants = cast.exact.get(plain(length).join(''))
		if (!variants) continue
		if (length === 1 && !first.capital && (COMMON.has(first.plain) || first.plain.length < 4)) continue
		// "João Félix" is not João Neves, and "Bernardo Silva" is not António Silva.
		const found = best(variants).filter((variant) => length > 1 || variant.rank === 3 || agrees(cast, variant, words, at))
		if (found.length > 0) return { length, people: found.map((variant) => variant.person) }
		if (length === 1) return null
	}
	for (let length = Math.min(3, room); length > 0; length -= 1) {
		const some = words.slice(at, at + length)
		if (some.some((word) => !/^\p{L}/u.test(word.plain))) continue
		if (length === 1 ? COMMON.has(first.plain) || PROPER.has(first.plain) : !some.every((word) => word.capital)) continue
		const variants = soundsLike(cast, some.map((word) => word.raw).join(''), first.capital ? 1 : 0.6)
		const found = variants?.filter((variant) => length > 1 || variant.rank === 3 || agrees(cast, variant, words, at))
		if (found && found.length > 0) return { length, people: found.map((variant) => variant.person) }
	}
	return null
}

/** How many words from here on name one of the officials. */
function officialAt(cast: Cast, words: Word[], at: number, full: boolean): number {
	if (!words[at].capital) return 0
	for (const official of cast.officials) {
		const some = words.slice(at, at + official.words.length)
		if (official.full !== full || some.length < official.words.length || !some.every((word) => word.capital || PARTICLES.has(word.plain))) continue
		if (some.every((word, step) => word.plain === official.words[step])) return some.length
		const limit = nameTolerance(official.sound.length)
		if (full && soundDistance(soundOf(some.map((word) => word.raw).join('')), official.sound, limit) <= limit) return some.length
	}
	return 0
}

function nextTo(words: Word[], at: number, step: number): Word | null {
	const [word, other] = [words[at], words[at + step]]
	if (!other?.capital || COMMON.has(other.plain) || PROPER.has(other.plain) || !/^\p{L}/u.test(other.plain)) return null
	const gap = step > 0 ? other.start - word.end : word.start - other.end
	return gap === 1 ? other : null
}

/** Whether the names beside a surname (or a first name) can be the same person's. */
function agrees(cast: Cast, variant: Variant, words: Word[], at: number) {
	const own = plainName(variant.person.name).split(' ')
	const same = (word: Word) =>
		own.some(
			(name) =>
				name === word.plain ||
				(name.length === 1 && word.plain.startsWith(name)) ||
				soundDistance(soundOf(word.raw), soundOf(name), nameTolerance(name.length)) < Infinity,
		)
	const other = variant.rank === 1 ? nextTo(words, at, 1) : nextTo(words, at, -1)
	if (!other || same(other)) return true
	// "Rodrigo Zalazar", when the squads say Rodrigo Mora and just Zalazar.
	if (variant.rank === 1 && cast.exact.get(other.plain)?.some(({ rank, words }) => rank === 3 && words.length === 1)) return false
	// Two players named one after the other, or a team before a player.
	const place = words.indexOf(other)
	return cast.exact.has(other.plain) || cast.fixed.has(other.plain) || (variant.rank === 1 && personAt(cast, words, place, 1) !== null)
}

/** The first word of a sentence has a capital whatever it is; these endings are not a name's. */
const ORDINARY =
	/(?:mente|(?<!concei|assun)cao|coes|dade|dades|ismo|aram|eram|iram|(?<!^r|^gu)amos|(?<!^l)emos|imos|avam|asse|esse|ei|(?<!^r)ou|-se)$|^re[a-z]{4,}a$/

/** Verbs that begin a sentence and follow no rule. */
const IRREGULAR = new Set(
	'tinha tinham teve tiveram tem temos tenho havia houve haja vinha vinham veio vieram vem vamos vai vao ia iam ira foi foram fui era eram esta estao estava estavam esteve sera seria sendo pode podem podia pode-se pos puseram poe quis quer querem queria deu deram da dao dava fez fizeram faz fazem fazia viu ve veem via trouxe traz trazem soube sabe sabem disse diz dizem consegue conseguiu segue seguem parece parecia ficou fica ficam saiu sai saem caiu cai cabe coube'.split(
		' ',
	),
)

/** A capitalised name nobody told us about: "Viktor Gyökeres", "Virgil van Dijk". */
function unknownAt(words: Word[], at: number, cast: Cast): number {
	if (at === 0 && !words[1]?.capital && (ORDINARY.test(words[0].plain) || IRREGULAR.has(words[0].plain) || isVerb(words[0].plain))) return 0
	// "Goooolo do Benfica!"
	if (/^g+o+l/.test(words[at].plain)) return 0
	const free = (word: Word | undefined, first: boolean) =>
		word !== undefined &&
		word.capital &&
		/^\p{L}{2}/u.test(word.plain) &&
		!PROPER.has(word.plain) &&
		(!COMMON.has(word.plain) || (at > 0 && ALSO_NAMES.has(word.plain)) || !first) &&
		!cast.fixed.get(word.plain)?.some((fixed) => fixed.words.length === 1 && !fixed.articled)
	if (!free(words[at], true)) return 0
	let length = 1
	while (length < 4) {
		const next = words[at + length]
		if (!next || next.start - words[at + length - 1].end !== 1) break
		if (free(next, false)) length += 1
		else if (
			PARTICLES.has(next.plain) &&
			!/^(?:do|da)$/.test(next.plain) &&
			free(words[at + length + 1], false) &&
			words[at + length + 1].start - next.end === 1
		)
			length += 2
		else break
	}
	return length
}

/** Whether the words found are all the squad says of somebody. */
function wholeName(found: Found) {
	return found.people.every((person) => plainName(bareName(person.name)).split(' ').length === found.length)
}

const CLITIC = /^(?:se|lhe|lhes|o|a|os|as|lo|la|los|las|no|na|nos|nas|me|te)$/

/** What stands between two words, reduced to a space, a comma or a joining dash. */
function gapBetween(gap: string, before: string, after: string) {
	if (gap === ' ') return ' '
	const figures = /\d$/.test(before) && /^(?:\d|um|uma)/.test(after)
	if (figures && /^\s?[-:xX]\s?$/.test(gap)) return '-'
	if (figures && /^\s?\+\s?$/.test(gap)) return '+'
	if (/^-$/.test(gap)) return CLITIC.test(after) ? '-' : ' '
	const minutes = /\d$/.test(before) && /^['’′]/.test(gap) ? ' minutos' : ''
	const share = gap.includes('%') ? ' por cento' : ''
	return `${minutes}${share}${/[,:]|\s-\s/.test(gap) ? ', ' : ' '}`
}

const COACHED = /^(?:equipa|conjunto|homens|turma|formacao|pupilos|comandados|onze|rapazes)$/

function notPlaying(words: Word[], at: number, end: number) {
	const [before, second] = [words[at - 1]?.plain, words[at - 2]?.plain]
	if (NOT_PLAYING.has(before) || (/^(?:principal|assistente|adjunto|internacional)$/.test(before ?? '') && NOT_PLAYING.has(second))) return true
	if (before === 'de' && COACHED.test(second ?? '')) return true
	const after = words.slice(end, end + 3).map((word) => word.plain)
	if (NOT_PLAYING.has(after[0])) return true
	// "Luís Godinho, o árbitro da partida", and not "falta sobre Moutinho, o árbitro mostra o amarelo".
	const beside = words[end + 2]
	const apposed =
		!beside || beside.start - words[end + 1].end > 1 || /^(?:d[aeo]s?|dest[ae]|principal|portugues|internacional|assistente)$/.test(beside.plain)
	return apposed && /^[oa]$/.test(after[0] ?? '') && NOT_PLAYING.has(after[1]) && words[end].start - words[end - 1].end > 1
}

/** `raw` is what `words` index into; `from` is where the line begins, after what was left from the one before. */
export function markUp(raw: string, words: Word[], cast: Cast, cased: boolean, from: number): Marked {
	const mentions: Mention[] = []
	const plain = words.map((word) => word.plain)
	let text = ''
	let start = -1
	let previous = ''
	let at = 0
	const write = (piece: string, length: number) => {
		if (at > 0) text += gapBetween(raw.slice(words[at - 1].end, words[at].start), previous, /^\d/.test(piece) ? piece : words[at].plain)
		if (start < 0 && words[at].start >= from) start = text.length
		text += piece
		previous = piece
		at += length
	}
	const mention = (mark: Mention['mark'], length: number, side: Side | null, people: Person[]) => {
		const heard = raw.slice(words[at].start, words[at + length - 1].end)
		const id = mentions.length
		const known =
			people.length === 1
				? `${people[0].side}:${people[0].name}`
				: words
						.slice(at, at + length)
						.map((word) => soundOf(word.raw))
						.join(' ')
		const sides = new Set(people.map((person) => person.side))
		mentions.push({ mark, at: 0, side: side ?? (sides.size === 1 ? people[0].side : null), people, heard, key: known })
		write(`${mark}${id}`, length)
		mentions[id].at = text.length - previous.length
	}
	while (at < words.length) {
		const word = words[at]
		const number = numberAt(plain, at)
		if (number && !(number.length === 1 && /^uma?$/.test(word.plain))) {
			write(String(number.value), number.length)
			continue
		}
		const fixed = fixedAt(cast, words, at, cased)
		const person = fixed?.mark === 'T' ? null : personAt(cast, words, at, words.length - at)
		const official = fixed?.mark === 'T' ? 0 : officialAt(cast, words, at, true) || (person || fixed ? 0 : officialAt(cast, words, at, false))
		if (official > (person?.length ?? 0)) {
			mention('N', official, null, [])
			continue
		}
		if (person && person.length >= (fixed?.words.length ?? 0)) {
			let length = person.length
			// "Samu Omorodion", when the squad only says "Samu".
			const next = words[at + length]
			if (next && wholeName(person) && nextTo(words, at + length - 1, 1) && !personAt(cast, words, at + length, 1) && !cast.fixed.has(next.plain))
				length += 1
			mention(notPlaying(words, at, at + length) ? 'N' : 'P', length, null, person.people)
			continue
		}
		if (fixed) {
			if (fixed.mark !== 'T') write(fixed.mark, fixed.words.length)
			// "em Braga" is the town, whoever is playing.
			else if (plain[at - 1] === 'em' && word.capital) write(fixed.side === 'home' ? 'H' : 'L', fixed.words.length)
			else mention('T', fixed.words.length, fixed.side, [])
			continue
		}
		const team = misheardTeam(cast, words, at)
		if (team) {
			mention('T', team.length, team.side, [])
			continue
		}
		let unknown = unknownAt(words, at, cast)
		if (unknown === 0) {
			write(word.plain, 1)
			continue
		}
		let people: Person[] = []
		for (let step = 1; step < unknown; step += 1) {
			const known = personAt(cast, words, at + step, words.length - at - step)
			if (!known) continue
			// "Nicolás Otamendi", when the squad only says "Otamendi".
			if (wholeName(known)) people = known.people
			unknown = people.length > 0 ? step + known.length : step
			break
		}
		mention(notPlaying(words, at, at + unknown) ? 'N' : 'P', unknown, null, people)
	}
	return { text, mentions, from: start < 0 ? text.length : start }
}
