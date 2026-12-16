import { describe, expect, it } from 'vitest'
import { createLanguageGuard, detectSpokenLanguage } from './live-language'

describe('detectSpokenLanguage', () => {
	it('tells the language of a transcribed piece', async () => {
		expect(await detectSpokenLanguage('δεν μπορεί να μιλήσει τον εποχόλιο και ο εποχόλιο μπορεί να κάνει όλα')).toBe('el')
		expect(await detectSpokenLanguage('the quality of the player, and the action that leads to the second goal')).toBe('en')
		expect(await detectSpokenLanguage('Yes.')).toBeNull()
	})
})

describe('createLanguageGuard', () => {
	it('keeps the expected languages', () => {
		const guard = createLanguageGuard(['pt', 'en'])
		expect(guard.judge('en')).toBeNull()
		expect(guard.judge('pt')).toBeNull()
		expect(guard.judge(null)).toBeNull()
	})

	it('transcribes a stray language again in the language heard last', () => {
		const guard = createLanguageGuard(['pt', 'en'])
		expect(guard.judge('en')).toBeNull()
		expect(guard.judge('el')).toBe('en')
		expect(guard.judge('en')).toBeNull()
	})

	it('falls back to the expected language before anything was heard', () => {
		expect(createLanguageGuard(['auto', 'pt', 'en']).judge('el')).toBe('pt')
		expect(createLanguageGuard(['auto']).judge('el')).toBeNull()
	})

	it('takes a new language heard twice in a row as real', () => {
		const guard = createLanguageGuard(['pt', 'en'])
		expect(guard.judge('it')).toBe('pt')
		expect(guard.judge('it')).toBeNull()
		expect(guard.judge('en')).toBeNull()
		expect(guard.judge('it')).toBeNull()
	})
})
