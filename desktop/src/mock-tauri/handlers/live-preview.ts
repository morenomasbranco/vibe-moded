// Mock of the live preview (added): while a mock recording runs, a piece is announced every few
// seconds and "transcribed" into the next line of a short meeting, so the live transcript panel
// and its translation can be tried in a browser.
import { emitMockEvent } from '../event-bus'
import type { CommandHandlerMap } from '../types'
import { recorderHandlers } from './recorder'
import { mockPlatform } from '../state'

export const MOCK_LIVE_LINES: [string, string][] = [
	['Good morning everyone, thanks for joining the call.', 'Bom dia a todos, obrigado por participarem na chamada.'],
	['Today we will review the quarterly results and the launch plan.', 'Hoje vamos rever os resultados trimestrais e o plano de lançamento.'],
	['Sales grew twelve percent compared to last quarter.', 'As vendas cresceram doze por cento face ao trimestre anterior.'],
	['We still need to finish the release notes before Thursday.', 'Ainda precisamos de terminar as notas de lançamento antes de quinta-feira.'],
	["Let's move the launch to Thursday so the website ships together.", 'Vamos passar o lançamento para quinta-feira para que o site saia ao mesmo tempo.'],
]

/** The mock "model" that translates: known lines from the table, anything else marked as translated. */
export function mockTranslate(text: string) {
	const known = MOCK_LIVE_LINES.find(([english]) => english === text.trim())
	return known ? known[1] : `(PT) ${text.trim()}`
}

const PIECE_MS = 3500
let enabled = false
let timer: number | null = null
let index = 0
let lastSession: string | null = null

function tick() {
	const state = recorderHandlers.recording_state({}) as { state: string; sessionId?: string }
	if (!enabled || state.state !== 'recording' || !state.sessionId) return
	// Added: a streamed session gets words, not pieces.
	if (state.sessionId === streamSession) return
	if (state.sessionId !== lastSession) {
		lastSession = state.sessionId
		index = 0
	}
	emitMockEvent('record_live_preview', {
		sessionId: state.sessionId,
		index,
		path: `/mock/live-preview/${state.sessionId}/${String(index).padStart(5, '0')}.wav`,
		offsetMs: index * PIECE_MS,
		durationMs: PIECE_MS,
	})
	index += 1
}

// Added: the continuous engines. Words of the mock meeting arrive one by one as `volatile`, each
// line closes as a `final`, and Stop flushes the line in progress and says `done`.
const WORD_MS = 280
let streamSession: string | null = null
let streamTimer: number | null = null

function emitStream(sessionId: string, event: Record<string, unknown>) {
	emitMockEvent('live_stream', { sessionId, ...event })
}

function runStream(sessionId: string, engine: string, locale: string | null) {
	if (streamTimer !== null) window.clearInterval(streamTimer)
	streamSession = sessionId
	emitStream(sessionId, { kind: 'ready', engine, locale })
	let line = 0
	let word = 0
	let lineStart = 0
	let elapsed = 0
	const flush = (words: string[]) => {
		if (word > 0) emitStream(sessionId, { kind: 'final', offsetMs: lineStart, endMs: elapsed, text: words.slice(0, word).join(' ') })
	}
	streamTimer = window.setInterval(() => {
		const state = recorderHandlers.recording_state({}) as { state: string; sessionId?: string }
		const words = MOCK_LIVE_LINES[line % MOCK_LIVE_LINES.length][0].split(' ')
		if (state.state !== 'recording' || state.sessionId !== sessionId || streamSession !== sessionId) {
			flush(words)
			emitStream(sessionId, { kind: 'done' })
			window.clearInterval(streamTimer!)
			streamTimer = null
			if (streamSession === sessionId) streamSession = null
			return
		}
		elapsed += WORD_MS
		word += 1
		if (word >= words.length) {
			emitStream(sessionId, { kind: 'final', offsetMs: lineStart, endMs: elapsed, text: words.join(' ') })
			line += 1
			word = 0
			lineStart = elapsed + 400
			elapsed = lineStart
			return
		}
		emitStream(sessionId, { kind: 'volatile', offsetMs: lineStart, text: words.slice(0, word).join(' ') })
	}, WORD_MS)
}

export const livePreviewHandlers: CommandHandlerMap = {
	live_stream_apple_check: (args) => {
		const locale = String(args?.locale ?? 'en-US')
		const available = mockPlatform === 'macos'
		return { available, locale: available ? locale : null, installed: available, reason: available ? null : 'not macOS' }
	},
	live_stream_start: (args) => {
		const sessionId = String(args?.sessionId ?? '')
		const engine = String(args?.engine ?? 'apple')
		runStream(sessionId, engine, engine === 'apple' ? String(args?.language ?? '') : null)
	},
	live_stream_stop: (args) => {
		if (streamSession === String(args?.sessionId ?? '')) streamSession = null
	},
	set_live_preview: (args) => {
		enabled = Boolean(args?.enabled)
		if (timer === null) timer = window.setInterval(tick, PIECE_MS)
	},
	set_live_preview_falling_behind: () => {},
	// The words of the line being spoken: the first half of the next line, a moment later.
	request_live_draft: () => {
		window.setTimeout(() => {
			const state = recorderHandlers.recording_state({}) as { state: string; sessionId?: string }
			if (!enabled || state.state !== 'recording' || !state.sessionId || state.sessionId !== lastSession) return
			emitMockEvent('record_live_draft', {
				sessionId: state.sessionId,
				index,
				path: `/mock/live-preview/${state.sessionId}/draft-${String(index).padStart(5, '0')}.wav`,
				offsetMs: index * PIECE_MS,
				durationMs: 1000,
			})
		}, 700)
	},
	transcribe_live_preview: async (args) => {
		const path = String((args?.options as { path?: string })?.path ?? '')
		const piece = Number(/(\d+)\.wav$/.exec(path)?.[1] ?? 0)
		await new Promise((resolve) => setTimeout(resolve, 600))
		const [text] = MOCK_LIVE_LINES[piece % MOCK_LIVE_LINES.length]
		const spoken = path.includes('/draft-') ? text.split(' ').slice(0, Math.ceil(text.split(' ').length / 2)).join(' ') : text
		return [{ start: 0, stop: 350, text: ` ${spoken}` }]
	},
	remove_live_piece: () => undefined,
	discard_live_preview: () => undefined,
}
