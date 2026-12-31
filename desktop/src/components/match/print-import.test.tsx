// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '~/components/ui/tooltip'
import { offerPrints } from '~/lib/match/print/inbox'
import type { TextLine } from '~/lib/match/print/picture'
import { emptySetup } from '~/lib/match/session'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import MatchSetupForm from './match-setup-form'

const { open, invoke } = vi.hoisted(() => ({ open: vi.fn(), invoke: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ open }))
vi.mock('@tauri-apps/plugin-fs', () => ({
	readFile: (path: string) => (path === '/closed.png' ? Promise.reject(new Error('forbidden')) : Promise.resolve(path)),
}))
vi.mock('@tauri-apps/api/core', () => ({ invoke }))

const line = (text: string, at: number, x = 80, height = 20): TextLine => ({
	x,
	y: 100 + at * 40,
	width: text.length * 8,
	height,
	readings: [{ text, sure: [...text].map(() => 99) }],
})
const LIVE = [
	'Liga Portugal 2 Meu Super 2026/27',
	'Onze do UD Leiria: Jakob Odehnal, Miguel Maga, José Pedro',
	'Onze do Leixões: João Silva, Paulité, Luis Rocha',
	'Árbitro: Iancu Vasilica',
].map((text, at) => line(text, at))
const page = (home: string, away: string, stadium: string) => [
	line(home, 0, 100, 34),
	line('vs', 0, 400, 34),
	line(away, 0, 460, 34),
	line('ESTÁDIO', 6, 900),
	{ ...line(stadium, 6, 900), y: 366 },
]
const PICTURES: Record<string, TextLine[]> = {
	'/live.png': LIVE,
	'/page.png': page('UD Leiria', 'Leixões', 'Estádio Dr. Magalhães Pessoa'),
	'/moved.png': page('UD Leiria', 'Leixões', 'Estádio Municipal de Leiria'),
	'/other.png': page('FC Vizela', 'Leixões', 'Estádio do Futebol Clube de Vizela'),
	'/cat.png': [line('miau', 0)],
}

let copied: TextLine[] | null = null
beforeEach(() => {
	copied = null
	invoke.mockImplementation((command: string, body: string) => {
		if (command === 'read_copied_picture') return Promise.resolve(copied)
		if (command === 'read_picture') return PICTURES[body] ? Promise.resolve(PICTURES[body]) : Promise.reject(new Error('not a picture'))
		return Promise.resolve(null)
	})
})
afterEach(cleanup)

let setup: MatchSetup
function Form({ initial, started }: { initial: MatchSetup; started?: boolean }) {
	const [value, setValue] = useState(initial)
	setup = value
	return (
		<TooltipProvider>
			<MatchSetupForm setup={value} onChange={setValue} started={started} />
		</TooltipProvider>
	)
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))
const choose = async (paths: string[] | null) => {
	open.mockResolvedValue(paths)
	fireEvent.click(screen.getByRole('button', { name: m.matchPrintChoose() }))
	await settle()
}
const note = () => screen.getByRole('status').textContent

describe('prints of a match', () => {
	it('fill the form together, whatever their order, and can be undone', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/page.png', '/live.png'])
		expect([setup.home.name, setup.away.name, setup.competition, setup.stadium, setup.officials?.referee]).toEqual([
			'UD Leiria',
			'Leixões',
			'Liga Portugal 2 Meu Super',
			'Estádio Dr. Magalhães Pessoa',
			'Iancu Vasilica',
		])
		expect(setup.away.players).toEqual(['João Silva', 'Paulité', 'Luis Rocha'])
		expect(note()).toContain('«live.png», «page.png»')
		expect(note()).toContain(m.matchMissingCoaches())
		expect(note()).not.toContain(m.matchMissingStadium())
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		expect(setup).toEqual(emptySetup())
	})

	it('tell which names to check, and how many players are not eleven', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/live.png'])
		expect(note()).toContain(m.matchPrintCheck({ names: 'Luis Rocha' }))
		expect(note()).toContain(m.matchPrintCount({ team: 'Leixões', count: '3' }))
	})

	it('of another match do not mix with this one', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/live.png', '/other.png'])
		expect(setup.home.name).toBe('UD Leiria')
		// The usual ground of the home team, for the user to confirm.
		expect(setup.stadium).toBe('Estádio Dr. Magalhães Pessoa')
		expect(note()).toContain(m.matchPrintKnown({ facts: 'Estádio Dr. Magalhães Pessoa' }))
		expect(note()).toContain(m.matchPrintOther({ file: '«other.png»', match: 'FC Vizela – Leixões' }))
	})

	it('of a new match take the place of the one before, unless it has begun', async () => {
		const last: MatchSetup = {
			...emptySetup(),
			home: { name: 'Benfica', players: ['Trubin'], coach: 'Outro' },
			away: { name: 'Sporting', players: ['Rui Silva'] },
		}
		render(<Form initial={last} />)
		await choose(['/other.png'])
		expect([setup.home.name, setup.home.players, setup.home.coach, setup.stadium]).toEqual([
			'FC Vizela',
			[],
			undefined,
			'Estádio do Futebol Clube de Vizela',
		])
		await choose(['/page.png'])
		expect(setup.home.name).toBe('UD Leiria')
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		expect(setup).toEqual(last)
		cleanup()
		render(<Form initial={last} started />)
		await choose(['/other.png'])
		expect(setup).toEqual(last)
		expect(note()).toContain(m.matchPrintOther({ file: '«other.png»', match: 'FC Vizela – Leixões' }))
	})

	it('one after another keep what is still to be checked, and correct what was only a guess', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/live.png'])
		const guess = m.matchPrintKnown({ facts: 'Estádio Dr. Magalhães Pessoa' })
		expect(note()).toContain(guess)
		await choose(['/cat.png'])
		expect(note()).toContain(m.matchPrintCheck({ names: 'Luis Rocha' }))
		expect(note()).toContain(guess)
		await choose(['/moved.png'])
		expect(setup.stadium).toBe('Estádio Municipal de Leiria')
		expect(note()).toContain(m.matchPrintCheck({ names: 'Luis Rocha' }))
		expect(note()).not.toContain(guess)
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		expect(setup.stadium).toBe('Estádio Dr. Magalhães Pessoa')
		expect(note()).toContain(guess)
		fireEvent.change(screen.getByLabelText(m.matchStadium()), { target: { value: 'Estádio da Luz' } })
		expect(note()).not.toContain(guess)
		await choose(['/live.png'])
		expect(setup.stadium).toBe('Estádio da Luz')
	})

	it('say why they could not be read, and change nothing', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/cat.png', '/closed.png', '/broken.png'])
		expect(note()).toContain(m.matchPrintNothing({ file: '«cat.png»' }))
		expect(note()).toContain(m.matchPrintClosed({ file: '«closed.png»' }))
		expect(note()).toContain(m.matchPrintUnreadable({ file: '«broken.png»' }))
		expect(setup).toEqual(emptySetup())
		await choose(null)
		expect(setup).toEqual(emptySetup())
	})

	it('can be pasted, with the button or the keys', async () => {
		render(<Form initial={emptySetup()} />)
		fireEvent.click(screen.getByRole('button', { name: m.matchPrintPaste() }))
		await settle()
		expect(note()).toBe(m.matchPrintNoneCopied())
		copied = LIVE
		fireEvent.keyDown(document.body, { key: 'v', metaKey: true })
		await settle()
		expect(setup.home.name).toBe('UD Leiria')
		expect(note()).toContain(m.matchPrintCopied())
	})

	it('leave the text pasted in a field alone', async () => {
		render(<Form initial={emptySetup()} />)
		copied = LIVE
		const field = screen.getByLabelText(m.matchStadium())
		fireEvent.keyDown(field, { key: 'v', ctrlKey: true })
		fireEvent.paste(field, { clipboardData: { types: ['text/plain'] } })
		await settle()
		expect(setup).toEqual(emptySetup())
		fireEvent.paste(field, { clipboardData: { types: ['Files'] } })
		await settle()
		expect(setup.home.name).toBe('UD Leiria')
	})

	it('are read when dropped on the window, before or after the form is there', async () => {
		expect(offerPrints(['/live.png'], true)).toBe(false)
		render(<Form initial={emptySetup()} />)
		await settle()
		expect(setup.home.name).toBe('UD Leiria')
		act(() => void offerPrints(['/page.png'], false))
		await settle()
		expect(setup.stadium).toBe('Estádio Dr. Magalhães Pessoa')
		cleanup()
		expect(offerPrints(['/live.png'], false)).toBe(false)
	})
})
