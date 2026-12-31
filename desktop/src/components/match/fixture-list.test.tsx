// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '~/components/ui/tooltip'
import { loadFixtures } from '~/lib/match/fixtures/site'
import { emptySetup } from '~/lib/match/session'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import FixtureList from './fixture-list'
import MatchSetupForm from './match-setup-form'

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }))
vi.mock('@tauri-apps/plugin-fs', () => ({ readFile: vi.fn() }))
vi.mock('@tauri-apps/api/core', () => ({ invoke }))

const DAY = 24 * 3600e3
// Midday, for "in an hour" to be today whatever the time of the test.
const now = new Date(2027, 0, 2, 12).getTime()
const match = (h: string, a: string, comp: string | null, inicio: number, pais: string | null = 'pt') => ({
	id: `${h}${a}`,
	h,
	a,
	comp,
	mod: 'futebol',
	pais,
	inicio,
})
const MATCHES = [
	match('Felgueiras', 'Estrela', 'Taça de Portugal', now + 3600e3),
	match('Sporting', 'Santa Clara', 'Liga Portugal', now + 2 * 3600e3),
	match('Vizela', 'Leixões', 'Liga Portugal 2', now + 2 * DAY),
]

let matches: () => Promise<unknown>
let facts: () => Promise<unknown>
let setup: MatchSetup
let change: (setup: MatchSetup) => void
function Tab({ initial }: { initial: MatchSetup }) {
	const [value, setValue] = useState(initial)
	setup = value
	change = setValue
	return (
		<TooltipProvider>
			<FixtureList setup={value} />
			<MatchSetupForm setup={value} onChange={setValue} />
		</TooltipProvider>
	)
}

const settle = () => act(() => vi.advanceTimersByTimeAsync(20))
const show = async (initial = emptySetup()) => {
	render(<Tab initial={initial} />)
	await act(() => loadFixtures(true))
}
const pick = async (name: string) => {
	fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }))
	await settle()
}
const note = () => screen.getByRole('status').textContent
const ground = (stadium: string) => ({ dados: [{ texto: `Palco do jogo: ${stadium} (Cidade).`, fonte: 'ESPN' }] })

beforeEach(() => {
	vi.useFakeTimers({ now })
	matches = () => Promise.resolve(MATCHES)
	facts = () => Promise.resolve({ dados: [] })
	invoke.mockReset()
	invoke.mockImplementation((command: string) => (command === 'upcoming_matches' ? matches() : command === 'match_facts' ? facts() : Promise.resolve(null)))
})
afterEach(() => {
	cleanup()
	vi.useRealTimers()
})

describe('the matches to come', () => {
	it('show those of today, by competition, and the other days at hand', async () => {
		await show()
		expect(screen.getByText('Taça de Portugal')).toBeTruthy()
		expect(screen.getByText(/Felgueiras – Estrela da Amadora/)).toBeTruthy()
		expect(screen.queryByText(/Vizela – Leixões/)).toBeNull()
		const days = screen.getByRole('group', { name: m.matchFixturesDay() }).querySelectorAll('button')
		expect([...days].map((day) => day.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
		fireEvent.click(days[1])
		expect(screen.getByText(/Vizela – Leixões/)).toBeTruthy()
		expect(screen.queryByText(/Felgueiras/)).toBeNull()
	})

	it('fill the form with one click, and the ground comes from the site', async () => {
		facts = () => Promise.resolve(ground('Estádio Municipal de Felgueiras'))
		await show()
		await pick('Felgueiras')
		expect([setup.home.name, setup.away.name, setup.competition, setup.stadium]).toEqual([
			'Felgueiras',
			'Estrela da Amadora',
			'Taça de Portugal',
			'Estádio Municipal de Felgueiras',
		])
		expect(invoke).toHaveBeenCalledWith('match_facts', { home: 'Felgueiras', away: 'Estrela', competition: 'Taça de Portugal' })
		expect(note()).toContain(m.matchGroundFound({ stadium: 'Estádio Municipal de Felgueiras' }))
		expect(screen.getByRole('button', { name: /Felgueiras/ }).getAttribute('aria-pressed')).toBe('true')
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		expect(setup).toEqual(emptySetup())
	})

	it('keep the usual ground, to be confirmed, when the site has none', async () => {
		await show()
		await pick('Sporting')
		expect(setup.stadium).toBe('Estádio José Alvalade')
		expect(note()).toContain(m.matchPrintKnown({ facts: 'Estádio José Alvalade' }))
		facts = () => Promise.reject(new Error('slow'))
		await pick('Felgueiras')
		expect(setup.home.name).toBe('Felgueiras')
		expect(note()).not.toContain(m.matchGroundLooking())
	})

	it('do not touch what was written while the site was being asked', async () => {
		let answer: (value: unknown) => void = () => {}
		facts = () => new Promise((resolve) => (answer = resolve))
		await show()
		await pick('Sporting')
		expect(note()).toContain(m.matchGroundLooking())
		act(() => change({ ...setup, stadium: 'Estádio do Algarve' }))
		await act(async () => answer(ground('Alvalade XXI')))
		await settle()
		expect(setup.stadium).toBe('Estádio do Algarve')
		expect(note()).not.toContain(m.matchGroundFound({ stadium: 'Alvalade XXI' }))
	})

	it('take the place of another match, but complete the one that is there', async () => {
		const there: MatchSetup = {
			...emptySetup(),
			home: { name: 'FC Vizela', players: ['Jójó'] },
			away: { name: 'Leixões', players: ['Paulité'] },
			stadium: 'Estádio do Mar',
		}
		await show(there)
		fireEvent.click(screen.getByRole('group', { name: m.matchFixturesDay() }).querySelectorAll('button')[1])
		await pick('Vizela')
		expect(setup).toMatchObject({ home: { name: 'FC Vizela', players: ['Jójó'] }, competition: 'Liga Portugal 2', stadium: 'Estádio do Mar' })
		expect(invoke).not.toHaveBeenCalledWith('match_facts', expect.anything())
		fireEvent.click(screen.getByRole('group', { name: m.matchFixturesDay() }).querySelectorAll('button')[0])
		await pick('Sporting')
		expect(setup).toMatchObject({ home: { name: 'Sporting', players: [] }, away: { name: 'Santa Clara', players: [] }, stadium: 'Estádio José Alvalade' })
	})

	it('say when the site does not answer, and leave the form alone', async () => {
		matches = () => Promise.reject(new Error('offline'))
		await show()
		expect(screen.getByRole('alert').textContent).toContain(m.matchFixturesFailed())
		matches = () => Promise.resolve(MATCHES)
		fireEvent.click(screen.getByRole('button', { name: m.matchFixturesRetry() }))
		await settle()
		expect(screen.queryByRole('alert')).toBeNull()
		expect(screen.getByText(/Felgueiras/)).toBeTruthy()
		expect(setup).toEqual(emptySetup())
	})
})
