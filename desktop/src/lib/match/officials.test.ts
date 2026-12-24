/** Added: what the match sheet tells the rules: who sits on the bench, and who only blows the whistle. */
import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { writeChronicle } from './chronicle/write'
import { heard, inShort, setupOf } from './fixtures/narration'
import type { MatchOfficials, MatchSetup } from './types'

const teams = setupOf('Benfica', 'Trubin, Otamendi, Aursnes, Sudakov, Pavlidis', 'Sporting', 'Rui Silva, Hjulmand, Trincão, Luis Suárez')
const officials: MatchOfficials = { referee: 'João Pedro da Silva Pinheiro', assistant1: 'Bruno Jesus', var: 'Tiago Martins' }
const known: MatchSetup = { ...teams, home: { ...teams.home, bench: ['Franjo Ivanović'] }, officials }

function events(setup: MatchSetup, ...lines: string[]) {
	const text = ['[0:00] Começa o jogo!', ...lines.map((line, at) => `[10:${String(at * 5 + 2).padStart(2, '0')}] ${line}`)].join('\n')
	return analyseMatch(heard(text), setup, emptyCorrections())
		.events.slice(1)
		.map((event) => inShort(event).replace(/^\S+ /, ''))
}

describe('the match sheet in the analysis', () => {
	it('knows whose the substitutes are', () => {
		expect(events(teams, 'Golo de Ivanović!')[0]).not.toContain('home')
		expect(events(known, 'Golo de Ivanović!')[0]).toContain('goal home Franjo Ivanović')
	})

	it.each([
		'João Pinheiro puxa do cartão amarelo para Otamendi.',
		'João Pinheiro mostra o cartão amarelo a Otamendi.',
		'Pinheiro mostra o amarelo a Otamendi.',
	])('gives the card to the player: %s', (line) => expect(events(known, line)).toEqual(['yellowCard home Otamendi']))

	it('lets nobody of the officials score', () => {
		for (const event of events(known, 'João Pinheiro valida o golo do Benfica!', 'Grande penalidade para o Benfica, assinala João Pinheiro.')) {
			expect(event).not.toContain('Pinheiro')
		}
	})

	it('still knows a player with the surname of an official', () => {
		const setup = { ...known, away: { ...teams.away, players: [...teams.away.players, 'Chico Martins'] } }
		expect(events(setup, 'Golo do Sporting, marca Martins!')[0]).toContain('goal away Chico Martins')
	})

	it('names the referee in the chronicle, twice at most', () => {
		const lines = heard(
			'[0:00] Começa o jogo!\n[20:00] Cartão vermelho para Hjulmand!\n[60:00] Cartão vermelho para Trincão!\n[80:00] Golo do Benfica, marca Pavlidis!',
		)
		const told = Array.from({ length: 40 }, (_, seed) => {
			const analysis = analyseMatch(lines, known, emptyCorrections())
			const { paragraphs } = writeChronicle(analysis, known, { seed, rerolls: {} })
			return (
				paragraphs
					.map(({ text }) => text)
					.join(' ')
					.split('João Pinheiro').length - 1
			)
		})
		expect(Math.max(...told)).toBeGreaterThan(0)
		expect(Math.max(...told)).toBeLessThanOrEqual(2)
	})
})
