import * as pathApi from '@tauri-apps/api/path'
import * as fs from '@tauri-apps/plugin-fs'
import { getLocale } from '~/paraglide/runtime.js'
import { inputBudgetBytes, outputTokens, utf8Bytes, type AiClient } from './ai'
import { usePersisted } from './config-store'
import { detectSentenceLanguage, translateOffline } from './offline-translation'
import type { Segment } from './transcript'

/**
 * Automatic translation of transcripts into a language the user picks, with Mozilla's free engine
 * on this computer (`offline-translation.ts`) or the AI connection configured in Settings → AI.
 *
 * The translation is kept line by line, with the timing of the line it translates, so it reads
 * like the transcript and exports as subtitles. It is stored beside the project
 * (`translation.json` in the project folder), never inside the transcript file itself.
 */

export const TRANSLATION_SETTINGS_KEY = 'translation.settings'
export const LIVE_TRANSCRIPT_SETTINGS_KEY = 'recording.liveTranscript'

export interface TranslationSettings {
	/** Translate every finished transcription automatically. */
	auto: boolean
	/** BCP 47 code ("pt-PT", "en", "ja") or a language name typed by the user. */
	targetLanguage: string
	/** Also translate the live transcript while recording. */
	live: boolean
	/** Which translates: Mozilla's free engine on this computer (default) or the AI connection. */
	engine?: TranslationEngine
}

export type TranslationEngine = 'offline' | 'ai'

/** Settings saved before the engine choice existed use the free one. */
export function engineOf(settings: TranslationSettings): TranslationEngine {
	return settings.engine ?? 'offline'
}

export interface LiveTranscriptSettings {
	/** Transcribe while recording, shown under the recording clock. */
	enabled: boolean
	/**
	 * Added: `auto` listens continuously (Apple's engine on macOS, Nemotron elsewhere) when it can;
	 * `classic` always cuts the recording into pieces and transcribes them with the chosen model.
	 */
	engine?: LiveEngineSetting
	/** Added: the offer to download the continuous Nemotron model was dismissed. */
	streamOfferDismissed?: boolean
}

export type LiveEngineSetting = 'auto' | 'classic'

export const DEFAULT_TRANSLATION_SETTINGS: TranslationSettings = { auto: false, targetLanguage: 'pt-PT', live: true, engine: 'offline' }
export const DEFAULT_LIVE_TRANSCRIPT_SETTINGS: LiveTranscriptSettings = { enabled: true, engine: 'auto' }

export function useTranslationSettings() {
	return usePersisted<TranslationSettings>(TRANSLATION_SETTINGS_KEY, DEFAULT_TRANSLATION_SETTINGS)
}

export function useLiveTranscriptSettings() {
	return usePersisted<LiveTranscriptSettings>(LIVE_TRANSCRIPT_SETTINGS_KEY, DEFAULT_LIVE_TRANSCRIPT_SETTINGS)
}

/**
 * A transcription that just finished in this session, whatever started it: a file, a recording
 * (a saved project transcribed from its card) or a re-transcription. Opening a project never is.
 */
export function finishedNow(job: { status: string; segments: unknown[] }, previousStatus?: string) {
	return previousStatus !== undefined && previousStatus !== 'done' && job.status === 'done' && job.segments.length > 0
}

/** Offered in the pickers; any other language can be typed. */
export const TRANSLATION_LANGUAGES = [
	'pt-PT',
	'pt-BR',
	'en',
	'es',
	'fr',
	'de',
	'it',
	'nl',
	'ca',
	'gl',
	'eu',
	'pl',
	'cs',
	'sk',
	'hu',
	'ro',
	'bg',
	'el',
	'ru',
	'uk',
	'sv',
	'no',
	'da',
	'fi',
	'tr',
	'ar',
	'he',
	'fa',
	'hi',
	'bn',
	'ur',
	'zh-CN',
	'zh-TW',
	'ja',
	'ko',
	'vi',
	'th',
	'id',
	'ms',
	'tl',
	'sw',
]

function displayName(code: string, locale: string) {
	try {
		return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code
	} catch {
		return code
	}
}

/** The language as the user reads it, in the app's own language: "português (Portugal)". */
export function languageLabel(code: string) {
	const label = displayName(code, getLocale())
	return label.charAt(0).toLocaleUpperCase() + label.slice(1)
}

/** The language as the model reads it: "Portuguese (Portugal)". A typed name is used as is. */
export function languageForPrompt(code: string) {
	return displayName(code, 'en')
}

const RULE = 'Output only the requested content. No introductions, explanations, notes or commentary.'

function numberedPrompt(lines: string[], first: number, language: string) {
	const body = lines.map((line, index) => `[${first + index}] ${line.replace(/\s+/g, ' ').trim()}`).join('\n')
	return [
		RULE,
		`Translate each numbered line of this transcript into ${language}.`,
		'- Output exactly one line per input line, in the same order, each starting with its number in square brackets, e.g. "[3] translated text".',
		'- Translate naturally and keep the meaning; keep names, numbers and technical terms.',
		`- A line that is already in ${language} is copied unchanged. Never merge, split, skip or add lines.`,
		'',
		body,
	].join('\n')
}

/** `[n] text` lines from a model's answer, by number. Anything else in the answer is ignored. */
export function parseNumbered(answer: string): Map<number, string> {
	const found = new Map<number, string>()
	for (const line of answer.split('\n')) {
		const match = /^\s*\[(\d+)\]\s?(.*)$/.exec(line)
		if (match) found.set(Number(match[1]), match[2].trim())
	}
	return found
}

/**
 * Lines in groups small enough for one request each: the answer is about as long as the question,
 * so a group must fit the output budget as well as the input one.
 */
export function batchLines(lines: string[], contextTokens: number, maxLines = 60): number[][] {
	const budget = Math.max(1_000, Math.min(inputBudgetBytes(contextTokens), outputTokens(contextTokens) * 4) * 0.5)
	const batches: number[][] = []
	let current: number[] = []
	let size = 0
	lines.forEach((line, index) => {
		const bytes = utf8Bytes(line) + 8
		if (current.length > 0 && (size + bytes > budget || current.length >= maxLines)) {
			batches.push(current)
			current = []
			size = 0
		}
		current.push(index)
		size += bytes
	})
	if (current.length > 0) batches.push(current)
	return batches
}

export interface TranslateProgress {
	done: number
	total: number
}

/**
 * Translate transcript lines. Each output line translates the input line with the same index;
 * a line the model did not return keeps its original text, so nothing is ever lost.
 */
export async function translateLines(
	client: AiClient,
	lines: string[],
	targetLanguage: string,
	contextTokens: number,
	onProgress?: (progress: TranslateProgress) => void,
): Promise<string[]> {
	const language = languageForPrompt(targetLanguage)
	const result = [...lines]
	const batches = batchLines(lines, contextTokens)
	for (const [position, batch] of batches.entries()) {
		onProgress?.({ done: position, total: batches.length })
		const source = batch.map((index) => lines[index])
		const first = batch[0] + 1
		let found = parseNumbered(await client.ask(numberedPrompt(source, first, language)))
		// One more try when most of the numbering was lost.
		if (found.size < Math.ceil(batch.length / 2)) found = parseNumbered(await client.ask(numberedPrompt(source, first, language)))
		for (const index of batch) {
			const translated = found.get(index + 1)
			if (translated) result[index] = translated
		}
	}
	onProgress?.({ done: batches.length, total: batches.length })
	return result
}

/** A short passage (a piece of the live transcript), as plain text. */
export async function translateText(client: AiClient, text: string, targetLanguage: string): Promise<string> {
	const language = languageForPrompt(targetLanguage)
	const answer = await client.ask(
		`${RULE}\n\nTranslate this part of a live transcript into ${language}. It may start or end mid-sentence; translate it as it is. If it is already in ${language}, copy it unchanged.\n\n"""\n${text}\n"""`,
	)
	return answer
		.trim()
		.replace(/^"""\s*|\s*"""$/g, '')
		.trim()
}

/** A transcript's translation, line for line. */
export interface Translation {
	version: 1
	language: string
	createdAt: string
	segments: Segment[]
}

export async function translateSegments(
	client: AiClient,
	segments: Segment[],
	targetLanguage: string,
	contextTokens: number,
	onProgress?: (progress: TranslateProgress) => void,
): Promise<Translation> {
	const lines = await translateLines(
		client,
		segments.map((segment) => segment.text),
		targetLanguage,
		contextTokens,
		onProgress,
	)
	return segmentsTranslation(segments, lines, targetLanguage)
}

/**
 * The same with the free engine on this computer: the lines go in groups, so a long transcript
 * shows progress; the language spoken is recognised from the whole transcript.
 */
export async function translateSegmentsOffline(
	segments: Segment[],
	targetLanguage: string,
	onProgress?: (progress: TranslateProgress) => void,
	groupSize = 40,
): Promise<Translation> {
	const texts = segments.map((segment) => segment.text)
	const sample = texts.join('\n')
	// Each line from the language it was said in, so a recording where people switch languages is
	// translated whole; a line too short to tell goes with the rest.
	const sources = await Promise.all(texts.map((text) => detectSentenceLanguage(text)))
	const groups: { from: number; source: string | null }[] = []
	sources.forEach((source, index) => {
		const last = groups[groups.length - 1]
		const sameAsLast = last && (source === null || source === last.source) && index - last.from < groupSize
		if (!sameAsLast) groups.push({ from: index, source })
	})
	const lines: string[] = []
	const total = Math.max(1, groups.length)
	for (const [done, group] of groups.entries()) {
		onProgress?.({ done, total })
		const to = groups[done + 1]?.from ?? texts.length
		const options = group.source ? { source: group.source } : { sample }
		lines.push(...(await translateOffline(texts.slice(group.from, to), targetLanguage, options)))
	}
	onProgress?.({ done: total, total })
	return segmentsTranslation(segments, lines, targetLanguage)
}

/** A translation that keeps each line's timing and speaker. */
export function segmentsTranslation(segments: Segment[], lines: string[], targetLanguage: string): Translation {
	return {
		version: 1,
		language: targetLanguage,
		createdAt: new Date().toISOString(),
		segments: segments.map((segment, index) => ({
			start: segment.start,
			stop: segment.stop,
			text: lines[index],
			...(segment.speaker !== undefined ? { speaker: segment.speaker } : {}),
		})),
	}
}

/** Where a saved transcript's translation lives: beside it, never inside it. */
export async function translationPath(savedPath: string) {
	if (savedPath.endsWith('transcript.vibe.json')) return pathApi.join(await pathApi.dirname(savedPath), 'translation.json')
	return savedPath.replace(/\.vibe\.json$/, '') + '.translation.json'
}

function isTranslation(value: unknown): value is Translation {
	if (typeof value !== 'object' || value === null) return false
	const candidate = value as Partial<Translation>
	return typeof candidate.language === 'string' && Array.isArray(candidate.segments)
}

export async function readTranslation(savedPath: string): Promise<Translation | null> {
	try {
		const path = await translationPath(savedPath)
		if (!(await fs.exists(path))) return null
		const parsed: unknown = JSON.parse(await fs.readTextFile(path))
		if (!isTranslation(parsed)) return null
		return {
			version: 1,
			language: parsed.language,
			createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date(0).toISOString(),
			segments: parsed.segments.filter(
				(segment): segment is Segment => typeof segment === 'object' && segment !== null && typeof segment.text === 'string',
			),
		}
	} catch (error) {
		console.warn('failed to read the translation of', savedPath, error)
		return null
	}
}

export async function writeTranslation(savedPath: string, translation: Translation): Promise<boolean> {
	try {
		const path = await translationPath(savedPath)
		const partial = `${path}.tmp`
		await fs.writeTextFile(partial, JSON.stringify(translation, null, 2))
		await fs.rename(partial, path)
		return true
	} catch (error) {
		console.warn('failed to save the translation of', savedPath, error)
		return false
	}
}
