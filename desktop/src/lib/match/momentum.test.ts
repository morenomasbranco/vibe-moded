import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { liga } from './fixtures/liga'
import { heard, setupOf } from './fixtures/narration'
import type { MatchAnalysis, MatchCorrections, MatchPhase } from './types'

const setup = setupOf('Benfica', 'Trubin, Otamendi, Aursnes, Pavlidis', 'FC Porto', 'Diogo Costa, Bednarek, Pepê, Samu')
const read = (text: string, corrections: MatchCorrections = emptyCorrections()) => analyseMatch(heard(text), setup, corrections)
const at = ({ momentum }: MatchAnalysis, minute: number, phase: MatchPhase = 'first', added: number | null = null) =>
	momentum.find((point) => point.phase === phase && point.minute === minute && point.added === added)?.value

describe('the momentum of a match', () => {
	it('has a point for each minute, as far as the recording goes', () => {
		const match = read(`
[0:00] Começa o jogo na Luz.
[1:10] Joga Aursnes.
[2:10] Bola em Samu.
[4:20] Aursnes para Pavlidis.`)
		expect(match.momentum.map(({ minute }) => minute)).toEqual([1, 2, 3, 4, 5])
	})

	it('has none before the match, or when the minute is not known', () => {
		expect(read('[0:00] Boa noite, já se joga em todo o país.').momentum).toEqual([])
	})

	it('goes up with a goal of the home team and down with one of the visitors, and fades', () => {
		const match = read(`
[0:00] Começa o jogo na Luz.
[9:20] Remata Pavlidis, golo do Benfica!
[10:30] Joga Otamendi.
[14:10] Joga Otamendi.
[19:20] Remata Samu, golo do Porto!
[21:30] Joga Bednarek.`)
		expect(at(match, 10)).toBeGreaterThan(0.5)
		expect(at(match, 11)).toBeLessThan(at(match, 10)!)
		expect(at(match, 14)).toBeLessThan(0.2)
		expect(at(match, 20)).toBeLessThan(-0.5)
	})

	it('keeps added time to its own half, and leaves out what the recording skipped', () => {
		const set = { offsetMs: 20 * 60_000, phase: 'first' as const, minute: 44 }
		const match = read(
			`
[0:00] Começa o jogo na Luz.
[1:00] Joga Aursnes.
[20:00] Joga Aursnes.
[21:30] Dois minutos de compensação.
[22:40] Joga Samu.
[23:30] Apita o árbitro para o intervalo.
[38:00] Começa a segunda parte.
[39:10] Joga Samu.`,
			{ ...emptyCorrections(), clock: [set] },
		)
		const first = match.momentum.filter(({ phase }) => phase === 'first')
		expect(first.some(({ minute }) => minute > 5 && minute < 43)).toBe(false)
		expect(first[first.length - 1]).toMatchObject({ minute: 45 })
		expect(first[first.length - 1].added).toBeGreaterThan(0)
		expect(match.momentum.find(({ phase }) => phase === 'second')).toMatchObject({ minute: 46, added: null })
	})

	it('goes on through the added time of the second half, whatever is called "minute 90" by then', () => {
		const match = read(
			`
[0:00] Começa a segunda parte.
[20:10] Vinte minutos da segunda parte.
[44:20] Minuto 90, joga Aursnes.
[45:10] Sete minutos de compensação.
[46:20] Estamos nos 90 minutos, joga Pepê.
[48:20] Minuto 90, tudo empatado.
[49:20] 90 minutos, joga Samu.
[50:30] Remata Pavlidis, golo do Benfica!
[51:40] Joga Otamendi.
[52:20] Apita o árbitro para o final do jogo.`,
		)
		expect(match.events.find(({ kind }) => kind === 'goal')).toMatchObject({ minute: 90, added: 6, side: 'home' })
		expect(at(match, 90, 'second', 6)).toBeGreaterThan(0.5)
		expect(match.momentum[match.momentum.length - 1]).toMatchObject({ phase: 'second', minute: 90, added: 8 })
	})

	it('has every goal, also one in a minute the recording did not go through', () => {
		const text = `
[0:00] Começa o jogo na Luz.
[1:00] Joga Aursnes.
[2:10] Joga Otamendi.`
		const goal = read(text.replace('Joga Aursnes', 'Remata Samu, golo do Porto!')).events.find(({ kind }) => kind === 'goal')!
		const added = { ...goal, id: 'by-hand', minute: 23, manual: true as const }
		const match = read(text, { ...emptyCorrections(), added: [added, { ...added, id: 'before', minute: 1 }] })
		expect(match.momentum.map(({ minute }) => minute)).toEqual([1, 2, 3, 23])
		expect(at(match, 23)).toBeLessThan(-0.5)
	})

	it('follows what the user corrects', () => {
		const text = `
[0:00] Começa o jogo na Luz.
[9:20] Remata Pavlidis, golo do Benfica!
[10:30] Joga Otamendi.`
		const goal = read(text).events.find(({ kind }) => kind === 'goal')!
		const removed = read(text, { ...emptyCorrections(), removed: [goal.id] })
		expect(at(removed, 10)).toBeLessThan(at(read(text), 10)!)
		const changed = read(text, { ...emptyCorrections(), changed: { [goal.id]: { side: 'away' } } })
		expect(at(changed, 10)).toBeLessThan(0)
	})

	it('leans to whoever scored, or came close, through a whole match', () => {
		const match = analyseMatch(liga.lines, liga.setup, emptyCorrections())
		const goals = match.events.filter(({ kind, side }) => kind === 'goal' && side)
		expect(goals.length).toBeGreaterThan(1)
		for (const { phase, minute, added, side } of goals) expect(Math.sign(at(match, minute!, phase, added)!)).toBe(side === 'home' ? 1 : -1)
		expect(match.momentum.every(({ value }) => Math.abs(value) < 1)).toBe(true)
	})
})
