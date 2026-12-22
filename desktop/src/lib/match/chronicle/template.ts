/**
 * Added: the little language the phrase banks are written in. A phrase is a sentence (or two) with
 * slots that take care of Portuguese agreement, so that one text is right for every team and player:
 *
 *   {P}  {min}  {placar}        a value; the phrase is not used when there is none
 *   ‹, {assist}›                left out when a value inside is missing
 *   {?casa}  {!casa}            nothing written: only used when there is (no) such value
 *   {o T} {do T} {ao R}         a team with its article: "o Benfica", "das águias", "à Académica"
 *   {o Tn} {o Ta}               the same, always by name / always by nickname
 *   [marcou|marcaram]           agrees in number with T; [R sofreu|sofreram] with R
 *   {~T reduzido}               agrees with T in gender and number
 *   <o|a>                       agrees with the player: men's and women's matches
 *
 * T is the team the sentence is about, R the other one; H and A are the home and away teams.
 */
import type { Side } from '../types'
import { agree, capitalize, isPlural, withArticle, type Article, type Preposition } from './grammar'

export interface TeamRef {
	text: string
	article: Article
	nickname: boolean
}

type TeamLetter = 'T' | 'R' | 'H' | 'A'
type TeamKey = TeamLetter | `${TeamLetter}n` | `${TeamLetter}a`

type Token =
	| { type: 'text'; text: string }
	| { type: 'value'; name: string }
	| { type: 'guard'; name: string; present: boolean }
	| { type: 'team'; preposition: Preposition; team: TeamKey }
	| { type: 'number'; team: TeamKey; singular: Token[]; plural: Token[] }
	| { type: 'adjective'; team: TeamKey; adjective: string }
	| { type: 'player'; masculine: Token[]; feminine: Token[] }
	| { type: 'optional'; tokens: Token[] }

const PREPOSITIONS = new Set<string>(['o', 'do', 'ao', 'no', 'pelo', 'com o', 'para o', 'sobre o'])
const CLOSING: Record<string, string> = { '[': ']', '<': '>', '‹': '›' }

function splitTop(text: string) {
	let depth = 0
	for (let at = 0; at < text.length; at++) {
		if ('[<‹{'.includes(text[at])) depth++
		else if (']>›}'.includes(text[at])) depth--
		else if (text[at] === '|' && depth === 0) return [text.slice(0, at), text.slice(at + 1)]
	}
	throw new Error(`No "|" in ${text}`)
}

function closingAt(text: string, from: number) {
	const [open, close] = [text[from], CLOSING[text[from]]]
	let depth = 0
	for (let at = from; at < text.length; at++) {
		if (text[at] === open) depth++
		else if (text[at] === close && --depth === 0) return at
	}
	throw new Error(`Unclosed ${open} in ${text}`)
}

function slot(inner: string): Token {
	if (inner[0] === '?' || inner[0] === '!') return { type: 'guard', name: inner.slice(1), present: inner[0] === '?' }
	const adjective = /^~([TRHA][na]?) (.+)$/u.exec(inner)
	if (adjective) return { type: 'adjective', team: adjective[1] as TeamKey, adjective: adjective[2] }
	const team = /^(.+) ([TRHA][na]?)$/u.exec(inner)
	if (team && PREPOSITIONS.has(team[1])) return { type: 'team', preposition: team[1] as Preposition, team: team[2] as TeamKey }
	if (!/^\w+$/u.test(inner)) throw new Error(`Bad slot {${inner}}`)
	return { type: 'value', name: inner }
}

function parse(text: string): Token[] {
	const tokens: Token[] = []
	let plain = ''
	const flush = () => {
		if (plain) tokens.push({ type: 'text', text: plain })
		plain = ''
	}
	for (let at = 0; at < text.length; at++) {
		const char = text[at]
		if (char === '{') {
			flush()
			const end = text.indexOf('}', at)
			tokens.push(slot(text.slice(at + 1, end)))
			at = end
		} else if (char in CLOSING) {
			flush()
			const end = closingAt(text, at)
			const inner = text.slice(at + 1, end)
			if (char === '‹') {
				tokens.push({ type: 'optional', tokens: parse(inner) })
			} else if (char === '<') {
				const [masculine, feminine] = splitTop(inner)
				tokens.push({ type: 'player', masculine: parse(masculine), feminine: parse(feminine) })
			} else {
				const team = /^([TRHA][na]?) /u.exec(inner)
				const [singular, plural] = splitTop(team ? inner.slice(team[0].length) : inner)
				tokens.push({ type: 'number', team: (team?.[1] ?? 'T') as TeamKey, singular: parse(singular), plural: parse(plural) })
			}
			at = end
		} else {
			plain += char
		}
	}
	flush()
	return tokens
}

const parsed = new Map<string, Token[]>()
export function tokensOf(template: string) {
	let tokens = parsed.get(template)
	if (!tokens) parsed.set(template, (tokens = parse(template)))
	return tokens
}

/** Which team keys a phrase names, so that T is not called by its nickname twice. */
function teamKeys(tokens: Token[], keys = new Set<TeamKey>()) {
	for (const token of tokens) {
		if (token.type === 'team' || token.type === 'adjective') keys.add(token.team)
		else if (token.type === 'optional') teamKeys(token.tokens, keys)
		else if (token.type === 'number') {
			keys.add(token.team)
			teamKeys(token.singular, keys)
			teamKeys(token.plural, keys)
		} else if (token.type === 'player') teamKeys([...token.masculine, ...token.feminine], keys)
	}
	return keys
}

const keysOf = new Map<string, Set<TeamKey>>()

export type Values = Record<string, string | string[] | null | undefined>

export interface Scene {
	values: Values
	/** Whose sentence it is; absent when nobody knows. */
	team: Side | null
	women: boolean
}

export interface Choices {
	/** How to call a team here: `any` leaves the choice to the memory of the chronicle. */
	reference: (side: Side, want: 'any' | 'name' | 'nickname') => TeamRef | null
	/** One of the ways to say the same ("aos 23 minutos", "ao minuto 23"). */
	option: (name: string, options: string[]) => string
}

export interface Rendered {
	template: string
	text: string
	/** The values and teams that were actually said. */
	told: Set<string>
	refs: { side: Side; ref: TeamRef }[]
	/** The ways of saying the minute, the assist… that were drawn. */
	options: string[]
}

class Missing extends Error {}
const MISSING = new Missing()

const other = (side: Side): Side => (side === 'home' ? 'away' : 'home')
const sideOf = (letter: string, team: Side | null): Side | null =>
	letter === 'H' ? 'home' : letter === 'A' ? 'away' : team && (letter === 'T' ? team : other(team))

/** The phrase written out; null when it needs something this scene does not have. */
export function render(template: string, scene: Scene, choices: Choices): Rendered | null {
	const tokens = tokensOf(template)
	let keys = keysOf.get(template)
	if (!keys) keysOf.set(template, (keys = teamKeys(tokens)))
	const refs = new Map<TeamKey, TeamRef>()
	const said = new Map<TeamKey, Side>()
	const told = new Set<string>()
	const chosen = new Map<string, string>()
	const options: string[] = []

	const reference = (key: TeamKey): TeamRef => {
		const known = refs.get(key)
		if (known) return known
		const letter = key[0] as TeamLetter
		const side = sideOf(letter, scene.team)
		if (!side) throw MISSING
		const both = keys.has(letter) && keys.has(`${letter}a`)
		// One nickname per sentence is enough for the reader to know who is who.
		const nicknamed = [...refs.entries()].some(([other, ref]) => other[0] !== letter && ref.nickname && other.length === 1)
		const want = key[1] === 'n' ? 'name' : key[1] === 'a' ? 'nickname' : both || nicknamed ? 'name' : 'any'
		const ref = choices.reference(side, want)
		if (!ref) throw MISSING
		refs.set(key, ref)
		return ref
	}
	const value = (name: string) => {
		const already = chosen.get(name)
		if (already !== undefined) return already
		const given = scene.values[name]
		const text = Array.isArray(given) ? (given.length ? choices.option(name, given) : null) : given
		if (Array.isArray(given) && text) options.push(text)
		if (text === null || text === undefined || text === '') throw MISSING
		chosen.set(name, text)
		return text
	}
	const write = (list: Token[]): string => {
		let text = ''
		for (const token of list) {
			switch (token.type) {
				case 'text':
					text += token.text
					break
				case 'value':
					text += value(token.name)
					told.add(token.name)
					break
				case 'guard': {
					const given = scene.values[token.name]
					const present = given !== null && given !== undefined && given !== '' && (!Array.isArray(given) || given.length > 0)
					if (present !== token.present) throw MISSING
					if (present) told.add(token.name)
					break
				}
				case 'team': {
					const ref = reference(token.team)
					text += withArticle(token.preposition, ref.article, ref.text)
					said.set(token.team, sideOf(token.team[0], scene.team)!)
					told.add(token.team[0])
					break
				}
				case 'number':
					text += write(isPlural(reference(token.team).article) ? token.plural : token.singular)
					break
				case 'adjective': {
					const ref = reference(token.team)
					text += agree(token.adjective, ref.article, ref.text)
					break
				}
				case 'player':
					text += write(scene.women ? token.feminine : token.masculine)
					break
				case 'optional': {
					const before = new Set(told)
					try {
						text += write(token.tokens)
					} catch (error) {
						if (error !== MISSING) throw error
						told.clear()
						before.forEach((item) => told.add(item))
					}
				}
			}
		}
		return text
	}
	try {
		const text = sentenceCase(write(tokens).replace(/ {2,}/gu, ' ').trim())
		return { template, text, told, refs: [...said].map(([key, side]) => ({ side, ref: refs.get(key)! })), options }
	} catch (error) {
		if (error === MISSING) return null
		throw error
	}
}

/** A capital at the start and after every full stop inside the phrase. */
function sentenceCase(text: string) {
	return capitalize(text).replace(/([.!?…]\s+)(\p{Ll})/gu, (_whole, stop: string, letter: string) => stop + letter.toLocaleUpperCase('pt-PT'))
}
