import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { heard, setupOf } from './fixtures/narration'

const setup = setupOf('Benfica', 'Trubin, Otamendi, Aursnes, Pavlidis', 'FC Porto', 'Diogo Costa, Bednarek, Pepê, Samu')

/** Who is on top in the minute this was said, and how much, out of 100. */
function top(...said: string[]): number {
	const rows = said.map((text, at) => `[5:${String(5 + at * 5).padStart(2, '0')}] ${text}`)
	const { momentum } = analyseMatch(heard(['[0:00] Começa o jogo na Luz.', ...rows].join('\n')), setup, emptyCorrections())
	return Math.round(momentum[momentum.length - 1].value * 100)
}

describe('who is attacking', () => {
	it('is whoever has the ball near the goal', () => {
		expect(top('Cruza Aursnes.')).toBeGreaterThan(5)
		expect(top('Pepê na área, atenção.')).toBeLessThan(-5)
		expect(top('Aursnes cruza da direita.')).toBeGreaterThan(top('Aursnes no meio-campo.'))
	})

	it('is the team that is said to be on top', () => {
		expect(top('Carrega o Benfica.')).toBeGreaterThan(5)
		expect(top('O Porto está por cima do jogo.')).toBeLessThan(-5)
		expect(top('O Benfica recua muito.')).toBeLessThan(0)
	})

	it('is the other team when a defender gets the ball away', () => {
		expect(top('Corta Otamendi.')).toBeLessThan(0)
		expect(top('Bola na área do Porto.')).toBeGreaterThan(0)
	})

	it('is whoever had the ball just before, when nobody is named', () => {
		expect(top('Samu com a bola.', 'Perigo!')).toBeLessThan(top('Samu com a bola.'))
		expect(top('Pavlidis com a bola.', 'Perigo!')).toBeGreaterThan(top('Pavlidis com a bola.'))
	})

	it('is nobody while the ball is out of play, or when there is no danger', () => {
		expect(top('Cartão amarelo para Bednarek, entrada perigosa.')).toBe(0)
		expect(top('Boa noite a quem nos ouve nas comunidades.')).toBe(0)
		expect(top('Aursnes, sem perigo.')).toBe(top('Aursnes.'))
	})
})
