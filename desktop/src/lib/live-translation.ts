import { detectSentenceLanguage, translateOffline } from './offline-translation'
import type { TranslationSettings } from './translation'

/**
 * Added: the live translation only ever goes into Portuguese. Speech that is already Portuguese,
 * because the language chosen for the transcription is, or because a sentence turns out to be,
 * is shown once, as it was said. The full translation made after Stop keeps the language chosen
 * in Settings.
 */

export const LIVE_TARGET = 'pt-PT'

/** "pt", "pt-BR", "Português", "Portuguese (Portugal)". */
export function isPortuguese(language: string | null | undefined): boolean {
	return /^(pt|por|portugu[eê]se?s?)(?![a-z])/i.test((language ?? '').trim())
}

/**
 * What the live transcript is translated into; null when it is not. `spoken` is the language the
 * recording is transcribed in, as the settings or the engine name it ("pt", "pt-PT", "auto").
 */
export function liveTarget(settings: TranslationSettings, spoken: (string | null | undefined)[]): string | null {
	if (!settings.auto || !settings.live) return null
	if (spoken.some(isPortuguese)) return null
	const chosen = settings.targetLanguage.trim()
	return isPortuguese(chosen) ? chosen : LIVE_TARGET
}

/**
 * Each piece is translated from the language it was said in, as people switch languages; a piece
 * too short to tell goes by everything heard so far. Null: it is Portuguese already.
 */
export async function translateLive(
	text: string,
	target: string,
	heard: string,
	translate: (source: string | null) => Promise<string> = async (source) =>
		(await translateOffline([text], target, source ? { source } : { sample: heard }))[0],
	onStart?: () => void,
): Promise<string | null> {
	const source = await detectSentenceLanguage(text)
	if (isPortuguese(source ?? (await detectSentenceLanguage(heard)))) return null
	onStart?.()
	return translate(source)
}
