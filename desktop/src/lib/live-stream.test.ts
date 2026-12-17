import { describe, expect, it, vi } from 'vitest'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/plugin-os', () => ({ platform: () => 'linux' }))

import { appleLocaleFor, chooseStreamEngine, nemotronLanguageFor, type ChooseDeps, type StreamPreference } from './live-stream'

const preference = (lang: string): StreamPreference => ({ lang, displayLanguage: 'pt-BR', gpuDevice: null, noGpu: false, unloadTimeoutMinutes: 5 })

function deps(patch: Partial<ChooseDeps>): ChooseDeps {
	return {
		platform: 'macos',
		appleCheck: async (locale) => ({ available: true, locale, installed: true, reason: null }),
		nemotronPath: async () => '/models/nemotron-3.5-asr-streaming-0.6b-Q4_K_M.gguf',
		...patch,
	}
}

describe('the locale Apple is asked for', () => {
	it('is Portugal’s for Portuguese', () => {
		expect(appleLocaleFor('pt', 'en-US')).toBe('pt-PT')
		expect(appleLocaleFor('auto', 'pt-BR')).toBe('pt-PT')
	})

	it('keeps other languages and full locales as they are', () => {
		expect(appleLocaleFor('en', 'pt-BR')).toBe('en')
		expect(appleLocaleFor('pt-BR', 'en-US')).toBe('pt-BR')
		expect(appleLocaleFor('auto', 'fr-FR')).toBe('fr-FR')
		expect(appleLocaleFor(null, '')).toBe('en-US')
	})
})

describe('the language Nemotron is given', () => {
	it('is the recording’s when the model knows it, automatic otherwise', () => {
		expect(nemotronLanguageFor('pt', ['en', 'pt'])).toBe('pt')
		expect(nemotronLanguageFor('pt-PT', ['en', 'pt'])).toBe('pt')
		expect(nemotronLanguageFor('xx', ['en', 'pt'])).toBe('auto')
		expect(nemotronLanguageFor('auto', ['en', 'pt'])).toBe('auto')
	})
})

describe('choosing the continuous engine', () => {
	it('takes Apple’s on macOS when it has the language', async () => {
		const choice = await chooseStreamEngine(
			preference('pt'),
			deps({ appleCheck: async () => ({ available: true, locale: 'pt-PT', installed: false, reason: null }) }),
		)
		expect(choice).toEqual({ engine: 'apple', language: 'pt-PT', modelPath: null })
	})

	it('falls back to Nemotron when Apple cannot, or its check fails', async () => {
		const unavailable = deps({ appleCheck: async () => ({ available: false, locale: null, installed: false, reason: 'macOS 15' }) })
		expect((await chooseStreamEngine(preference('pt'), unavailable))?.engine).toBe('nemotron')
		const broken = deps({ appleCheck: async () => Promise.reject(new Error('no helper')) })
		const choice = await chooseStreamEngine(preference('pt'), broken)
		expect(choice).toEqual({ engine: 'nemotron', language: 'pt', modelPath: '/models/nemotron-3.5-asr-streaming-0.6b-Q4_K_M.gguf' })
	})

	it('never asks Apple off macOS', async () => {
		const appleCheck = vi.fn()
		const choice = await chooseStreamEngine(preference('pt'), deps({ platform: 'windows', appleCheck }))
		expect(appleCheck).not.toHaveBeenCalled()
		expect(choice?.engine).toBe('nemotron')
	})

	it('leaves the piece path when there is no continuous engine', async () => {
		expect(await chooseStreamEngine(preference('pt'), deps({ platform: 'linux', nemotronPath: async () => null }))).toBeNull()
	})
})
