/**
 * Added: chooses the words. Every choice is a draw that depends only on the match's seed, the
 * paragraph and how many times it was asked for in other words, so what is written stays written
 * when more happens. What earlier paragraphs used is remembered, so nothing is said twice.
 */
import { plainName } from '../teams'
import type { Side } from '../types'
import { combine, hashText, shuffled } from './hash'
import { render, type Choices, type Rendered, type Scene, type TeamRef } from './template'

export interface TeamNames {
	name: TeamRef
	nicknames: TeamRef[]
	/** "visitantes", "anfitriões": of any team, and so only now and then. */
	generic: TeamRef[]
}

interface Told {
	stems: Set<string>
	first: string
	options: Set<string>
}

/** What the chronicle has already said, up to the paragraph being written. */
export class Memory {
	used = new Set<string>()
	recent: Told[] = []
	lastRef: Partial<Record<Side, TeamRef>> = {}
	/** Things said once per match: the ground, the attendance, the times the imagery was used. */
	counts: Record<string, number> = {}

	count(what: string) {
		return this.counts[what] ?? 0
	}
}

const COMMON = new Set(
	'minuto minutos sobre depois ainda quando entre antes mesmo mesma primeira primeiro segunda segundo parte para pelos pelas estava estavam foram tinha tinham havia numa como mais menos equipa jogo golo porque muito esteve desta deste jogada'.split(
		' ',
	),
)

/** The words of a text that a reader notices when they come again too soon. */
const SHORT_BUT_HEARD = new Set(['fim', 'zero', 'zeros', 'nulo', 'dono', 'mao', 'hora', 'hoje', 'casa', 'lado'])

function stemsOf(text: string, names: Set<string>) {
	const stems = new Set<string>()
	for (const word of plainName(text).split(' ')) {
		if ((word.length < 5 && !SHORT_BUT_HEARD.has(word)) || COMMON.has(word) || names.has(word) || /^\d/.test(word)) continue
		stems.add(word.slice(0, 5).replace(/^defes/u, 'defen'))
	}
	return stems
}

/** There is no other word for them. */
const UNAVOIDABLE = new Set(['guard', 'redes', 'baliz'])

/** The first two words: "Um golo…  Um golo…". */
const startOf = (text: string) => plainName(text).split(' ').slice(0, 2).join(' ')

const shared = (a: Set<string>, b: Set<string>) => {
	let count = 0
	for (const item of a) if (b.has(item)) count++
	return count
}

/** From this many words on a sentence is a long one, and one of those is enough for a paragraph. */
const LONG = 19

const isLong = (sentence: string) => sentence.split(' ').length >= LONG

/** "ao minuto 23" and "ao minuto 71" are the same turn of phrase. */
const shapeOf = (option: string) => option.replace(/\d+/gu, '#')

export interface PickOptions {
	/** What the phrase has to say, of the values the scene has. */
	must?: string[]
	/** What was said already and would be repeated. */
	not?: string[]
	/** Rather a phrase that sounds like something just said than none. */
	insist?: boolean
	/** Refers back to something told before: here its words are welcome again. */
	recalls?: boolean
	/** "Do outro lado, ": goes before the phrase, whatever it is. */
	prefix?: string
	accept?: (rendered: Rendered) => boolean
	/** Which phrases may be used at all, for a prefix that asks for a certain subject. */
	only?: (template: string) => boolean
}

/** "Na outra baliza, acertou na baliza". */
function echoes(prefix: string, template: string) {
	const words = new Set(plainName(template.replace(/\{[^}]*\}/gu, ' ')).split(' '))
	return plainName(prefix)
		.split(' ')
		.some((word) => word.length > 3 && words.has(word))
}

/** "O ferro negou…" → "o ferro negou…", to go after "Do outro lado, ". Slots and "VAR" stay. */
function lowerStart(template: string) {
	return template.replace(
		/^((?:\{[?!]\w+\})*)(<?)(\p{Lu})(?!AR\b)([^|>]*\|)?(\p{Lu})?/u,
		(whole, guards: string, open: string, letter: string, middle?: string, second?: string) => {
			if (!open) return guards + letter.toLocaleLowerCase('pt-PT') + whole.slice(guards.length + 1)
			return `${guards}<${letter.toLocaleLowerCase('pt-PT')}${middle ?? ''}${(second ?? '').toLocaleLowerCase('pt-PT')}`
		},
	)
}

/** One paragraph being written. Nothing reaches the memory until `finish`. */
export class Draft {
	/** Words to leave free for what comes last and cannot be left out. */
	reserved = 0
	private readonly picked: Rendered[] = []
	/** What ties each of them to the one before, when the two make one sentence. */
	private readonly joints: string[] = []
	private readonly options = new Set<string>()
	private readonly marks: string[] = []
	private readonly key: number
	private readonly names: Set<string>
	private refs: Partial<Record<Side, TeamRef>>
	/** The teams this paragraph has already named: the second time asks for another word. */
	private readonly named = new Set<Side>()

	constructor(
		private readonly memory: Memory,
		private readonly teams: Record<Side, TeamNames>,
		seed: number,
		id: string,
		roll: number,
		/** Phrases of the earlier versions of this paragraph, which the user did not want. */
		private readonly rejected: Set<string>,
	) {
		this.key = combine(combine(seed, hashText(id)), roll)
		this.refs = { ...memory.lastRef }
		this.names = new Set(
			[...Object.values(teams)].flatMap((team) => [team.name, ...team.nicknames, ...team.generic]).flatMap((ref) => plainName(ref.text).split(' ')),
		)
	}

	get text() {
		return this.picked.reduce((before, { text }, at) => {
			const joint = this.joints[at]
			if (!before) return text
			return joint ? before.slice(0, -1) + joint + text[0].toLocaleLowerCase('pt-PT') + text.slice(1) : `${before} ${text}`
		}, '')
	}

	get words() {
		return this.text.split(/\s+/u).filter(Boolean).length
	}

	/** The last thing said, when another can still be tied to it: a plain sentence, not made of two already. */
	get loose() {
		const text = this.picked[this.picked.length - 1]?.text
		return text && !this.joints[this.picked.length - 1] && /^[^.:;?…]+\.$/u.test(text) && !isLong(text) ? text : null
	}

	get length() {
		return this.picked.length
	}

	/** A number from 0 to 99 for this paragraph and purpose: for "one time in three". */
	chance(purpose: string) {
		return combine(this.key, hashText(purpose)) % 100
	}

	/** The options in this paragraph's own order. */
	order<T>(items: readonly T[], purpose: string, text: (item: T) => string) {
		return shuffled(items, combine(this.key, hashText(purpose)), text)
	}

	private choices(slot: string): Choices {
		const recentOptions = this.memory.recent.slice(-3)
		return {
			option: (name, options) => {
				const inOrder = this.order(options, `${slot}:${name}`, (option) => shapeOf(option))
				// Correct, and heavy: the plain ways to give the minute go first, most of the time.
				const heavy = (option: string) => option.startsWith('à passagem') && this.chance(`${slot}:heavy`) < 70
				const ordered = [...inOrder.filter((option) => !heavy(option)), ...inOrder.filter(heavy)]
				const fresh = (option: string) => !this.options.has(shapeOf(option)) && !recentOptions.some((told) => told.options.has(shapeOf(option)))
				return (
					(name === 'min' ? ordered.filter((option) => !heavy(option)).find(fresh) : ordered.find(fresh)) ??
					ordered.find((option) => !this.options.has(shapeOf(option))) ??
					ordered[0]
				)
			},
			reference: (side, want) => {
				const { name, nicknames: own, generic } = this.teams[side]
				const nicknames = generic.length && (own.length === 0 || this.chance(`${slot}:${side}:generic`) < (own.length === 1 ? 45 : 25)) ? generic : own
				if (want === 'name') return name
				const last = this.refs[side]
				const ordered = this.order(nicknames, `${slot}:${side}`, (ref) => ref.text)
				const nickname = ordered.find((ref) => ref.text !== last?.text) ?? ordered[0] ?? null
				if (want === 'nickname') return nickname
				if (!nickname || !last) return name
				return this.chance(`${slot}:${side}:name`) < (last.nickname ? 75 : this.named.has(side) ? 10 : 35) ? name : nickname
			},
		}
	}

	private cost(rendered: Rendered, recalls: boolean) {
		const stems = stemsOf(rendered.text, this.names)
		let cost = 0
		for (const earlier of this.picked)
			cost += 2 * shared(stems, stemsOf(earlier.text, this.names)) + (startOf(earlier.text) === startOf(rendered.text) ? 3 : 0)
		if (isLong(rendered.text) && this.text.split(/(?<=[.?…]) /u).some(isLong)) cost += 2
		for (const word of UNAVOIDABLE) stems.delete(word)
		if (!recalls) this.memory.recent.slice(-3).forEach((told, at, list) => (cost += (at === list.length - 1 ? 1 : 0.5) * shared(stems, told.stems)))
		if (this.picked.length === 0) {
			const first = plainName(rendered.text).split(' ')[0]
			this.memory.recent.slice(-2).forEach((told) => (cost += told.first === first ? 1.5 : 0))
		}
		return cost
	}

	/** The first phrase of the bank, in this paragraph's own order, that fits and does not echo. */
	pick(
		bank: readonly string[],
		scene: Scene,
		slot: string,
		{ must = [], not = [], insist = true, prefix = '', recalls = false, accept, only }: PickOptions = {},
	): Rendered | null {
		const linked = prefix ? { ...scene, values: { ...scene.values, linked: 'sim' } } : scene
		const taken = new Set(this.picked.map(({ template }) => template))
		const needed = must.filter((name) => {
			const value = scene.values[name]
			return name === 'T' ? scene.team !== null : value !== null && value !== undefined && value.length > 0
		})
		for (const allowRejected of [false, true]) {
			let best: { rendered: Rendered; cost: number } | null = null
			for (const template of this.order(bank, slot, (text) => text)) {
				if (taken.has(template) || this.memory.used.has(template)) continue
				if (this.rejected.has(template) !== allowRejected) continue
				if ((prefix && echoes(prefix, template)) || (only && !only(template))) continue
				const rendered = render(prefix ? prefix + lowerStart(template) : template, linked, this.choices(slot))
				if (!rendered) continue
				if (needed.some((name) => !rendered.told.has(name)) || not.some((name) => rendered.told.has(name))) continue
				if (accept && !accept(rendered)) continue
				const cost = this.cost(rendered, recalls)
				rendered.template = template
				if (cost <= 1) return rendered
				if (!best || cost < best.cost) best = { rendered, cost }
			}
			if (best && (insist || best.cost <= 3)) return best.rendered
			if (this.rejected.size === 0) break
		}
		return null
	}

	/** One of these openings of a sentence, unless they were all heard lately. */
	connector(options: string[], slot: string) {
		const recent = this.memory.recent.slice(-3)
		return (
			this.order(options, slot, (option) => option).find((option) => !this.options.has(option) && !recent.some((told) => told.options.has(option))) ?? ''
		)
	}

	heard(connector: string) {
		if (connector) this.options.add(connector)
	}

	/** Counts something that may only be said so many times in a match. */
	mark(what: string) {
		this.marks.push(what)
	}

	add(rendered: Rendered | null, joint = '') {
		if (!rendered) return false
		this.picked.push(rendered)
		this.joints.push(joint)
		for (const { side, ref } of rendered.refs) {
			this.refs[side] = ref
			this.named.add(side)
		}
		for (const option of rendered.options) this.options.add(shapeOf(option))
		return true
	}

	dropLast() {
		this.picked.pop()
		this.joints.pop()
	}

	get templates() {
		return this.picked.map(({ template }) => template)
	}

	finish(memory: Memory) {
		for (const template of this.templates) memory.used.add(template)
		for (const mark of this.marks) memory.counts[mark] = memory.count(mark) + 1
		for (const { told } of this.picked) for (const name of told) memory.counts[name] = memory.count(name) + 1
		memory.lastRef = this.refs
		memory.recent = [
			...memory.recent.slice(-3),
			{ stems: stemsOf(this.text, this.names), first: plainName(this.text).split(' ')[0] ?? '', options: this.options },
		]
	}
}
