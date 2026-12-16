import { describe, expect, it, vi } from 'vitest'

const invoke = vi.fn()
vi.mock('@tauri-apps/api/core', () => ({ invoke: (...args: unknown[]) => invoke(...args), convertFileSrc: (path: string) => path }))
vi.mock('@tauri-apps/api/event', () => ({ listen: async () => () => undefined }))

import { detectLanguage, detectSentenceLanguage, mozillaCode, offlineSupportsTarget, translateOffline } from './offline-translation'
import { translateSegmentsOffline } from './translation'

describe('offline translation', () => {
	it('maps the languages the app stores to Mozilla codes', () => {
		expect(mozillaCode('pt-PT')).toBe('pt')
		expect(mozillaCode('pt-BR')).toBe('pt')
		expect(mozillaCode('en')).toBe('en')
		expect(mozillaCode('zh-CN')).toBe('zh-Hans')
		expect(mozillaCode('zh-TW')).toBe('zh-Hant')
		expect(mozillaCode('no')).toBe('nb')
		expect(mozillaCode('Portuguese')).toBe('pt')
		expect(mozillaCode('Português')).toBe('pt')
		expect(mozillaCode('Klingon')).toBeNull()
		expect(mozillaCode('')).toBeNull()
	})

	it('knows which targets it covers', () => {
		expect(offlineSupportsTarget('pt-PT')).toBe(true)
		expect(offlineSupportsTarget('ja')).toBe(true)
		expect(offlineSupportsTarget('ko')).toBe(false)
		expect(offlineSupportsTarget('sw')).toBe(false)
	})

	it('recognises the language of a transcript', async () => {
		expect(await detectLanguage('Bom dia a todos, obrigado por terem vindo à reunião de hoje.')).toBe('pt')
		expect(await detectLanguage('Good morning everyone, thanks for joining the meeting today.')).toBe('en')
		expect(await detectLanguage('ok')).toBeNull()
	})

	it('leaves text already in the target language alone, without downloading anything', async () => {
		invoke.mockClear()
		const texts = ['Bom dia a todos, obrigado por terem vindo à reunião de hoje.']
		expect(await translateOffline(texts, 'pt-PT')).toEqual(texts)
		expect(invoke).not.toHaveBeenCalled()
	})

	it('turns Brazilian Portuguese speech into European Portuguese, without downloading anything', async () => {
		invoke.mockClear()
		const brazilian = ['Você pode compartilhar sua tela? Estamos testando o aplicativo novo com os usuários.']
		expect(await translateOffline(brazilian, 'pt-PT')).toEqual(['Pode partilhar o seu ecrã? Estamos a testar a aplicação nova com os utilizadores.'])
		expect(await translateOffline(brazilian, 'pt-BR')).toEqual(brazilian)
		expect(invoke).not.toHaveBeenCalled()
	})

	it('reports a target it cannot translate into', async () => {
		await expect(translateOffline(['Hello there, how are you today?'], 'Klingon')).rejects.toMatchObject({ code: 'unsupported_language' })
	})

	it('tells the language of a sentence only when it is long enough', async () => {
		expect(await detectSentenceLanguage('Acho que jogámos bem hoje.')).toBe('pt')
		expect(await detectSentenceLanguage('for wingers and our three strikers, all of them ready to play.')).toBe('en')
		expect(await detectSentenceLanguage('Estamos preparados para el partido de mañana.')).toBe('es')
		expect(await detectSentenceLanguage('Yes.')).toBeNull()
	})

	it('translates each line of a recording in two languages from its own language', async () => {
		invoke.mockReset()
		invoke.mockResolvedValue({ engine: '', models: [] })
		const segments = [
			{ start: 0, stop: 100, text: 'Nós nunca tivemos o luxo de ter todos os jogadores.' },
			{ start: 100, stop: 200, text: 'Obrigado.' },
			{ start: 200, stop: 300, text: 'For wingers and our three strikers, all of them ready to play.' },
			{ start: 300, stop: 400, text: 'We never had the luxury of having everyone available.' },
		]
		const translation = await translateSegmentsOffline(segments, 'en')
		// The Portuguese lines go through the engine from Portuguese; the English ones need nothing.
		expect(invoke).toHaveBeenCalledTimes(1)
		expect(invoke).toHaveBeenCalledWith('offline_translation_files', { source: 'pt', target: 'en' })
		expect(translation.segments.map((segment) => segment.text)).toEqual(segments.map((segment) => segment.text))
	})

	it('keeps each segment’s timing and speaker, and reports progress by group', async () => {
		invoke.mockReset()
		// No models: the engine is not needed and every text comes back as it was.
		invoke.mockResolvedValue({ engine: '', models: [] })
		const segments = [
			{ start: 0, stop: 100, text: 'Good morning everyone.', speaker: 0 },
			{ start: 100, stop: 200, text: 'Thanks for joining the meeting today.' },
			{ start: 200, stop: 300, text: 'Let us look at the budget.' },
		]
		const progress: { done: number; total: number }[] = []
		const translation = await translateSegmentsOffline(segments, 'pt-PT', (step) => progress.push(step), 2)
		expect(invoke).toHaveBeenCalledWith('offline_translation_files', { source: 'en', target: 'pt' })
		expect(translation.language).toBe('pt-PT')
		expect(translation.segments).toEqual(segments)
		expect(progress).toEqual([
			{ done: 0, total: 2 },
			{ done: 1, total: 2 },
			{ done: 2, total: 2 },
		])
	})
})
