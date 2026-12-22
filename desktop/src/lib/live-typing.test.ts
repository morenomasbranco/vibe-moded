import { describe, expect, it, vi } from 'vitest'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn() }))

import { liveLength, liveRows, paceFor, spreadFor, writtenPart } from './live-typing'

const piece = (index: number, text: string | null) => ({ index, offsetMs: index * 1000, text })

describe('liveRows', () => {
	it('puts the words being spoken after the settled ones', () => {
		const rows = liveRows([piece(0, 'Boa noite.')], { index: 1, offsetMs: 1000, text: 'Começa o' })
		expect(rows.map((row) => [row.text, row.start, row.draft])).toEqual([
			['Boa noite.', 0, false],
			['Começa o', 11, true],
		])
		expect(liveLength(rows)).toBe(19)
	})

	it('keeps every character in place when a sentence closes', () => {
		const before = liveRows([], { index: 0, offsetMs: 0, text: 'Boa noite. Começa o' })
		const after = liveRows([piece(0, 'Boa noite.')], { index: 1, offsetMs: 1000, text: 'Começa o' })
		expect(liveLength(after)).toBe(liveLength(before))
	})

	it('shows the draft of a piece that waits for its text, and nothing for one that has none', () => {
		const rows = liveRows([piece(0, 'Um.'), piece(1, null), piece(2, null)], { index: 1, offsetMs: 1000, text: 'Dois' })
		expect(rows.map((row) => row.text)).toEqual(['Um.', 'Dois'])
	})

	it('drops a draft whose piece is already written', () => {
		expect(liveRows([piece(0, 'Um.'), piece(1, 'Dois.')], { index: 1, offsetMs: 1000, text: 'Do' })).toHaveLength(2)
	})
})

describe('writing it out', () => {
	it('shows each row letter by letter, in order', () => {
		const [first, second] = liveRows([piece(0, 'Golo!')], { index: 1, offsetMs: 0, text: 'Marca' })
		expect(writtenPart(first, 3)).toBe('Gol')
		expect(writtenPart(second, 3)).toBeNull()
		expect(writtenPart(first, 8)).toBe('Golo!')
		expect(writtenPart(second, 8)).toBe('Ma')
	})

	it('writes a burst within the time it is given, and never slower than speech', () => {
		expect(paceFor(100, 1_000)).toBe(100)
		expect(paceFor(3, 1_000)).toBeGreaterThanOrEqual(40)
	})

	it('spreads bursts over about the time between them', () => {
		let spread = 400
		for (let turn = 0; turn < 10; turn += 1) spread = spreadFor(spread, 1_100)
		expect(spread).toBeGreaterThan(900)
		expect(spread).toBeLessThanOrEqual(1_000)
		for (let turn = 0; turn < 10; turn += 1) spread = spreadFor(spread, 200)
		expect(spread).toBeLessThan(260)
	})
})
