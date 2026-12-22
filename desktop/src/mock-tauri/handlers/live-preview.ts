// Mock of the live preview (added): while a mock recording runs, a piece is announced every few
// seconds and "transcribed" into the next line of a short meeting, so the live transcript panel
// and its translation can be tried in a browser. With `localStorage['mock-live'] = 'match'` it is the
// commentary of a football match instead, all of it in about a minute and a half.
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

/** An invented match, said the way a commentator says it and written the way an engine hears it. */
export const MOCK_MATCH_LINES = [
	'Boa noite, estamos no Estádio da Luz para mais um Benfica Sporting, jogo grande da décima segunda jornada.',
	'As equipas já estão no relvado, tudo pronto para o pontapé de saída.',
	'Apita o árbitro e começa o jogo, sai com bola o Benfica.',
	'Cinco minutos de jogo, o Sporting a ter mais bola nesta fase inicial.',
	'Trincão na direita, vem para dentro, remata e a bola sai ao lado da baliza de Trubin.',
	'Minuto onze, canto para o Benfica, vai bater Kökçü.',
	'Cabeceamento de Otamendi por cima da trave, primeiro aviso dos encarnados.',
	'São sessenta e um mil duzentos e quatro espetadores esta noite no Estádio da Luz.',
	'Dezoito minutos, Gyökeres arranca pela esquerda mas está em fora de jogo.',
	'Falta dura de Hjulmand sobre Aursnes no meio-campo.',
	'Cartão amarelo para Hjulmand, o primeiro do encontro.',
	'Vinte e três minutos, Aursnes cruza da direita, aparece Pavlidis e é golo, golo do Benfica!',
	'Pavlidis de cabeça, assistência de Aursnes, está feito o um a zero para o Benfica.',
	'Reage o Sporting, grande oportunidade para Gyökeres na cara de Trubin, e que grande defesa do guarda-redes!',
	'Estamos no minuto trinta e um, Trincão remata de fora da área e a bola bate na trave!',
	'Atenção, Carreras está no chão, vai entrar a equipa médica do Benfica.',
	'Carreras recebe assistência médica junto à linha lateral, mas parece que vai continuar.',
	'Trinta e nove minutos, pede-se penálti na área do Benfica e o árbitro está a ouvir o VAR.',
	'O VAR está a analisar uma possível grande penalidade por mão de António Silva.',
	'O árbitro foi ver as imagens e não há penálti, segue o jogo.',
	'Três minutos de compensação nesta primeira parte.',
	'Apita o árbitro, intervalo na Luz, o Benfica vence por um a zero.',
	'Começa a segunda parte, agora com bola para o Sporting.',
	'Há substituição no Sporting, sai Morita e entra Daniel Bragança.',
	'Cinquenta e quatro minutos, Gyökeres recebe na área, roda e remata, golo do Sporting!',
	'Está feito o empate por Gyökeres, com assistência de Pedro Gonçalves, um a um.',
	'Canto para o Sporting, Trincão bate curto e a defesa do Benfica alivia.',
	'Sessenta e dois minutos, no Benfica sai Akturkoglu e entra Di María.',
	'Di María remata em arco e Rui Silva defende para canto.',
	'Minuto sessenta e sete, falta de Diomande sobre Pavlidis dentro da área, penálti para o Benfica!',
	'Cartão amarelo para Diomande.',
	'Pavlidis parte para a bola e é golo! Pavlidis de penálti, dois a um para o Benfica.',
	'Setenta e cinco minutos, golo do Sporting, mas está anulado, Gyökeres estava em fora de jogo.',
	'O VAR confirma a decisão, golo anulado ao Sporting.',
	'Oitenta e um minutos, segundo cartão amarelo para Hjulmand, está expulso, o Sporting fica com dez.',
	'Grande oportunidade para o Benfica, Di María isolado atira ao poste!',
	'Oitenta e oito minutos, contra-ataque do Benfica, Aursnes serve Schjelderup e é golo, golo do Benfica!',
	'Schjelderup faz o três a um, está praticamente decidido.',
	'O quarto árbitro dá cinco minutos de compensação.',
	'Final do jogo na Luz, o Benfica vence o Sporting por três a um.',
	'Grande noite para os encarnados, que sobem ao primeiro lugar.',
]

const isMatch = () => localStorage.getItem('mock-live') === 'match'

/** What is said as line `at`: the meeting goes round, a match ends. */
function mockLine(at: number): string | undefined {
	return isMatch() ? MOCK_MATCH_LINES[at] : MOCK_LIVE_LINES[at % MOCK_LIVE_LINES.length][0]
}

/** The mock "model" that translates: known lines from the table, anything else marked as translated. */
export function mockTranslate(text: string) {
	if (MOCK_MATCH_LINES.includes(text.trim())) return text.trim()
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
/** Ninety minutes of football in ninety seconds. */
const MATCH_WORD_MS = 170
let streamSession: string | null = null
let streamTimer: number | null = null

function emitStream(sessionId: string, event: Record<string, unknown>) {
	emitMockEvent('live_stream', { sessionId, ...event })
}

function runStream(sessionId: string, engine: string, locale: string | null) {
	if (streamTimer !== null) window.clearInterval(streamTimer)
	streamSession = sessionId
	emitStream(sessionId, { kind: 'ready', engine, locale })
	const wordMs = isMatch() ? MATCH_WORD_MS : WORD_MS
	const gapMs = isMatch() ? 0 : 400
	let line = 0
	let word = 0
	let lineStart = 0
	let elapsed = 0
	const flush = (words: string[]) => {
		if (word > 0) emitStream(sessionId, { kind: 'final', offsetMs: lineStart, endMs: elapsed, text: words.slice(0, word).join(' ') })
	}
	streamTimer = window.setInterval(() => {
		const state = recorderHandlers.recording_state({}) as { state: string; sessionId?: string }
		const words = mockLine(line)?.split(' ') ?? []
		if (state.state !== 'recording' || state.sessionId !== sessionId || streamSession !== sessionId) {
			flush(words)
			emitStream(sessionId, { kind: 'done' })
			window.clearInterval(streamTimer!)
			streamTimer = null
			if (streamSession === sessionId) streamSession = null
			return
		}
		if (words.length === 0) return
		elapsed += wordMs
		word += 1
		if (word >= words.length) {
			emitStream(sessionId, { kind: 'final', offsetMs: lineStart, endMs: elapsed, text: words.join(' ') })
			line += 1
			word = 0
			lineStart = elapsed + gapMs
			elapsed = lineStart
			return
		}
		emitStream(sessionId, { kind: 'volatile', offsetMs: lineStart, text: words.slice(0, word).join(' ') })
	}, wordMs)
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
		const text = mockLine(piece)
		if (!text) return []
		const spoken = path.includes('/draft-')
			? text
					.split(' ')
					.slice(0, Math.ceil(text.split(' ').length / 2))
					.join(' ')
			: text
		return [{ start: 0, stop: 350, text: ` ${spoken}` }]
	},
	remove_live_piece: () => undefined,
	discard_live_preview: () => undefined,
}
