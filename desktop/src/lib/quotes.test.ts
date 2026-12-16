import { describe, expect, it } from 'vitest'
import { quoted } from './quotes'

describe('quoted', () => {
	it('puts a paragraph between «» quotes', () => {
		expect(quoted('  Bom dia a todos.  ')).toBe('«Bom dia a todos.»')
	})

	it('leaves empty and already quoted text alone', () => {
		expect(quoted('')).toBe('')
		expect(quoted(null)).toBe('')
		expect(quoted('«Já está.»')).toBe('«Já está.»')
	})
})
