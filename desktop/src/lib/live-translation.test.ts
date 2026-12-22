import { describe, expect, it, vi } from 'vitest'

vi.mock('./offline-translation', () => ({
	detectSentenceLanguage: async (text: string) => (text.includes('the') ? 'en' : text.includes('ção') ? 'pt' : null),
	translateOffline: async (texts: string[], target: string, options: { source?: string; sample?: string }) =>
		texts.map((text) => `${target}<${options.source ?? `sample:${options.sample}`}: ${text}`),
}))

import { isPortuguese, liveTarget, translateLive } from './live-translation'

const settings = { auto: true, live: true, targetLanguage: 'en' }

describe('liveTarget', () => {
	it('is Portuguese whatever the language chosen for full translations', () => {
		expect(liveTarget(settings, ['en'])).toBe('pt-PT')
		expect(liveTarget({ ...settings, targetLanguage: 'pt-BR' }, ['auto'])).toBe('pt-BR')
	})

	it('is nothing when Portuguese is spoken, or live translation is off', () => {
		expect(liveTarget(settings, ['pt'])).toBeNull()
		expect(liveTarget(settings, ['auto', 'pt-PT'])).toBeNull()
		expect(liveTarget({ ...settings, live: false }, ['en'])).toBeNull()
		expect(liveTarget({ ...settings, auto: false }, ['en'])).toBeNull()
	})
})

describe('isPortuguese', () => {
	it('knows codes and names', () => {
		for (const name of ['pt', 'pt-PT', 'pt_BR', 'Português', 'Portuguese (Portugal)', 'por']) expect(isPortuguese(name)).toBe(true)
		for (const name of ['', null, 'auto', 'pl', 'es', 'port au prince']) expect(isPortuguese(name)).toBe(false)
	})
})

describe('translateLive', () => {
	it('leaves Portuguese alone, and a short piece among Portuguese', async () => {
		expect(await translateLive('A decisão foi uma boa opção.', 'pt-PT', '')).toBeNull()
		expect(await translateLive('Sim.', 'pt-PT', 'Foi uma boa situação.')).toBeNull()
	})

	it('translates the rest, saying when it starts', async () => {
		const start = vi.fn()
		expect(await translateLive('It was the end.', 'pt-PT', '', undefined, start)).toBe('pt-PT<en: It was the end.')
		expect(await translateLive('Yes.', 'pt-PT', 'Hm', undefined, start)).toBe('pt-PT<sample:Hm: Yes.')
		expect(start).toHaveBeenCalledTimes(2)
	})
})
