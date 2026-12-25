import { describe, expect, it } from 'vitest'
import type { Chronicle, MatchEvent, MatchSetup } from '../types'
import { analysisOf, MatchBuilder, randomMatch, setupOf } from './fixtures'
import { faultsOf, sentencesOf, wordsOf } from './proofread'
import { chronicleText } from './text'
import { voiceOf, writeChronicle } from './write'

const LIGA = setupOf('Benfica', 'Sporting', 'Liga Portugal, 14.ª jornada')
const write = (events: MatchEvent[], setup: MatchSetup = LIGA, seed = 7, rerolls: Record<string, number> = {}) =>
	writeChronicle(analysisOf(events), setup, { seed, rerolls })
const all = (chronicle: Chronicle) => [chronicle.title, chronicle.lead, ...chronicle.paragraphs.map(({ text }) => text)].join('\n')
const byId = ({ paragraphs }: Chronicle, id: string) => paragraphs.find((paragraph) => paragraph.id === id)?.text ?? ''

/** A match with a bit of everything. */
const match = () =>
	new MatchBuilder()
		.kickoff()
		.shot(6, 'home', 'Pavlidis', 'saved', { otherPlayer: 'Rui Silva' })
		.shot(12, 'away', 'Trincão', 'post')
		.goal(23, 'home', 'Pavlidis', { otherPlayer: 'Di María', manner: 'header' })
		.on(31, 'yellowCard', 'away', 'Hjulmand')
		.on(39, 'chance', 'away', 'Pote')
		.halftime()
		.secondHalf()
		.on(55, 'redCard', 'home', 'Otamendi', { secondYellow: true })
		.goal(70, 'away', 'Trincão', { manner: 'longRange' })
		.shot(80, 'home', 'Pavlidis', 'wide')
		.goal('90+3', 'away', 'Pote', { otherPlayer: 'Trincão' })
		.fulltime().events

describe('writeChronicle', () => {
	it('writes clean Portuguese for any match and any seed', () => {
		const faults: string[] = []
		for (let seed = 1; seed <= 600; seed++) {
			const { setup, analysis } = randomMatch(seed)
			const { title, lead, paragraphs } = writeChronicle(analysis, setup, { seed: seed * 7919, rerolls: {} })
			const note = (found: string[]) => faults.push(...found.map((fault) => `[${seed}] ${fault}`))
			note(faultsOf(title, { title: true }))
			if (wordsOf(title) > 14) note([`long title: ${title}`])
			if (lead) note(faultsOf(lead))
			for (const { text } of paragraphs) {
				note(faultsOf(text))
				if (wordsOf(text) > 62) note([`long paragraph (${wordsOf(text)}): ${text}`])
				if (sentencesOf(text).length > 6) note([`too many sentences: ${text}`])
			}
			const ids = paragraphs.map(({ id }) => id)
			if (new Set(ids).size !== ids.length) note(['an id twice'])
			// Two shots in the same words, minute apart, would be the first thing a reader sees.
			const said = paragraphs.flatMap(({ text }) => sentencesOf(text)).filter((sentence) => wordsOf(sentence) > 4)
			const twice = said.filter((sentence, at) => said.indexOf(sentence) !== at)
			if (twice.length) note([`said twice: ${twice[0]}`])
		}
		expect(faults.slice(0, 20)).toEqual([])
	})

	it('mixes short sentences with longer ones', () => {
		const lengths: number[] = []
		let tied = 0
		for (let seed = 1; seed <= 200; seed++) {
			const { setup, analysis } = randomMatch(seed)
			for (const { text } of writeChronicle(analysis, setup, { seed, rerolls: {} }).paragraphs) {
				const sentences = sentencesOf(text)
				lengths.push(...sentences.map(wordsOf))
				tied += sentences.filter((sentence) => /, e, |; (?:do|na|em|pouco|logo|mais|já) |, enquanto, /u.test(sentence)).length
			}
		}
		const share = (from: number, to: number) => lengths.filter((length) => length >= from && length <= to).length / lengths.length
		expect(share(1, 12)).toBeGreaterThan(0.45)
		expect(share(18, 40)).toBeGreaterThan(0.1)
		expect(share(18, 40)).toBeLessThan(0.3)
		expect(Math.max(...lengths)).toBeLessThanOrEqual(40)
		expect(tied).toBeGreaterThan(20)
	})

	it('does not touch what is written when more happens', () => {
		const changed: string[] = []
		for (let seed = 1; seed <= 60; seed++) {
			const { setup, analysis } = randomMatch(seed, { events: 26 })
			// What the VAR takes back and a new figure for the crowd do change what was told.
			const events = analysis.events.filter(({ kind, decision }) => decision !== 'overturned' && kind !== 'attendance')
			let before: Chronicle | null = null
			for (let count = 1; count <= events.length; count++) {
				const now = writeChronicle(analysisOf(events.slice(0, count)), setup, { seed, rerolls: {} })
				for (const { id, text, open } of before?.paragraphs ?? []) {
					if (!open && byId(now, id) !== text) changed.push(`[${seed}, ${count}: ${events[count - 1].kind}] «${text}» → «${byId(now, id)}»`)
				}
				before = now
			}
		}
		expect(changed.slice(0, 10)).toEqual([])
	})

	it('is the same every time, and different for every seed', () => {
		const events = match()
		expect(write(events)).toEqual(write(events))
		const texts = Array.from({ length: 40 }, (_, seed) => write(events, LIGA, seed + 1))
		expect(new Set(texts.map(all)).size).toBe(40)
		expect(new Set(texts.map(({ title }) => title)).size).toBeGreaterThan(8)
		expect(new Set(texts.map((one) => byId(one, 'opening'))).size).toBeGreaterThan(30)
		expect(new Set(Array.from({ length: 200 }, (_, seed) => voiceOf(seed).name)).size).toBeGreaterThanOrEqual(8)
	})

	it('says it in other words when asked, and only there', () => {
		const events = match()
		const first = write(events)
		for (const { id, text } of first.paragraphs) {
			const versions = [text]
			for (let rolls = 1; rolls <= 3; rolls++) versions.push(byId(write(events, LIGA, 7, { [id]: rolls }), id))
			expect(new Set(versions).size, id).toBe(4)
		}
		const other = write(events, LIGA, 7, { 'goal-3': 1 })
		expect(byId(other, 'opening')).toBe(byId(first, 'opening'))
		expect(write(events, LIGA, 7, { title: 1 }).title).not.toBe(first.title)
		expect(write(events, LIGA, 7, { lead: 1 }).lead).not.toBe(first.lead)
	})

	it('is quick', () => {
		const { setup, analysis } = randomMatch(5, { events: 60 })
		writeChronicle(analysis, setup, { seed: 1, rerolls: {} })
		const start = performance.now()
		for (let seed = 0; seed < 20; seed++) writeChronicle(analysis, setup, { seed, rerolls: {} })
		expect((performance.now() - start) / 20).toBeLessThan(20)
	})
})

describe('what the chronicle knows', () => {
	it('gives every goal its scorer, its minute and its score', () => {
		for (let seed = 1; seed <= 80; seed++) {
			const chronicle = write(match(), LIGA, seed)
			const [first, second, third] = chronicle.paragraphs.filter(({ id }) => id.startsWith('goal-')).map(({ text }) => text)
			expect(first).toMatch(/Pavlidis/u)
			expect(first).toMatch(/Di María/u)
			expect(first).toMatch(/23/u)
			expect(second).toMatch(/Trincão/u)
			expect(third).toMatch(/Pote/u)
			expect(chronicle.lead).toMatch(/1-2/u)
			expect(byId(chronicle, 'fulltime')).toMatch(/1-2/u)
			expect(byId(chronicle, 'halftime')).toMatch(/1-0|um golo/u)
		}
	})

	it('works from the first whistle on', () => {
		const chronicle = write(new MatchBuilder().kickoff().events)
		expect(chronicle.title).not.toBe('')
		expect(chronicle.lead).not.toBeNull()
		expect(chronicle.paragraphs.map(({ id }) => id)).toEqual(['opening'])
		expect(write([]).paragraphs).toEqual([])
		expect(write([]).title).toBe('Benfica – Sporting')
		expect(write([], setupOf('', '')).title).toBe('Crónica do jogo')
	})

	it('works for a recording that began in the second half, and with no final whistle', () => {
		const match = new MatchBuilder().in('second').shot(52, 'home', 'Pavlidis', 'saved')
		match.goal(58, 'home', 'Pavlidis', { score: { home: 2, away: 1 } })
		const ids = write(match.events).paragraphs.map(({ id }) => id)
		expect(ids).not.toContain('halftime')
		expect(ids).not.toContain('fulltime')
		const chronicle = write(match.events)
		expect(byId(chronicle, 'opening')).toMatch(/1-1/u)
		expect(all(chronicle)).toMatch(/2-1/u)
		expect(all(chronicle)).not.toMatch(/nulo|primeiro golo/u)
	})

	it('leaves out what is not certain or not settled', () => {
		const events = new MatchBuilder()
			.kickoff()
			.shot(10, 'home', 'Kökçü', 'saved', { uncertain: true })
			.shot(14, 'home', 'Aursnes', 'post', { provisional: true })
			.goal(20, null, 'Barreiro')
			.goal(30, 'away', 'Pote', { provisional: true })
			.shot(33, 'home', 'Bah', 'post').events
		const text = all(write(events))
		expect(text).toMatch(/Bah/u)
		expect(text).not.toMatch(/Kökçü|Aursnes|Barreiro|Pote/u)
	})

	it('invents neither distance, nor crowd, nor who was better', () => {
		const events = new MatchBuilder().kickoff().goal(20, 'home', 'Pavlidis').halftime().secondHalf().goal(70, 'home', 'Pavlidis').fulltime().events
		for (let seed = 1; seed <= 60; seed++) {
			const text = all(write(events, setupOf('Benfica', 'Sporting'), seed))
			expect(text).not.toMatch(/de fora da área|de longe|cabeça|assistência|bancadas|espetadores|rematou mais|chuva|frio|calor/u)
		}
	})

	it('tells the crowd once, with the last figure that was heard', () => {
		const events = new MatchBuilder()
			.kickoff()
			.shot(5, 'home', 'Pavlidis', 'saved')
			.on(10, 'attendance', null, null, { count: 50000 })
			.shot(40, 'away', 'Pote', 'saved')
			.halftime()
			.secondHalf()
			.shot(70, 'home', 'Bah', 'wide')
			.on(75, 'attendance', null, null, { count: 58214 })
			.fulltime().events
		const text = all(write(events))
		expect(text.match(/espetadores/gu)).toHaveLength(1)
		expect(text).toMatch(/58\u00a0214 espetadores/u)
	})

	it('tells a goal taken back by the VAR once', () => {
		const events = new MatchBuilder()
			.kickoff()
			.on(20, 'disallowedGoal', 'home', 'Pavlidis')
			.on(22, 'var', 'home', null, { decision: 'overturned' })
			.halftime().events
		const chronicle = write(events)
		const told = chronicle.paragraphs.filter(({ text }) => /VAR|anulad/u.test(text))
		expect(told).toHaveLength(1)
		expect(told[0].text).toMatch(/Pavlidis/u)
		expect(chronicle.title).not.toMatch(/na frente|vantagem/iu)
	})

	it('knows a comeback, a hat-trick and a shootout when it sees them', () => {
		const comeback = all(write(match()))
		expect(comeback).toMatch(/reviravolta|cambalhota|volta|virou|perder|perdia|desvantagem|último/iu)
		const three = new MatchBuilder().kickoff().goal(5, 'home', 'Pavlidis').goal(25, 'home', 'Pavlidis').goal(60, 'home', 'Pavlidis').fulltime().events
		expect(byId(write(three), three[3].id)).toMatch(/hat-trick|três|terceiro/iu)
		expect(write(three).lead).toMatch(/um hat-trick de Pavlidis/u)
		const kicks = new MatchBuilder().kickoff().goal(10, 'home', 'Pavlidis').goal(50, 'away', 'Pote').extraTime().shootout()
		for (let kick = 0; kick < 5; kick++) {
			kicks.goal(null, 'home', null)
			if (kick < 3) kicks.goal(null, 'away', null)
			else kicks.on(null, 'penaltyMissed', 'away', 'Trincão')
		}
		const shootout = write(kicks.fulltime().events)
		expect(shootout.lead).toMatch(/desempate por grandes penalidades \(5-3\)/u)
		expect(shootout.lead).toMatch(/empate a um/u)
	})

	it('goes to the clipboard as plain text', () => {
		const chronicle = write(match())
		const text = chronicleText(chronicle)
		expect(text.startsWith(`${chronicle.title}\n\n${chronicle.lead}`)).toBe(true)
		expect(text.split('\n\n')).toHaveLength(chronicle.paragraphs.length + 2)
	})
})
