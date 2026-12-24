import { describe, expect, it } from 'vitest'
import { matchColours } from './colours'
import { teamProfile } from './teams'
import { COLOURS } from './teams/colours'

describe('the colours of a match', () => {
	it('are the ones the teams play in', () => {
		expect(matchColours('SL Benfica', 'FC Porto')).toEqual({ home: 'red', away: 'blue' })
		expect(matchColours('Sporting CP', 'Benfica B')).toEqual({ home: 'green', away: 'red' })
		expect(matchColours('Sporting da Covilhã', 'V. Guimarães')).toEqual({ home: 'green', away: 'plain' })
	})

	it('change for the visitors when the two could be mixed up', () => {
		expect(matchColours('Benfica', 'SC Braga')).toEqual({ home: 'red', away: 'plain' })
		expect(matchColours('Sporting', 'Estoril')).toEqual({ home: 'green', away: 'blue' })
		expect(matchColours('Boavista', 'Vitória SC')).toEqual({ home: 'plain', away: 'blue' })
	})

	it('are never the same for teams it does not know', () => {
		expect(matchColours('', '')).toEqual({ home: 'red', away: 'blue' })
		expect(matchColours('Os Vizinhos', 'Benfica')).toEqual({ home: 'blue', away: 'red' })
		expect(matchColours('FC Porto', 'Os Vizinhos')).toEqual({ home: 'blue', away: 'red' })
	})

	it('are written down for teams that exist, once each', () => {
		const teams = COLOURS.flatMap(([, names]) => names.split(', '))
		expect(teams.filter((name) => !teamProfile(name).known || teamProfile(name).name !== name)).toEqual([])
		expect(teams.filter((name, at) => teams.indexOf(name) !== at)).toEqual([])
	})
})
