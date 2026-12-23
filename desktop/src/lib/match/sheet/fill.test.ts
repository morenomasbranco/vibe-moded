import { describe, expect, it } from 'vitest'
import { emptySetup } from '../session'
import type { MatchSetup } from '../types'
import { fillSetup, missingFields, sameSetup } from './fill'
import type { MatchSheet } from './read'

const nothing: MatchSheet = { home: null, away: null, lone: false, several: false, competition: null, stadium: null, officials: {} }
const benfica = { name: 'Benfica', players: ['Trubin'], bench: ['Soares'] }
const sporting = { name: 'Sporting', players: ['Israel'], bench: ['Kovacevic'] }
const last: MatchSetup = {
	home: { name: 'FC Porto', players: ['Diogo Costa'] },
	away: { name: 'Arouca', players: [] },
	competition: 'Taça',
	stadium: 'Estádio do Dragão',
	officials: { referee: 'Luís Godinho' },
}

describe('a sheet in the form', () => {
	it('leaves nothing of the match that was there', () => {
		const setup = fillSetup(last, { ...nothing, home: benfica, away: sporting })
		expect(setup).toEqual({ home: benfica, away: sporting, competition: '', stadium: '', officials: {} })
		expect(missingFields(setup)).toEqual(['competition', 'stadium', 'referee', 'assistants', 'fourth', 'var', 'avar'])
	})

	it('is the same however it was stored', () => {
		const { officials, stadium, ...rest } = last
		expect(sameSetup(last, { stadium, officials, ...rest, home: { players: rest.home.players, name: rest.home.name, bench: [] } })).toBe(true)
		expect(sameSetup(last, { ...last, officials: {} })).toBe(false)
	})

	it('asks for the competition when only the stage is known', () => {
		expect(missingFields({ ...last, competition: 'Final' })).toContain('competition')
		expect(missingFields({ ...last, competition: 'Final da Taça de Portugal' })).not.toContain('competition')
	})

	it('keeps what was written by hand about the same match', () => {
		const before = { ...emptySetup(), home: { name: 'SL Benfica', players: [] }, away: { name: 'Sporting CP', players: [] }, competition: 'Liga Portugal' }
		const setup = fillSetup(before, { ...nothing, home: benfica, away: sporting, officials: { var: 'Tiago Martins' } })
		expect(setup.competition).toBe('Liga Portugal')
		expect(setup.officials).toEqual({ var: 'Tiago Martins' })
		expect(setup.home.players).toEqual(['Trubin'])
	})

	it('adds the referees of another paper', () => {
		const setup = fillSetup(fillSetup(last, { ...nothing, home: benfica, away: sporting }), { ...nothing, officials: { referee: 'João Pinheiro' } })
		expect(setup.home).toEqual(benfica)
		expect(setup.officials).toEqual({ referee: 'João Pinheiro' })
	})

	it('puts two sheets of one team each on their sides', () => {
		const first = fillSetup(last, { ...nothing, home: benfica, lone: true })
		expect(first.home).toEqual(benfica)
		expect(first.away.name).toBe('')
		expect(first.stadium).toBe('')
		const both = fillSetup(first, { ...nothing, home: sporting, lone: true })
		expect([both.home, both.away]).toEqual([benfica, sporting])
	})

	it('gives a sheet of one team to the side that team is on', () => {
		const setup = fillSetup(
			{ ...emptySetup(), home: { name: 'Sporting', players: [] }, away: { name: 'Benfica', players: [] } },
			{ ...nothing, home: benfica, lone: true },
		)
		expect(setup.home).toEqual({ name: 'Sporting', players: [] })
		expect(setup.away).toEqual(benfica)
	})
})
