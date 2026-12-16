import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { toast } from 'sonner'
import { isEuropeanPortuguese, toEuropeanPortuguese } from '~/lib/european-portuguese'
import { fixPortuguesePhrases } from '~/lib/portuguese-phrases'
import { asSentence } from '~/lib/sentence-form'
import { m } from '~/paraglide/messages.js'

/**
 * Added: free translation that runs on this computer, with Mozilla's engine (the one Firefox
 * translates pages with). No account, no key, no connection once the language's files are here.
 *
 * The app downloads the engine and one small model per direction (about 40 MB for a language,
 * once) through `offline_translation_files`; the engine itself runs in a worker
 * (`public/offline-translation/engine.worker.js`). Every model goes between English and another
 * language, so two other languages are translated through English.
 */

export interface OfflineModelFiles {
	from: string
	to: string
	model: string
	lex: string | null
	vocab: string | null
	srcvocab: string | null
	trgvocab: string | null
	precision: string
}

export interface OfflineFiles {
	engine: string
	models: OfflineModelFiles[]
}

export interface DownloadProgress {
	loaded: number
	total: number
}

export const OFFLINE_DOWNLOAD_EVENT = 'offline_translation_download'

export class OfflineTranslationError extends Error {
	constructor(
		readonly code: 'unsupported_language' | 'unknown_language' | 'engine',
		message: string,
	) {
		super(message)
	}
}

/** Codes Mozilla publishes models for (into or out of English). */
// prettier-ignore
const MOZILLA_CODES = [
	'af', 'ar', 'az', 'be', 'bg', 'bn', 'bs', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'eu', 'fa', 'fi', 'fr',
	'gl', 'gu', 'he', 'hi', 'hr', 'hu', 'id', 'is', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'ml', 'mr', 'ms', 'nb', 'nl',
	'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sq', 'sr', 'sv', 'ta', 'te', 'th', 'tl', 'tr', 'ug', 'uk', 'ur', 'vi',
	'zh-Hans', 'zh-Hant',
]

/** Languages the engine translates into (Mozilla's catalog when this was written). */
// prettier-ignore
const TARGETS = new Set([
	'af', 'ar', 'az', 'be', 'bg', 'bn', 'bs', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'et', 'eu', 'fa', 'fi', 'fr',
	'gl', 'gu', 'he', 'hi', 'hr', 'hu', 'id', 'is', 'it', 'ja', 'kn', 'lt', 'lv', 'ml', 'mr', 'ms', 'nb', 'nl', 'pl',
	'pt', 'ro', 'sk', 'sl', 'sq', 'sr', 'sv', 'ta', 'te', 'th', 'tl', 'tr', 'ug', 'uk', 'ur', 'vi', 'zh-Hans', 'zh-Hant',
])

/** Whether the free engine can translate into this language. */
export function offlineSupportsTarget(language: string) {
	const code = mozillaCode(language)
	return code !== null && TARGETS.has(code)
}

const ALIASES: Record<string, string> = {
	zh: 'zh-Hans',
	'zh-cn': 'zh-Hans',
	'zh-sg': 'zh-Hans',
	'zh-hans': 'zh-Hans',
	'zh-tw': 'zh-Hant',
	'zh-hk': 'zh-Hant',
	'zh-mo': 'zh-Hant',
	'zh-hant': 'zh-Hant',
	no: 'nb',
	nn: 'nb',
	fil: 'tl',
	iw: 'he',
	in: 'id',
}

function namesOf(code: string): string[] {
	const names: string[] = []
	for (const locale of ['en', 'pt', 'es', 'fr', 'de', 'it']) {
		try {
			const name = new Intl.DisplayNames([locale], { type: 'language' }).of(code)
			if (name) names.push(name.toLocaleLowerCase())
		} catch {
			// An engine without DisplayNames for this locale: the code still matches.
		}
	}
	return names
}

/**
 * Mozilla's code for a language as the app stores it: a BCP 47 code ("pt-PT", "zh-TW") or a
 * name typed by the user ("Portuguese", "português"). Null when it is none of Mozilla's.
 */
export function mozillaCode(language: string): string | null {
	const value = language.trim()
	if (!value) return null
	const lower = value.toLocaleLowerCase()
	if (ALIASES[lower]) return ALIASES[lower]
	const exact = MOZILLA_CODES.find((code) => code.toLocaleLowerCase() === lower)
	if (exact) return exact
	const base = lower.split(/[-_]/)[0]
	if (ALIASES[base]) return ALIASES[base]
	if (/^[a-z]{2,3}$/.test(base) && MOZILLA_CODES.includes(base)) return base
	// A typed name: "Portuguese (Portugal)" → its first word, compared with the languages' names.
	const name = lower.replace(/\(.*\)/, '').trim()
	return MOZILLA_CODES.find((code) => namesOf(code).some((known) => known === name || known.split(' (')[0] === name)) ?? null
}

/**
 * The language of one sentence, when it is long enough to tell for sure (about 20 characters:
 * "Acho que jogámos bem hoje." is Portuguese, "Yes." could be anything). For recordings where
 * people switch languages.
 */
export async function detectSentenceLanguage(text: string): Promise<string | null> {
	const sample = text.replace(/\s+/g, ' ').trim()
	if (sample.length < 20) return null
	const { eld } = await import('eld/small')
	const result = eld.detect(sample.slice(0, 2_000))
	return result.language && result.isReliable() ? mozillaCode(result.language) : null
}

/** The language of a text, as Mozilla's code; null when it is too short to tell. */
export async function detectLanguage(text: string): Promise<string | null> {
	const sample = text.replace(/\s+/g, ' ').trim().slice(0, 2_000)
	if (sample.length < 3) return null
	const { eld } = await import('eld/small')
	const detected = eld.detect(sample).language
	return detected ? mozillaCode(detected) : null
}

/** Talks to the engine's worker, one request at a time, each answered by its `id`. */
class Engine {
	private worker: Worker | null = null
	private started: Promise<void> | null = null
	private next = 1
	private pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
	private loaded = new Set<string>()

	private request<T>(message: Record<string, unknown>, transfer: Transferable[] = []): Promise<T> {
		const worker = this.worker
		if (!worker) return Promise.reject(new OfflineTranslationError('engine', 'The translation engine is not running'))
		const id = this.next++
		return new Promise<T>((resolve, reject) => {
			this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
			worker.postMessage({ ...message, id }, transfer)
		})
	}

	private stop(error: Error) {
		this.worker?.terminate()
		this.worker = null
		this.started = null
		this.loaded.clear()
		for (const { reject } of this.pending.values()) reject(error)
		this.pending.clear()
	}

	start(enginePath: string): Promise<void> {
		if (this.started) return this.started
		const worker = new Worker(`${import.meta.env.BASE_URL}offline-translation/engine.worker.js`)
		this.worker = worker
		worker.onmessage = (event: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
			const waiting = this.pending.get(event.data.id)
			if (!waiting) return
			this.pending.delete(event.data.id)
			if (event.data.ok) waiting.resolve(event.data.result)
			else waiting.reject(new OfflineTranslationError('engine', event.data.error ?? 'The translation failed'))
		}
		worker.onerror = (event) => this.stop(new OfflineTranslationError('engine', event.message || 'The translation engine stopped'))
		this.started = readBytes(enginePath)
			.then((engine) => this.request<void>({ type: 'init', engine }, [engine]))
			.catch((error: unknown) => {
				const reason = error instanceof Error ? error : new Error(String(error))
				this.stop(reason)
				throw reason
			})
		return this.started
	}

	async load(files: OfflineModelFiles): Promise<string> {
		const key = `${files.from}-${files.to}:${files.model}`
		if (this.loaded.has(key)) return key
		const kinds = ['model', 'lex', 'vocab', 'srcvocab', 'trgvocab'] as const
		const buffers: Record<string, ArrayBuffer> = {}
		for (const kind of kinds) {
			const path = files[kind]
			if (path) buffers[kind] = await readBytes(path)
		}
		await this.request<void>({ type: 'model', key, from: files.from, to: files.to, precision: files.precision, files: buffers }, Object.values(buffers))
		this.loaded.add(key)
		return key
	}

	translate(keys: string[], texts: string[]): Promise<string[]> {
		return this.request<string[]>({ type: 'translate', keys, texts })
	}
}

/** A command's `{ code, message }` rejection as an error the UI can show. */
function commandError(error: unknown): OfflineTranslationError {
	if (typeof error === 'object' && error !== null && 'message' in error) {
		const { code, message } = error as { code?: string; message?: unknown }
		return new OfflineTranslationError(code === 'unsupported_language' ? 'unsupported_language' : 'engine', String(message))
	}
	return new OfflineTranslationError('engine', String(error))
}

const DOWNLOAD_TOAST = 'offline-translation-download'

/** The first use of a language downloads its files: show how far along, then go away. */
async function withDownloadNotice<T>(task: () => Promise<T>): Promise<T> {
	let shown = false
	const unlisten = await listen<DownloadProgress>(OFFLINE_DOWNLOAD_EVENT, ({ payload }) => {
		if (payload.total <= 0) return
		shown = true
		const percent = Math.min(100, Math.round((payload.loaded / payload.total) * 100))
		const megabytes = Math.max(1, Math.round(payload.total / 1_000_000))
		toast.loading(m.translationDownloading({ percent, megabytes }), { id: DOWNLOAD_TOAST, position: 'bottom-center' })
	}).catch(() => null)
	try {
		return await task()
	} finally {
		unlisten?.()
		if (shown) toast.dismiss(DOWNLOAD_TOAST)
	}
}

/** Browser-only mock mode serves its files over plain HTTP (see mock-tauri/handlers). */
const MOCK_PREFIX = 'mock-http:'

async function readBytes(path: string): Promise<ArrayBuffer> {
	const response = await fetch(path.startsWith(MOCK_PREFIX) ? path.slice(MOCK_PREFIX.length) : convertFileSrc(path))
	if (!response.ok) throw new OfflineTranslationError('engine', `Could not read ${path}`)
	return response.arrayBuffer()
}

const engine = new Engine()
let queue: Promise<unknown> = Promise.resolve()

/** One translation at a time: the engine has one thread, and models load once. */
function serialized<T>(task: () => Promise<T>): Promise<T> {
	const run = queue.then(task, task)
	queue = run.catch(() => undefined)
	return run
}

export interface OfflineOptions {
	/** The language spoken, as the transcription settings name it; "auto" or empty to detect. */
	source?: string | null
	/** Text to detect the language from, when it is not given (default: the texts themselves). */
	sample?: string
}

/**
 * Translate each text into `target`, one result per text in the same order. Texts already in
 * that language come back unchanged. The first use of a language downloads its files. Into
 * European Portuguese, the result is adapted by `toEuropeanPortuguese`, and so is Portuguese
 * speech (a Brazilian speaker), which needs no engine.
 */
export async function translateOffline(texts: string[], target: string, options: OfflineOptions = {}): Promise<string[]> {
	const targetCode = mozillaCode(target)
	if (!targetCode) throw new OfflineTranslationError('unsupported_language', `No offline translation into ${target}`)
	const given = options.source && options.source !== 'auto' ? mozillaCode(options.source) : null
	const source = given ?? (await detectLanguage(options.sample ?? texts.join('\n')))
	if (!source) throw new OfflineTranslationError('unknown_language', 'The language of the transcript could not be recognised')
	if (source === targetCode) return isEuropeanPortuguese(target) ? texts.map(toEuropeanPortuguese) : [...texts]
	return serialized(async () => {
		const files = await withDownloadNotice(() =>
			invoke<OfflineFiles>('offline_translation_files', { source, target: targetCode }).catch((error: unknown) => {
				throw commandError(error)
			}),
		)
		if (files.models.length === 0) return [...texts]
		await engine.start(files.engine)
		const keys: string[] = []
		for (const model of files.models) keys.push(await engine.load(model))
		const forms = texts.map((text) => asSentence(text, source))
		const translated = await engine.translate(
			keys,
			forms.map((form) => form.sentence),
		)
		// Mozilla's one Portuguese model leans Brazilian; Portugal gets its own words and grammar.
		const european = isEuropeanPortuguese(target)
		const portuguese = (text: string) => {
			const fixed = fixPortuguesePhrases(text, european)
			return european ? toEuropeanPortuguese(fixed) : fixed
		}
		return translated.map((text, index) => forms[index].restore(targetCode === 'pt' ? portuguese(text) : text))
	})
}
