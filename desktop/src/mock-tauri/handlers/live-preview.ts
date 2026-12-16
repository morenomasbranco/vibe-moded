// Mock of the live preview (added): while a mock recording runs, a piece is announced every few
// seconds and "transcribed" into the next line of a short meeting, so the live transcript panel
// and its translation can be tried in a browser.
import { emitMockEvent } from '../event-bus'
import type { CommandHandlerMap } from '../types'
import { recorderHandlers } from './recorder'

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

export const livePreviewHandlers: CommandHandlerMap = {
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
