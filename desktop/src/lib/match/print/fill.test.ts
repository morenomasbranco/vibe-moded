import { describe, expect, it } from 'vitest'
import { emptySetup } from '../session'
import { fillSetup, inOrder, missingFields, sameSetup } from './fill'
import { LIVE, linesOf, PAGE } from './fixtures/prints'
import { readPrint, type Print } from './read'

const live = readPrint(linesOf(LIVE))!
const page = readPrint(linesOf(PAGE))!
const ground: Print = {
	...page,
	home: { ...page.home!, name: 'Lusitânia Lourosa' },
	away: { ...page.away!, name: 'U. Leiria', coach: 'Fábio Pereira' },
	stadium: 'Estádio do Lusitânia',
}

describe('prints in the form', () => {
	it('complete each other', () => {
		const setup = fillSetup(fillSetup(emptySetup(), live)!, ground)!
		expect(setup.home.players).toHaveLength(11)
		expect(setup.home.bench).toHaveLength(12)
		expect([setup.stadium, setup.competition, setup.away.coach, setup.officials?.fourth]).toEqual([
			'Estádio do Lusitânia',
			'Liga Portugal 2 Meu Super, 16.ª jornada',
			'Fábio Pereira',
			'Carla Pinhão',
		])
		expect(missingFields(setup)).toEqual(['coaches'])
		// The first one again does not take the round away.
		expect(
			sameSetup(fillSetup(setup, live)!, { ...setup, home: { ...setup.home, name: 'Lusitânia de Lourosa' }, away: { ...setup.away, name: 'UD Leiria' } }),
		).toBe(true)
	})

	it('of another match start over only with its line-ups', () => {
		const setup = fillSetup(emptySetup(), live)!
		expect(fillSetup(setup, page)).toBeNull()
		const vizela = fillSetup(emptySetup(), page)!
		const next = fillSetup({ ...vizela, officials: { referee: 'João Pinheiro' } }, live)!
		expect([next.home.name, next.stadium, next.officials?.referee]).toEqual(['Lusitânia de Lourosa', '', 'Iancu Vasilica'])
	})

	it('are taken with the line-ups first', () => {
		expect(inOrder([{ print: page }, { print: { ...page, home: null, away: null } }, { print: live }]).map(({ print }) => print.home?.name)).toEqual([
			'Lusitânia de Lourosa',
			'FC Vizela',
			undefined,
		])
	})
})
