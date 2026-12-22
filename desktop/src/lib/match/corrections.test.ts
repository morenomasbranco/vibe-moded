/** Added: what the user corrects, and what the match looks like after it. */
import { describe, expect, it } from 'vitest'
import { analyseMatch, emptyCorrections } from './analyse'
import { heard, setupOf } from './fixtures/narration'
import type { MatchCorrections, MatchEvent } from './types'

const setup = setupOf('Benfica', 'Trubin, Otamendi, Pavlidis, Schjelderup, Sudakov', 'Sporting', 'Rui Silva, Trincão, Luis Suárez, Hjulmand, Morita')

const manual = (event: Partial<MatchEvent> & Pick<MatchEvent, 'id' | 'kind'>): MatchEvent => ({
	side: null,
	phase: 'first',
	minute: null,
	added: null,
	offsetMs: 0,
	player: null,
	otherPlayer: null,
	quote: '',
	manual: true,
	...event,
})

function analyse(text: string, corrections: Partial<MatchCorrections> = {}) {
	return analyseMatch(heard(text), setup, { ...emptyCorrections(), ...corrections })
}

describe('where an event of the user goes', () => {
	it('keeps the moment it was pressed when the clock agrees with its minute', () => {
		const { events } = analyse('[0:12] Remate de Pavlidis, por cima!\n[0:20] Canto para o Benfica.', {
			clock: [{ offsetMs: 0, phase: 'first', minute: 1 }],
			added: [manual({ id: 'manual-1', kind: 'kickoff', minute: 1, offsetMs: 0 })],
		})
		expect(events.map((event) => event.kind)).toEqual(['kickoff', 'shot', 'corner'])
	})

	it('goes to its minute when it was pressed later', () => {
		const { events } = analyse('[0:00] Começa o jogo!\n[10:00] Canto para o Benfica.\n[20:00] Canto para o Sporting.', {
			added: [manual({ id: 'manual-1', kind: 'goal', side: 'home', minute: 15, offsetMs: 21 * 60_000 })],
		})
		expect(events.map((event) => event.kind)).toEqual(['kickoff', 'corner', 'goal', 'corner'])
	})
})
