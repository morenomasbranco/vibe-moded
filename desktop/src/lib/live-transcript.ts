import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import { m } from '~/paraglide/messages.js'
import type { Preference } from '~/providers/preference'
import { createClient } from './ai'
import * as config from './config'
import { runsOnCpuHere } from './gpu-memory'
import { createLanguageGuard, detectSpokenLanguage } from './live-language'
import { withoutUnsupportedOptions } from './model'
import type { RecordingController } from './recording-controller'
import type { Segment } from './transcript'
import { detectSentenceLanguage, translateOffline } from './offline-translation'
import {
	engineOf,
	translateText,
	useLiveTranscriptSettings,
	useTranslationSettings,
	type LiveTranscriptSettings,
	type TranslationSettings,
} from './translation'

/**
 * The transcript of a recording while it is being made.
 *
 * The recorder cuts the audio into short pieces at quiet moments (`record_live_preview`); each is
 * transcribed in turn with the loaded model and, when the user asked for it, translated with the
 * AI connection. The final transcript is still made from the whole recording once it stops; this
 * one is only for reading along. State lives outside React so it survives page changes.
 */

export interface LivePiece {
	index: number
	offsetMs: number
	/** null while the piece waits for the engine. */
	text: string | null
	/** undefined: not asked for; null: on its way. */
	translation?: string | null
	translationLanguage?: string
}

/** Added: the words of the piece still being spoken, shown until the piece itself is ready. */
export interface LiveDraft {
	index: number
	offsetMs: number
	text: string
	translation?: string
}

export interface LiveTranscriptSnapshot {
	sessionId: string | null
	pieces: LivePiece[]
	draft: LiveDraft | null
	/** A piece is with the engine right now. */
	transcribing: boolean
	/** Why the preview cannot work (no model, engine failure), shown once in the panel. */
	error: string | null
}

interface PiecePayload {
	sessionId: string
	index: number
	path: string
	offsetMs: number
	durationMs: number
}

const EMPTY: LiveTranscriptSnapshot = { sessionId: null, pieces: [], draft: null, transcribing: false, error: null }

let snapshot: LiveTranscriptSnapshot = EMPTY
const listeners = new Set<() => void>()

function update(patch: Partial<LiveTranscriptSnapshot>) {
	snapshot = { ...snapshot, ...patch }
	listeners.forEach((listener) => listener())
}

function updatePiece(sessionId: string, index: number, patch: Partial<LivePiece>) {
	if (snapshot.sessionId !== sessionId) return
	update({ pieces: snapshot.pieces.map((piece) => (piece.index === index ? { ...piece, ...patch } : piece)) })
}

function removePiece(sessionId: string, index: number) {
	if (snapshot.sessionId !== sessionId) return
	update({ pieces: snapshot.pieces.filter((piece) => piece.index !== index) })
}

/** Added: a piece is done, so the draft of it (or of an earlier one) has served. */
function settleDraft(sessionId: string, index: number) {
	if (snapshot.sessionId === sessionId && snapshot.draft && snapshot.draft.index <= index) update({ draft: null })
}

function subscribe(listener: () => void) {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export function useLiveTranscript() {
	return useSyncExternalStore(subscribe, () => snapshot)
}

/** What Copy takes from the live transcript: everything, only what was said, or only its translation. */
export type LiveCopyPart = 'both' | 'original' | 'translation'

/**
 * Whole live transcript as plain text, for copying: each piece as heard, its translation under it.
 * Added: or only one of the two; a piece already in the target language is its own translation.
 */
export function liveTranscriptText(pieces: LivePiece[], part: LiveCopyPart = 'both') {
	const lines = (piece: LivePiece) => {
		if (part === 'original') return [piece.text]
		if (part === 'translation') return [piece.translation?.trim() ? piece.translation : piece.text]
		return [piece.text, piece.translation !== piece.text ? piece.translation : null]
	}
	return pieces
		.map((piece) => lines(piece).filter((text): text is string => Boolean(text?.trim())).join('\n'))
		.filter(Boolean)
		.join(part === 'both' ? '\n\n' : '\n')
}

function piecesText(segments: Segment[]) {
	return segments
		.map((segment) => segment.text.trim())
		.filter(Boolean)
		.join(' ')
		.replace(/\s+/g, ' ')
		.trim()
}

/** Whisper's usual inventions for silence or noise, never worth showing on their own. */
const HALLUCINATIONS = /^(\[.*\]|\(.*\)|thank you\.?|thanks for watching!?|obrigad[oa]\.?|you|\.+|…)$/i

interface Deps {
	preference: () => Preference
	settings: () => LiveTranscriptSettings
	translation: () => TranslationSettings
}

/** The session's text so far, to recognise the language spoken from more than one short piece. */
function heardSoFar(sessionId: string) {
	if (snapshot.sessionId !== sessionId) return ''
	return snapshot.pieces
		.map((piece) => piece.text ?? '')
		.join(' ')
		.slice(-2_000)
}

/**
 * Each piece is translated from the language it was said in, as people switch languages; a piece
 * too short to tell goes by everything heard so far.
 */
async function translateLivePiece(text: string, language: string, sessionId: string) {
	const source = await detectSentenceLanguage(text)
	return (await translateOffline([text], language, source ? { source } : { sample: heardSoFar(sessionId) }))[0]
}

/** Runs the pieces of the current session one at a time, then their translations one at a time. */
function createRunner(deps: Deps) {
	let queue: PiecePayload[] = []
	let running = false
	let loadedFor: string | null = null
	let translations: Promise<void> = Promise.resolve()
	let translationErrorShown = false
	let fallingBehind = false
	let guard = createLanguageGuard([])
	let recording = false

	/** Added: pieces are short so the text follows the speaker; while two or more wait for the
	 * engine they get longer, until it catches up. */
	function setFallingBehind(behind: boolean) {
		if (fallingBehind === behind) return
		fallingBehind = behind
		void invoke('set_live_preview_falling_behind', { behind }).catch((error) => console.error('set_live_preview_falling_behind failed:', error))
	}

	async function ensureModel(sessionId: string) {
		if (loadedFor === sessionId) return
		const preference = deps.preference()
		if (!preference.modelPath) throw new Error(m.noModelSelected())
		await invoke('load_model', {
			modelPath: preference.modelPath,
			gpuDevice: preference.gpuDevice,
			noGpu: preference.noGpu || runsOnCpuHere(preference.modelPath),
			unloadTimeoutMinutes: preference.unloadTimeoutMinutes,
		})
		loadedFor = sessionId
	}

	async function options(path: string) {
		const preference = deps.preference()
		const requiresVad = preference.modelMetadata?.capabilities.requires_vad ?? false
		const modelsFolder = requiresVad ? await invoke<string>('get_models_folder') : null
		const options = withoutUnsupportedOptions(preference.modelOptions, preference.modelMetadata?.capabilities)
		return {
			path,
			...options,
			// Added: live, the fastest decoding; the full transcription keeps the user's settings.
			sampling_strategy: 'greedy' as const,
			best_of: 1,
			beam_size: undefined,
			// Live, each piece is written in the language it was spoken in, whatever language the full
			// transcription is set to: a fixed language makes the engine translate it, badly.
			...(preference.modelMetadata?.capabilities.language_detection ? { lang: 'auto' } : {}),
			...(requiresVad ? { vad_model: `${modelsFolder}/${config.vadModelFilename}` } : {}),
		}
	}

	function translate(sessionId: string, index: number, text: string) {
		const settings = deps.translation()
		// Only once the user turned translation on: it needs an AI connection, which a fresh install has not.
		if (!settings.auto || !settings.live || !settings.targetLanguage.trim()) return
		const language = settings.targetLanguage
		updatePiece(sessionId, index, { translation: null, translationLanguage: language })
		translations = translations.then(async () => {
			if (snapshot.sessionId !== sessionId) return
			try {
				const translated =
					engineOf(settings) === 'offline'
						? await translateLivePiece(text, language, sessionId)
						: await translateText(createClient(deps.preference().ai.connection), text, language)
				updatePiece(sessionId, index, { translation: translated || text })
			} catch (error) {
				console.error('live translation failed:', error)
				updatePiece(sessionId, index, { translation: undefined })
				if (!translationErrorShown) {
					translationErrorShown = true
					toast.error(engineOf(settings) === 'offline' ? m.liveTranslationFailedOffline() : m.liveTranslationFailed(), {
						position: 'bottom-center',
						description: String(error instanceof Error ? error.message : error).slice(0, 200),
					})
				}
			}
		})
	}

	/** Added: with automatic detection, a piece in a stray language is transcribed again in the
	 * language heard last (see `live-language.ts`). */
	async function transcribePiece(piece: PiecePayload) {
		const pieceOptions = await options(piece.path)
		if (!('lang' in pieceOptions) || pieceOptions.lang !== 'auto') {
			return piecesText(await invoke<Segment[]>('transcribe_live_preview', { options: pieceOptions }))
		}
		try {
			const text = piecesText(await invoke<Segment[]>('transcribe_live_preview', { options: pieceOptions, keep: true }))
			const retryIn = guard.judge(await detectSpokenLanguage(text))
			if (!retryIn) return text
			return piecesText(await invoke<Segment[]>('transcribe_live_preview', { options: { ...pieceOptions, lang: retryIn } }))
		} finally {
			void invoke('remove_live_piece', { path: piece.path }).catch(() => {})
		}
	}

	async function run() {
		if (running) return
		running = true
		try {
			while (queue.length > 0) {
				const piece = queue.shift()!
				if (snapshot.sessionId !== piece.sessionId) {
					continue
				}
				update({ transcribing: true })
				try {
					await ensureModel(piece.sessionId)
					const text = await transcribePiece(piece)
					if (!text || HALLUCINATIONS.test(text)) {
						removePiece(piece.sessionId, piece.index)
					} else {
						updatePiece(piece.sessionId, piece.index, { text })
						translate(piece.sessionId, piece.index, text)
					}
					settleDraft(piece.sessionId, piece.index)
				} catch (error) {
					const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as { code: unknown }).code) : ''
					removePiece(piece.sessionId, piece.index)
					settleDraft(piece.sessionId, piece.index)
					// Busy: a file is being transcribed; the piece is skipped, nothing is wrong.
					if (code !== 'busy') {
						console.error('live transcription failed:', error)
						const message =
							typeof error === 'object' && error !== null && 'message' in error ? String((error as { message: unknown }).message) : String(error)
						if (snapshot.sessionId === piece.sessionId) update({ error: message })
					}
				}
			}
		} finally {
			running = false
			setFallingBehind(false)
			update({ transcribing: false })
			requestDraft()
		}
	}

	/** Added: with nothing waiting, ask the recorder for the words being spoken right now. */
	function requestDraft() {
		if (!recording || running || queue.length > 0 || !snapshot.sessionId || !deps.settings().enabled) return
		void invoke('request_live_draft').catch(() => {})
	}

	/** Added: transcribe a draft, unless a real piece came first; pieces always go first. */
	async function runDraft(draft: PiecePayload) {
		if (running || queue.length > 0 || snapshot.sessionId !== draft.sessionId) {
			void invoke('remove_live_piece', { path: draft.path }).catch(() => {})
			return
		}
		running = true
		try {
			await ensureModel(draft.sessionId)
			const draftOptions = await options(draft.path)
			const heard = guard.lastHeard()
			const lang = 'lang' in draftOptions && draftOptions.lang === 'auto' && heard ? heard : draftOptions.lang
			const text = piecesText(await invoke<Segment[]>('transcribe_live_preview', { options: { ...draftOptions, lang } }))
			const done = snapshot.pieces.some((piece) => piece.index >= draft.index && piece.text !== null)
			if (snapshot.sessionId !== draft.sessionId || done) return
			if (!text || HALLUCINATIONS.test(text)) {
				update({ draft: null })
				return
			}
			update({ draft: { index: draft.index, offsetMs: draft.offsetMs, text } })
			translateDraft(draft.sessionId, draft.index, text)
		} catch {
			// A draft is only a preview of a preview: the piece will follow.
		} finally {
			running = false
			if (queue.length > 0) void run()
			else window.setTimeout(requestDraft, 150)
		}
	}

	/** Added: offline translation is quick enough to follow the draft too. */
	function translateDraft(sessionId: string, index: number, text: string) {
		const settings = deps.translation()
		if (!settings.auto || !settings.live || !settings.targetLanguage.trim() || engineOf(settings) !== 'offline') return
		void translateLivePiece(text, settings.targetLanguage, sessionId)
			.then((translation) => {
				if (snapshot.sessionId === sessionId && snapshot.draft?.index === index && snapshot.draft.text === text) {
					update({ draft: { ...snapshot.draft, translation } })
				}
			})
			.catch(() => {})
	}

	return {
		/** A new recording: start over. */
		begin(sessionId: string) {
			if (snapshot.sessionId === sessionId) return
			queue = []
			translationErrorShown = false
			setFallingBehind(false)
			const preference = deps.preference()
			guard = createLanguageGuard([preference.modelOptions.lang, 'en', deps.translation().targetLanguage])
			update({ ...EMPTY, sessionId })
			recording = true
			window.setTimeout(requestDraft, 1_000)
		},
		/** The recording stopped: what was not transcribed yet is dropped, the text stays on screen. */
		end(sessionId: string) {
			recording = false
			const dropped = queue.filter((piece) => piece.sessionId === sessionId)
			queue = queue.filter((piece) => piece.sessionId !== sessionId)
			if (dropped.length > 0 && snapshot.sessionId === sessionId) {
				const indexes = new Set(dropped.map((piece) => piece.index))
				update({ pieces: snapshot.pieces.filter((piece) => !indexes.has(piece.index)) })
			}
			void invoke('discard_live_preview', { sessionId }).catch(() => {})
		},
		draft(payload: PiecePayload) {
			void runDraft(payload)
		},
		add(piece: PiecePayload) {
			if (!deps.settings().enabled || snapshot.sessionId !== piece.sessionId) {
				void invoke('discard_live_preview', { sessionId: piece.sessionId }).catch(() => {})
				return
			}
			update({ pieces: [...snapshot.pieces, { index: piece.index, offsetMs: piece.offsetMs, text: null }].sort((a, b) => a.index - b.index) })
			queue.push(piece)
			if (queue.length >= 2) setFallingBehind(true)
			void run()
		},
	}
}

/**
 * Mounted once, beside the recording controller: tells the recorder whether to cut pieces, and
 * turns the pieces of the running recording into text.
 */
export function useLiveTranscriptService(controller: RecordingController, preference: Preference) {
	const [settings] = useLiveTranscriptSettings()
	const [translation] = useTranslationSettings()
	const refs = useRef({ preference, settings, translation })
	refs.current = { preference, settings, translation }
	const runnerRef = useRef<ReturnType<typeof createRunner> | null>(null)
	if (!runnerRef.current) {
		runnerRef.current = createRunner({
			preference: () => refs.current.preference,
			settings: () => refs.current.settings,
			translation: () => refs.current.translation,
		})
	}

	useEffect(() => {
		void invoke('set_live_preview', { enabled: settings.enabled }).catch((error) => console.error('set_live_preview failed:', error))
	}, [settings.enabled])

	useEffect(() => {
		const runner = runnerRef.current!
		let current: string | null = null
		const follow = () => {
			const { phase, sessionId } = controller.getSnapshot()
			if (phase === 'recording' && sessionId && sessionId !== current) {
				current = sessionId
				runner.begin(sessionId)
			} else if (phase !== 'recording' && current) {
				runner.end(current)
				current = null
			}
		}
		follow()
		const unsubscribe = controller.subscribe(follow)
		const unlisten = listen<PiecePayload>('record_live_preview', (event) => {
			if (event.payload.sessionId === current) runner.add(event.payload)
			else void invoke('discard_live_preview', { sessionId: event.payload.sessionId }).catch(() => {})
		})
		const unlistenDraft = listen<PiecePayload>('record_live_draft', (event) => {
			if (event.payload.sessionId === current) runner.draft(event.payload)
			else void invoke('remove_live_piece', { path: event.payload.path }).catch(() => {})
		})
		return () => {
			unsubscribe()
			void unlisten.then((stop) => stop())
			void unlistenDraft.then((stop) => stop())
		}
	}, [controller])
}
