import { beforeEach, describe, expect, it, vi } from 'vitest'

const config = vi.hoisted(() => new Map<string, unknown>())
vi.mock('~/lib/config-store', () => ({
	readConfig: (key: string, fallback: unknown) => config.get(key) ?? fallback,
	writeConfig: (key: string, value: unknown) => void config.set(key, value),
}))

import type { MatchSetup } from '../types'
import { completeSetup, remember, spellNames } from './known'

const match = (home: string, away: string, more: Partial<MatchSetup> = {}): MatchSetup => ({
	home: { name: home, players: [] },
	away: { name: away, players: [] },
	competition: 'Liga Portugal 2 Meu Super',
	stadium: '',
	...more,
})

beforeEach(() => config.clear())

describe('what the prints do not say', () => {
	it('is the usual ground of the home team, and nothing for a club that is not known', () => {
		expect(completeSetup(match('UD Leiria', 'Leixões'))).toMatchObject({ setup: { stadium: 'Estádio Dr. Magalhães Pessoa' }, guesses: ['stadium'] })
		expect(completeSetup(match('Clube da Rua', 'Leixões'))).toMatchObject({ setup: { stadium: '' }, guesses: [] })
	})

	it('is never put in place of what is there, nor on the ground of a final', () => {
		expect(completeSetup(match('UD Leiria', 'Leixões', { stadium: 'Estádio do Mar' }))).toMatchObject({ setup: { stadium: 'Estádio do Mar' }, guesses: [] })
		expect(completeSetup(match('Benfica', 'Sporting', { competition: 'Taça de Portugal, Final' })).guesses).toEqual([])
	})

	it('comes from the last match of each team, wherever it played', () => {
		remember({
			...match('Lusitânia de Lourosa', 'UD Leiria', { stadium: 'Estádio do Lusitânia' }),
			home: { name: 'Lusitânia de Lourosa', players: [], coach: 'Pedro Miguel' },
			away: { name: 'UD Leiria', players: [], coach: 'Fábio Pereira' },
		})
		const { setup, guesses } = completeSetup(match('União de Leiria', 'Lusitânia de Lourosa'))
		// Leiria's ground is not the one where it played away.
		expect([setup.stadium, setup.home.coach, setup.away.coach]).toEqual(['Estádio Dr. Magalhães Pessoa', 'Fábio Pereira', 'Pedro Miguel'])
		expect(guesses).toEqual(['stadium', 'home', 'away'])
		expect(completeSetup(match('Lusitânia de Lourosa', 'Vizela')).setup.stadium).toBe('Estádio do Lusitânia')
	})
})

describe('a name that was hard to read', () => {
	it('is written as in other matches, and no longer in doubt', () => {
		remember({ ...match('UD Leiria', 'Vizela', { officials: { referee: 'Vítor Ferreira' } }), home: { name: 'UD Leiria', players: ['Vítor Baró'] } })
		const read = {
			...match('UD Leiria', 'Leixões', { officials: { referee: 'Vitor Ferreira' } }),
			home: { name: 'UD Leiria', players: ['Vitor Baró', 'Luis Rocha', 'Vitor Baro'] },
		}
		const { setup, doubtful } = spellNames(read, ['Vitor Baró', 'Luis Rocha', 'Vitor Ferreira'])
		expect(setup.home.players).toEqual(['Vítor Baró', 'Luis Rocha', 'Vitor Baro'])
		expect(setup.officials?.referee).toBe('Vítor Ferreira')
		expect(doubtful).toEqual(['Luis Rocha'])
	})
})
