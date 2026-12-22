import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tauri = vi.hoisted(() => ({
	calls: [] as [string, Record<string, unknown> | undefined][],
	apple: true,
	startFails: false,
}))

vi.stubGlobal('window', globalThis)
vi.mock('@tauri-apps/api/core', () => ({
	invoke: vi.fn(async (cmd: string, args?: Record<string, unknown>) => {
		tauri.calls.push([cmd, args])
		if (cmd === 'live_stream_apple_check') return { available: tauri.apple, locale: tauri.apple ? 'pt-PT' : null, installed: true, reason: null }
		if (cmd === 'live_stream_start' && tauri.startFails) throw { code: 'unavailable', message: 'no engine' }
		return null
	}),
}))
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }))
vi.mock('@tauri-apps/plugin-os', () => ({ platform: () => 'macos' }))
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
vi.mock('./fs', () => ({ lsFiles: async () => [] }))
vi.mock('./model', async (original) => ({ ...(await original<typeof import('./model')>()), getModelsFolder: async () => '/models' }))
vi.mock('./offline-translation', () => ({
	detectSentenceLanguage: async (text: string) => (/ (the|and|is|of) /.test(text) ? 'en' : text.length > 20 ? 'pt' : null),
	translateOffline: async (texts: string[], target: string) => texts.map((text) => `${target}: ${text}`),
}))

import { createLiveRunner, useLiveTranscript, type Deps } from './live-transcript'
import type { StreamEvent } from './live-stream'

// The snapshot store is module state; `useLiveTranscript` reads it through React, so read it the same way.
vi.mock('react', async (original) => ({
	...(await original<typeof import('react')>()),
	useSyncExternalStore: (_subscribe: unknown, get: () => unknown) => get(),
}))
const read = () => useLiveTranscript()

const deps = (patch: Partial<ReturnType<Deps['translation']>> = {}, lang = 'pt'): Deps => ({
	preference: () =>
		({
			modelPath: '/models/turbo.bin',
			modelOptions: { lang },
			displayLanguage: 'pt-BR',
			gpuDevice: null,
			noGpu: false,
			unloadTimeoutMinutes: 5,
		}) as never,
	settings: () => ({ enabled: true, engine: 'auto' }),
	translation: () => ({ auto: true, live: true, targetLanguage: 'en', engine: 'offline', ...patch }),
})

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
let session = 0
let sid = 's0'
const event = (payload: Record<string, unknown>) => ({ sessionId: sid, ...payload }) as StreamEvent

describe('the live transcript as a stream', () => {
	beforeEach(() => {
		tauri.calls = []
		tauri.apple = true
		tauri.startFails = false
		session += 1
		sid = `s${session}`
	})
	afterEach(() => vi.useRealTimers())

	it('starts Apple’s engine on macOS and shows its words as they come', async () => {
		const runner = createLiveRunner(deps())
		runner.begin(sid)
		await flush()
		await flush()
		const start = tauri.calls.find(([cmd]) => cmd === 'live_stream_start')
		expect(start?.[1]).toMatchObject({ sessionId: sid, engine: 'apple', language: 'pt-PT', modelPath: null })
		expect(read().engine).toBe('apple')

		runner.stream(event({ kind: 'volatile', offsetMs: 0, text: 'Em relação' }))
		expect(read().draft).toMatchObject({ index: 0, offsetMs: 0, text: 'Em relação' })

		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 2400, text: 'Em relação à Vermelha, achei uma decisão errada.' }))
		expect(read().pieces).toEqual([expect.objectContaining({ index: 0, offsetMs: 0, text: 'Em relação à Vermelha, achei uma decisão errada.' })])
		expect(read().draft).toBeNull()
		await flush()
		await flush()
		// Portuguese is never translated, whatever language Settings names.
		expect(read().pieces[0].translation).toBeUndefined()

		runner.stream(event({ kind: 'volatile', offsetMs: 2600, text: 'E tudo o que' }))
		expect(read().draft?.index).toBe(1)
	})

	it('translates other languages into Portuguese only', async () => {
		const runner = createLiveRunner(deps({ targetLanguage: 'fr' }, 'en'))
		runner.begin(sid)
		await flush()
		await flush()
		runner.stream(event({ kind: 'volatile', offsetMs: 0, text: 'This is the' }))
		await flush()
		await flush()
		expect(read().draft?.translation).toBe('pt-PT: This is the')
		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 2400, text: 'This is the end of the match.' }))
		await flush()
		await flush()
		expect(read().pieces[0].translation).toBe('pt-PT: This is the end of the match.')
	})

	it('with automatic detection, leaves the Portuguese sentences alone', async () => {
		const runner = createLiveRunner({ ...deps({ targetLanguage: 'en' }, 'auto') })
		runner.begin(sid)
		await flush()
		await flush()
		runner.stream(event({ kind: 'ready', engine: 'nemotron', locale: null }))
		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 2400, text: 'O jogo ficou decidido na segunda parte.' }))
		runner.stream(event({ kind: 'final', offsetMs: 2400, endMs: 5000, text: 'We knew what the plan of the opponent was.' }))
		for (let turn = 0; turn < 6; turn += 1) await flush()
		expect(read().pieces.map((piece) => piece.translation)).toEqual([undefined, 'pt-PT: We knew what the plan of the opponent was.'])
	})

	it('ignores pieces cut for a streamed session', async () => {
		const runner = createLiveRunner(deps())
		runner.begin(sid)
		await flush()
		await flush()
		runner.add({ sessionId: sid, index: 0, path: `/tmp/live-preview/${sid}/00000.wav`, offsetMs: 0, durationMs: 3000 })
		expect(read().pieces).toEqual([])
		expect(tauri.calls.some(([cmd]) => cmd === 'remove_live_piece')).toBe(true)
	})

	it('goes back to pieces when the stream fails before any text', async () => {
		const runner = createLiveRunner(deps())
		runner.begin(sid)
		await flush()
		await flush()
		runner.stream(event({ kind: 'error', code: 'unsupported_locale', message: 'no pt-PT' }))
		expect(read().engine).toBeNull()
		expect(read().error).toBeNull()
		expect(tauri.calls.some(([cmd]) => cmd === 'live_stream_stop')).toBe(true)
		// Words of the dead stream are no longer taken.
		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 1000, text: 'late' }))
		expect(read().pieces).toEqual([])
	})

	it('keeps the piece path when the engine does not start', async () => {
		tauri.startFails = true
		const runner = createLiveRunner(deps())
		runner.begin(sid)
		await flush()
		await flush()
		expect(read().engine).toBeNull()
		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 1000, text: 'ignored' }))
		expect(read().pieces).toEqual([])
	})

	it('takes the last sentences after Stop, until the stream says done', async () => {
		const runner = createLiveRunner(deps({ auto: false }))
		runner.begin(sid)
		await flush()
		await flush()
		runner.stream(event({ kind: 'volatile', offsetMs: 0, text: 'Por favor' }))
		runner.end(sid)
		runner.stream(event({ kind: 'final', offsetMs: 0, endMs: 1500, text: 'Por favor, vou fazer aquela coisa.' }))
		expect(read().pieces.map((piece) => piece.text)).toEqual(['Por favor, vou fazer aquela coisa.'])
		runner.stream(event({ kind: 'done' }))
		runner.stream(event({ kind: 'final', offsetMs: 2000, endMs: 2500, text: 'after done' }))
		expect(read().pieces).toHaveLength(1)
		expect(read().draft).toBeNull()
	})

	it('offers Nemotron when neither engine is there', async () => {
		tauri.apple = false
		const runner = createLiveRunner(deps())
		runner.begin(sid)
		await flush()
		await flush()
		await flush()
		expect(tauri.calls.some(([cmd]) => cmd === 'live_stream_start')).toBe(false)
		expect(read().offerStreamModel).toBe(true)
	})

	it('cuts pieces as before with the classic engine', async () => {
		const runner = createLiveRunner({ ...deps(), settings: () => ({ enabled: true, engine: 'classic' }) })
		runner.begin(sid)
		await flush()
		await flush()
		expect(tauri.calls.some(([cmd]) => cmd === 'live_stream_apple_check')).toBe(false)
	})
})
