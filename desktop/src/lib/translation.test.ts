import { describe, expect, it, vi } from 'vitest'
import type { AiClient } from './ai'
import { batchLines, finishedNow, languageForPrompt, parseNumbered, translateLines, translateSegments, translateText } from './translation'

vi.mock('~/paraglide/runtime.js', () => ({ getLocale: () => 'en-US' }))

/** Answers every numbered line with its text upper-cased, like a model that follows the format. */
function fakeClient(answer?: (prompt: string) => string): AiClient & { prompts: string[] } {
	const prompts: string[] = []
	const respond =
		answer ??
		((prompt: string) =>
			prompt
				.split('\n')
				.filter((line) => /^\[\d+\]/.test(line))
				.map((line) => line.toUpperCase())
				.join('\n'))
	return {
		prompts,
		ask: async (prompt) => {
			prompts.push(prompt)
			return respond(prompt)
		},
		stream: async (prompt) => respond(prompt),
	}
}

describe('translation', () => {
	it('reads numbered lines and ignores the rest', () => {
		const found = parseNumbered('Here you go:\n[1] Olá\n  [2]  Mundo \nnoise\n[10] dez')
		expect([...found.entries()]).toEqual([
			[1, 'Olá'],
			[2, 'Mundo'],
			[10, 'dez'],
		])
	})

	it('names the language for the model in English', () => {
		expect(languageForPrompt('pt-PT')).toMatch(/Portuguese/)
		expect(languageForPrompt('Esperanto')).toBe('Esperanto')
	})

	it('splits long transcripts into requests that fit', () => {
		const lines = Array.from({ length: 150 }, (_, index) => `line ${index}`)
		const batches = batchLines(lines, 65_536)
		expect(batches.flat()).toEqual(lines.map((_, index) => index))
		expect(Math.max(...batches.map((batch) => batch.length))).toBeLessThanOrEqual(60)
	})

	it('translates line for line across batches', async () => {
		const client = fakeClient()
		const lines = Array.from({ length: 70 }, (_, index) => `line ${index}`)
		const progress: number[] = []
		const result = await translateLines(client, lines, 'pt-PT', 65_536, (step) => progress.push(step.done))
		expect(result).toEqual(lines.map((line, index) => `[${index + 1}] ${line}`.toUpperCase().replace(/^\[\d+\] /, '')))
		expect(client.prompts).toHaveLength(2)
		expect(client.prompts[0]).toContain(languageForPrompt('pt-PT'))
		expect(progress).toEqual([0, 1, 2])
	})

	it('keeps the original of a line the model left out', async () => {
		const client = fakeClient(() => '[1] um\n[3] três')
		const result = await translateLines(client, ['one', 'two', 'three'], 'pt-PT', 65_536)
		expect(result).toEqual(['um', 'two', 'três'])
	})

	it('asks again when the numbering was lost', async () => {
		let calls = 0
		const client = fakeClient(() => (++calls === 1 ? 'um, dois' : '[1] um\n[2] dois'))
		expect(await translateLines(client, ['one', 'two'], 'pt-PT', 65_536)).toEqual(['um', 'dois'])
		expect(calls).toBe(2)
	})

	it('keeps the timing and speakers of the transcript', async () => {
		const translation = await translateSegments(
			fakeClient(),
			[
				{ start: 0, stop: 150, text: 'hello', speaker: 0 },
				{ start: 150, stop: 300, text: 'world' },
			],
			'de',
			65_536,
		)
		expect(translation.language).toBe('de')
		expect(translation.segments).toEqual([
			{ start: 0, stop: 150, text: 'HELLO', speaker: 0 },
			{ start: 150, stop: 300, text: 'WORLD' },
		])
	})

	it('translates a live piece as plain text', async () => {
		const client = fakeClient(() => '"""\nOlá a todos\n"""')
		expect(await translateText(client, 'Hello everyone', 'pt-PT')).toBe('Olá a todos')
	})

	it('auto-translates a transcription that just finished, whatever started it', () => {
		const segments = [{ start: 0, stop: 100, text: 'hello' }]
		expect(finishedNow({ status: 'done', segments }, 'running')).toBe(true)
		// A recording saved first and transcribed from its card goes queued → running → done too.
		expect(finishedNow({ status: 'done', segments }, 'queued')).toBe(true)
		// Opening a project, or a run with nothing to translate, never does.
		expect(finishedNow({ status: 'done', segments }, undefined)).toBe(false)
		expect(finishedNow({ status: 'done', segments }, 'done')).toBe(false)
		expect(finishedNow({ status: 'done', segments: [] }, 'running')).toBe(false)
		expect(finishedNow({ status: 'error', segments }, 'running')).toBe(false)
	})
})
