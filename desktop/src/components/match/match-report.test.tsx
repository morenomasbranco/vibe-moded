// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TooltipProvider } from '~/components/ui/tooltip'
import type { MatchAnalysis, MatchCorrections, MatchDocument, MatchEvent, MatchSetup, NarrationLine, TeamStats } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import MatchReport from './match-report'

// What these components do with an analysis, whatever the rules that make one: each line is an event.
const analyse = vi.hoisted(() => vi.fn())
const write = vi.hoisted(() => vi.fn())
vi.mock('~/lib/match/analyse', () => ({ analyseMatch: analyse }))
vi.mock('~/lib/match/chronicle/write', () => ({ writeChronicle: write }))
vi.mock('~/lib/match/chronicle/text', () => ({ chronicleText: () => 'text' }))
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { dismiss: vi.fn(), success: vi.fn(), error: vi.fn() }) }))
const { toast } = await import('sonner')

const stats: TeamStats = { shots: 0, shotsOnTarget: 0, chances: 0, corners: 0, offsides: 0, yellowCards: 0, redCards: 0, substitutions: 0 }

function eventOf(line: NarrationLine, provisional = false): MatchEvent {
	const [kind, player] = line.text.split(' ')
	return {
		id: `${kind}-${line.index}`,
		kind: kind as MatchEvent['kind'],
		side: 'home',
		phase: 'first',
		minute: line.index,
		added: null,
		offsetMs: line.offsetMs,
		player,
		otherPlayer: null,
		quote: line.text,
		...(provisional ? { provisional } : {}),
	}
}

analyse.mockImplementation((lines: NarrationLine[], _setup: MatchSetup, corrections: MatchCorrections, provisional: NarrationLine | null): MatchAnalysis => {
	const events = lines
		.map((line) => eventOf(line))
		.filter((event) => !corrections.removed.includes(event.id))
		.map((event) => ({ ...event, ...corrections.changed[event.id] }))
	return {
		phase: 'first',
		score: { home: events.filter((event) => event.kind === 'goal').length, away: 0 },
		events: [...events, ...corrections.added, ...(provisional ? [eventOf(provisional, true)] : [])],
		stats: { home: stats, away: stats },
		attendance: null,
		momentum: [],
		minuteAt: (offsetMs) => ({ minute: Math.floor(offsetMs / 60_000) + 1, added: null, phase: 'first' }),
	}
})
write.mockImplementation((analysis: MatchAnalysis) => ({
	title: 'Título',
	lead: null,
	paragraphs: analysis.events.map((event) => ({ id: event.id, label: `${event.minute}'`, text: `Parágrafo de ${event.player}` })),
}))

const line = (index: number, text: string): NarrationLine => ({ index, offsetMs: index * 60_000, text })
const match = (lines: NarrationLine[]): MatchDocument => ({
	version: 1,
	createdAt: '2026-12-22T20:00:00Z',
	setup: { home: { name: 'Benfica', players: [] }, away: { name: 'Sporting', players: [] }, competition: '', stadium: '' },
	seed: 1,
	rerolls: {},
	corrections: { removed: [], changed: {}, added: [], clock: [] },
	lines,
})

let current: MatchDocument
let setLines: (lines: NarrationLine[]) => void
function Page({ start, nowMs, provisional = null }: { start: MatchDocument; nowMs: number; provisional?: NarrationLine | null }) {
	const [document, setDocument] = useState(start)
	current = document
	setLines = (lines) => setDocument((before) => ({ ...before, lines }))
	return (
		<TooltipProvider>
			<MatchReport document={document} onChange={setDocument} live nowMs={nowMs} provisional={provisional} />
		</TooltipProvider>
	)
}

afterEach(() => {
	cleanup()
	vi.clearAllMocks()
})

const row = (text: string) => screen.getByText(text).closest('li')!

describe('the match report', () => {
	it('reads the match again for a new line, not for every second of the clock', () => {
		const start = match([line(3, 'goal Pavlidis')])
		const { rerender } = render(<Page start={start} nowMs={200_000} />)
		expect(analyse).toHaveBeenCalledTimes(1)
		rerender(<Page start={start} nowMs={260_000} />)
		expect(screen.getByRole('button', { name: new RegExp(`^5' ${m.matchPhaseFirst()}`) })).toBeTruthy()
		expect(analyse).toHaveBeenCalledTimes(1)
		act(() => setLines([...start.lines, line(5, 'yellowCard Hjulmand')]))
		expect(analyse).toHaveBeenCalledTimes(2)
	})

	it('shows what is being said in the summary, and leaves it out of the score and the chronicle', () => {
		render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={0} provisional={line(4, 'goal Aursnes')} />)
		expect(within(row('Golo de Aursnes')).queryByRole('button')).toBeNull()
		expect(screen.getByText(m.matchScoreLabel({ home: 'Benfica', homeGoals: '1', away: 'Sporting', awayGoals: '0' }))).toBeTruthy()
		expect(screen.queryByText('Parágrafo de Aursnes')).toBeNull()
	})

	it('undoes a removal without losing what was heard in the meantime', () => {
		render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={0} />)
		fireEvent.click(within(row('Golo de Pavlidis')).getByRole('button', { name: m.matchRemoveEvent() }))
		expect(current.corrections.removed).toEqual(['goal-3'])
		expect(screen.queryByText('Golo de Pavlidis')).toBeNull()

		act(() => setLines([...current.lines, line(5, 'yellowCard Hjulmand')]))
		const [, options] = vi.mocked(toast).mock.calls[0]
		act(() => (options!.action as unknown as { onClick: () => void }).onClick())
		expect(current.corrections.removed).toEqual([])
		expect(current.lines).toHaveLength(2)
		expect(screen.getByText('Golo de Pavlidis')).toBeTruthy()
	})

	it('marks the next phase at this point of the recording', () => {
		render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={47 * 60_000} />)
		fireEvent.click(screen.getByRole('button', { name: m.matchNextHalftime() }))
		expect(current.corrections.added).toMatchObject([{ kind: 'halftime', phase: 'halftime', minute: 45, offsetMs: 47 * 60_000, manual: true }])
		expect(current.corrections.clock).toEqual([{ phase: 'halftime', minute: 45, offsetMs: 47 * 60_000 }])
	})

	it('asks for other words for one paragraph or for all of it', () => {
		render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={0} />)
		fireEvent.click(screen.getByRole('button', { name: `${m.matchRewordParagraph()} (3')` }))
		expect(current.rerolls).toEqual({ 'goal-3': 1 })
		fireEvent.click(screen.getByRole('button', { name: m.matchAnotherVersion() }))
		expect(current.rerolls).toEqual({})
		expect(current.seed).not.toBe(1)
	})

	it('survives an error in the rules, and comes back with the next line', () => {
		const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
		write.mockImplementationOnce(() => {
			throw new Error('odd input')
		})
		// React tries a failed render once more before it gives up.
		write.mockImplementationOnce(() => {
			throw new Error('odd input')
		})
		render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={0} />)
		expect(screen.getByText(m.matchFailed())).toBeTruthy()
		act(() => setLines([...current.lines, line(9, 'goal Aursnes')]))
		expect(screen.getByText('Golo de Aursnes')).toBeTruthy()
		quiet.mockRestore()
	})

	it('announces the goals heard after it opened', () => {
		const { container } = render(<Page start={match([line(3, 'goal Pavlidis')])} nowMs={0} />)
		const announced = container.querySelector('[aria-live="polite"]')!
		expect(announced.textContent).toBe('')
		act(() => setLines([...current.lines, line(5, 'yellowCard Hjulmand'), line(9, 'goal Aursnes')]))
		expect(announced.textContent).toBe("9' Golo de Aursnes")
	})
})
