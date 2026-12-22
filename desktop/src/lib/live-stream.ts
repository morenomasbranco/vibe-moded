import { invoke } from '@tauri-apps/api/core'
import * as os from '@tauri-apps/plugin-os'
import { catalogFilename, type CatalogModel } from './model-catalog'
import { bundledCatalog } from './model-catalog-source'
import { lsFiles } from './fs'
import { getModelsFolder } from './model'

/**
 * Added: the live transcript as a continuous stream, the way Apple Notes follows a speaker.
 *
 * On macOS 26 the recorder hands its audio to Apple's on-device engine; elsewhere (or when Apple
 * lacks the language) to Nemotron 3.5 ASR Streaming in vibe-server. Both send provisional words
 * as they are spoken (`volatile`) and settled sentences (`final`) as the `live_stream` event. With
 * neither available the live transcript keeps cutting pieces and transcribing them one by one.
 * Contract: plans/live-streaming/PLAN.md.
 */

export type LiveEngine = 'apple' | 'nemotron'

/** The streaming model in the catalog, for Windows, Linux and Macs without Apple's engine. */
export const NEMOTRON_STREAM_MODEL_ID = 'nemotron-3.5-asr-streaming-0.6b'

export type StreamEvent =
	| { sessionId: string; kind: 'ready'; engine: LiveEngine; locale: string | null }
	| { sessionId: string; kind: 'installing' }
	| { sessionId: string; kind: 'volatile'; offsetMs: number; text: string }
	| { sessionId: string; kind: 'final'; offsetMs: number; endMs: number; text: string }
	| { sessionId: string; kind: 'error'; code: string; message: string }
	| { sessionId: string; kind: 'done' }

export interface AppleCheck {
	available: boolean
	locale: string | null
	installed: boolean
	reason: string | null
}

export interface StreamChoice {
	engine: LiveEngine
	/** A BCP 47 locale for Apple, the model's language code (or `auto`) for Nemotron. */
	language: string
	modelPath: string | null
}

export interface StreamPreference {
	/** The language the recording is transcribed in: a code such as `pt`, or `auto`. */
	lang: string | null | undefined
	/** The app's own language, e.g. `pt-BR`, for `auto`. */
	displayLanguage: string
	gpuDevice: number | null
	noGpu: boolean
	unloadTimeoutMinutes: number
}

export function streamModel(): CatalogModel | null {
	return bundledCatalog.models.find((model) => model.id === NEMOTRON_STREAM_MODEL_ID) ?? null
}

/**
 * The locale Apple's engine is asked for. Portuguese is Portugal's: this build is for a Portuguese
 * newsroom, and Apple's engine picks the nearest supported locale when it has no pt-PT.
 */
export function appleLocaleFor(lang: string | null | undefined, fallback: string): string {
	const code = (lang ?? '').trim()
	if (!code || code === 'auto') {
		const base = fallback.trim() || 'en-US'
		return base.toLowerCase().startsWith('pt') ? 'pt-PT' : base
	}
	if (code.includes('-')) return code
	if (code.toLowerCase() === 'pt') return 'pt-PT'
	return code.toLowerCase()
}

/** Nemotron takes the recording's language when it knows it, and recognises it by itself otherwise. */
export function nemotronLanguageFor(lang: string | null | undefined, languages: string[]): string {
	const primary = (lang ?? '').trim().toLowerCase().split('-')[0]
	return primary && languages.includes(primary) ? primary : 'auto'
}

export interface ChooseDeps {
	platform: string
	appleCheck: (locale: string) => Promise<AppleCheck>
	/** The path of the downloaded Nemotron model, or null. */
	nemotronPath: () => Promise<string | null>
}

/** Apple first on macOS, then Nemotron when its file is there; null means the piece path. */
export async function chooseStreamEngine(preference: StreamPreference, deps: ChooseDeps): Promise<StreamChoice | null> {
	if (deps.platform === 'macos') {
		const locale = appleLocaleFor(preference.lang, preference.displayLanguage || navigatorLanguage())
		try {
			const check = await deps.appleCheck(locale)
			if (check.available) return { engine: 'apple', language: check.locale ?? locale, modelPath: null }
		} catch (error) {
			console.warn('[live] Apple speech check failed:', error)
		}
	}
	const modelPath = await deps.nemotronPath().catch(() => null)
	if (!modelPath) return null
	return { engine: 'nemotron', language: nemotronLanguageFor(preference.lang, streamModel()?.languages ?? []), modelPath }
}

function navigatorLanguage() {
	return typeof navigator === 'undefined' ? 'en-US' : navigator.language
}

/** The Nemotron file in the models folder, if it was downloaded. */
export async function findNemotronModel(): Promise<string | null> {
	const model = streamModel()
	if (!model) return null
	const filename = catalogFilename(model).toLowerCase()
	const folder = await getModelsFolder()
	const files = await lsFiles(folder)
	const found = files.find((file) => file.name.toLowerCase() === filename)
	return found ? found.path : null
}

function currentPlatform(): string {
	try {
		return os.platform()
	} catch {
		return 'unknown'
	}
}

/** The real choice: the backend's Apple check, the models folder. */
export function chooseDeps(): ChooseDeps {
	return {
		platform: currentPlatform(),
		appleCheck: (locale) => invoke<AppleCheck>('live_stream_apple_check', { locale }),
		nemotronPath: findNemotronModel,
	}
}

export async function startStream(sessionId: string, choice: StreamChoice, preference: StreamPreference) {
	await invoke('live_stream_start', {
		sessionId,
		engine: choice.engine,
		language: choice.language,
		modelPath: choice.modelPath,
		gpuDevice: preference.gpuDevice,
		noGpu: preference.noGpu,
		unloadTimeoutMinutes: preference.unloadTimeoutMinutes,
	})
}

export function stopStream(sessionId: string) {
	return invoke('live_stream_stop', { sessionId }).catch((error) => console.error('live_stream_stop failed:', error))
}
