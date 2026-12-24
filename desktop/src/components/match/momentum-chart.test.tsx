// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TooltipProvider } from '~/components/ui/tooltip'
import { analyseMatch, emptyCorrections } from '~/lib/match/analyse'
import { heard, setupOf } from '~/lib/match/fixtures/narration'
import { teamProfile } from '~/lib/match/teams'
import { m } from '~/paraglide/messages.js'
import MomentumChart from './momentum-chart'

const setup = setupOf('Benfica', 'Trubin, Otamendi, Aursnes, Pavlidis', 'FC Porto', 'Diogo Costa, Bednarek, Pepê, Samu')
const match = `
[0:00] Começa o jogo na Luz.
[3:20] Cruza Pepê.
[9:20] Remata Pavlidis, golo do Benfica!
[10:30] Joga Otamendi.`

function show(text: string, live = false) {
	const analysis = analyseMatch(heard(text), setup, emptyCorrections())
	const teams = { home: teamProfile('Benfica'), away: teamProfile('FC Porto') }
	return render(
		<TooltipProvider>
			<MomentumChart analysis={analysis} names={{ home: 'Benfica', away: 'FC Porto' }} teams={teams} live={live} />
		</TooltipProvider>,
	)
}

afterEach(cleanup)

describe('the momentum chart', () => {
	it('names the two teams and marks the goals', () => {
		const { container } = show(match)
		expect(screen.getByText('Benfica')).toBeTruthy()
		expect(screen.getByText('FC Porto')).toBeTruthy()
		expect(container.querySelectorAll('[data-goal=home]')).toHaveLength(1)
		expect(container.querySelectorAll('[data-goal=away]')).toHaveLength(0)
		expect(container.innerHTML).not.toContain('NaN')
	})

	it('can be read with the keyboard, minute by minute', () => {
		show(match)
		const chart = screen.getByRole('slider')
		fireEvent.keyDown(chart, { key: 'Home' })
		expect(chart.getAttribute('aria-valuetext')).toMatch(/^1'/)
		for (let minute = 1; minute < 10; minute += 1) fireEvent.keyDown(chart, { key: 'ArrowRight' })
		expect(chart.getAttribute('aria-valuetext')).toMatch(/^10', Benfica \d+, .*Pavlidis/)
		fireEvent.keyDown(chart, { key: 'End' })
		expect(chart.getAttribute('aria-valuetext')).toMatch(/^11'/)
	})

	it('is put away and brought back', () => {
		show(match)
		fireEvent.click(screen.getByRole('button', { name: m.matchMomentumHide() }))
		expect(screen.queryByRole('slider')).toBeNull()
		fireEvent.click(screen.getByRole('button', { name: m.matchMomentumShow() }))
		expect(screen.getByRole('slider')).toBeTruthy()
	})

	it('says what is missing when a recording does not know the minute, and nothing in a saved one', () => {
		const text = '[0:00] Remata Pavlidis, golo do Benfica!\n[0:20] Joga Otamendi.'
		show(text, true)
		expect(screen.getByText(m.matchMomentumNoClock())).toBeTruthy()
		cleanup()
		show(text)
		expect(screen.queryByText(m.matchMomentum())).toBeNull()
	})
})
