// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '~/components/ui/tooltip'
import { emptySetup } from '~/lib/match/session'
import { offerSheets } from '~/lib/match/sheet/inbox'
import type { SheetPage } from '~/lib/match/sheet/layout'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import MatchSetupForm from './match-setup-form'

const open = vi.hoisted(() => vi.fn())
vi.mock('@tauri-apps/plugin-dialog', () => ({ open }))
vi.mock('@tauri-apps/plugin-fs', () => ({ readFile: (path: string) => Promise.resolve(path) }))
vi.mock('~/lib/match/sheet/pdf', async () => {
	class PdfError extends Error {
		constructor(readonly reason: string) {
			super(reason)
		}
	}
	const pages = (lines: string[]): SheetPage[] => [
		{ width: 595, height: 842, pieces: lines.map((text, at) => ({ text, x: 60, y: 60 + at * 16, width: text.length * 5, size: 10 })) },
	]
	return {
		PdfError,
		readPdf: (path: unknown) => {
			if (path === '/round.pdf')
				return Promise.resolve(pages(['Benfica - Sporting', 'Árbitro: João Pinheiro', 'FC Porto - Arouca', 'Árbitro: Luís Godinho']))
			if (path === '/match.pdf') return Promise.resolve(pages(['Benfica x Sporting', 'Estádio: da Luz']))
			return Promise.reject(new PdfError('picture'))
		},
	}
})

let setup: MatchSetup
function Form({ initial }: { initial: MatchSetup }) {
	const [value, setValue] = useState(initial)
	setup = value
	return (
		<TooltipProvider>
			<MatchSetupForm setup={value} onChange={setValue} />
		</TooltipProvider>
	)
}

const choose = async (paths: string[] | null) => {
	open.mockResolvedValue(paths)
	await act(async () => {
		fireEvent.click(screen.getByRole('button', { name: m.matchSheetChoose() }))
		await new Promise((resolve) => setTimeout(resolve, 20))
	})
}

afterEach(cleanup)

describe('the match sheet in PDF', () => {
	it('fills the form from all the sheets chosen, whatever their order, and can be undone', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/round.pdf', '/match.pdf'])
		expect([setup.home.name, setup.away.name, setup.stadium, setup.officials?.referee]).toEqual(['Benfica', 'Sporting', 'Estádio da Luz', 'João Pinheiro'])
		const note = screen.getByRole('status').textContent
		expect(note).toContain('«match.pdf», «round.pdf»')
		expect(note).toContain(m.matchMissingPlayers())
		expect(note).not.toContain(m.matchMissingStadium())
		fireEvent.click(screen.getByRole('button', { name: m.matchUndo() }))
		expect(setup).toEqual(emptySetup())
	})

	it('does not offer to undo what was changed since', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/match.pdf'])
		fireEvent.change(screen.getByLabelText(m.matchCompetition()), { target: { value: 'Taça da Liga' } })
		expect(screen.queryByRole('button', { name: m.matchUndo() })).toBeNull()
		expect(setup.competition).toBe('Taça da Liga')
	})

	it('says why a sheet could not be read, and changes nothing', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(['/scan.pdf', '/round.pdf'])
		expect(screen.getByText(m.matchSheetPicture({ file: 'scan.pdf' }))).toBeTruthy()
		expect(screen.getByText(m.matchSheetSeveral({ file: 'round.pdf' }))).toBeTruthy()
		expect(setup).toEqual(emptySetup())
	})

	it('changes nothing when no file is chosen', async () => {
		render(<Form initial={emptySetup()} />)
		await choose(null)
		expect(screen.getByRole('status').textContent).toBe(m.matchSheetHint())
	})

	it('reads a sheet dropped on the window, before or after the form is there', async () => {
		const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)))
		expect(offerSheets(['/match.pdf'], true)).toBe(false)
		render(<Form initial={emptySetup()} />)
		await settle()
		expect(setup.home.name).toBe('Benfica')
		act(() => void offerSheets(['/round.pdf'], false))
		await settle()
		expect(setup.officials?.referee).toBe('João Pinheiro')
		cleanup()
		expect(offerSheets(['/match.pdf'], false)).toBe(false)
	})
})
