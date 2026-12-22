import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const disk = vi.hoisted(() => new Map<string, string>())
vi.mock('@tauri-apps/api/path', () => ({
	dirname: async (path: string) => path.slice(0, path.lastIndexOf('/')),
	join: async (...parts: string[]) => parts.join('/'),
}))
vi.mock('@tauri-apps/plugin-fs', () => ({
	exists: async (path: string) => disk.has(path),
	readTextFile: async (path: string) => disk.get(path)!,
	writeTextFile: async (path: string, text: string) => void disk.set(path, text),
	rename: async (from: string, to: string) => {
		disk.set(to, disk.get(from)!)
		disk.delete(from)
	},
}))

const storage = new Map<string, string>()
vi.stubGlobal('localStorage', {
	getItem: (key: string) => storage.get(key) ?? null,
	setItem: (key: string, value: string) => void storage.set(key, value),
	removeItem: (key: string) => void storage.delete(key),
})

import {
	adoptRecording,
	armMatch,
	beginMatch,
	changeMatch,
	disarmMatch,
	emptySetup,
	followTranscript,
	fromFullTranscript,
	getMatchSession,
	matchName,
	readMatch,
	saveMatchWith,
} from './session'

const setup = { ...emptySetup(), home: { name: 'Benfica', players: [] }, away: { name: 'Sporting', players: [] } }
const piece = (index: number, text: string | null, translation?: string) => ({ index, offsetMs: index * 1000, text, translation })
const RECORD = '/projects/Benfica - Sporting/transcript.vibe.json'
const texts = () => getMatchSession().document?.lines.map((line) => line.text)

let turn = 0
let id = ''

beforeEach(() => {
	vi.useFakeTimers()
	disk.clear()
	storage.clear()
	turn += 1
	id = `rec-${turn}`
	beginMatch(`other-${turn}`)
})
afterEach(() => vi.useRealTimers())

describe('a match being recorded', () => {
	it('starts with the recording that follows and reads its transcript, in Portuguese', () => {
		armMatch(setup)
		expect(getMatchSession().armed).toBe(true)
		beginMatch(id)
		expect(getMatchSession()).toMatchObject({ armed: false, sessionId: id })
		followTranscript(id, [piece(0, 'Começa o jogo.'), piece(1, 'What a goal!', 'Que golo!'), piece(2, null)], { index: 2, offsetMs: 2000, text: 'Marca' })
		expect(texts()).toEqual(['Começa o jogo.', 'Que golo!'])
		expect(getMatchSession().provisional).toEqual({ index: 2, offsetMs: 2000, text: 'Marca' })
	})

	it('takes no words from another recording, and none without a match', () => {
		followTranscript(`other-${turn}`, [piece(0, 'Olá.')], null)
		expect(getMatchSession().document).toBeNull()
		armMatch(setup)
		beginMatch(id)
		followTranscript('someone-else', [piece(0, 'Olá.')], null)
		expect(texts()).toEqual([])
	})

	it('is forgotten when the recording does not start', () => {
		armMatch(setup)
		disarmMatch()
		beginMatch(id)
		expect(getMatchSession().document).toBeNull()
	})

	it('can take a recording already under way', () => {
		beginMatch(id)
		adoptRecording(id, setup)
		followTranscript(id, [piece(0, 'Começa o jogo.')], null)
		expect(texts()).toEqual(['Começa o jogo.'])
	})

	it('keeps newer lines when a correction comes from an older copy', () => {
		armMatch(setup)
		beginMatch(id)
		followTranscript(id, [piece(0, 'Um.')], null)
		const older = getMatchSession().document!
		followTranscript(id, [piece(0, 'Um.'), piece(1, 'Dois.')], null)
		changeMatch({ ...older, seed: 7 })
		expect(getMatchSession().document?.seed).toBe(7)
		expect(texts()).toEqual(['Um.', 'Dois.'])
	})
})

describe('saving', () => {
	it('goes beside the project, with the sentences that come after Stop', async () => {
		armMatch(setup)
		beginMatch(id)
		followTranscript(id, [piece(0, 'Começa o jogo.')], null)
		await saveMatchWith(id, RECORD)
		expect((await readMatch(RECORD))?.lines).toHaveLength(1)
		followTranscript(id, [piece(0, 'Começa o jogo.'), piece(1, 'Final do jogo.')], null)
		await vi.advanceTimersByTimeAsync(1_000)
		expect((await readMatch(RECORD))?.lines.map((line) => line.text)).toEqual(['Começa o jogo.', 'Final do jogo.'])
	})

	it('leaves other recordings alone', async () => {
		beginMatch(id)
		await saveMatchWith(id, RECORD)
		expect(await readMatch(RECORD)).toBeNull()
	})

	it('comes back after a crash, with the recording that was recovered', async () => {
		armMatch(setup)
		beginMatch(id)
		followTranscript(id, [piece(0, 'Começa o jogo.')], null)
		await vi.advanceTimersByTimeAsync(4_000)
		beginMatch('after-restart')
		await saveMatchWith(id, RECORD)
		expect((await readMatch(RECORD))?.lines).toHaveLength(1)
		expect(storage.size).toBe(0)
	})

	it('goes on after the window is reloaded mid-match', async () => {
		armMatch(setup)
		beginMatch(id)
		followTranscript(id, [piece(0, 'Um.'), piece(1, 'Dois.')], null)
		await vi.advanceTimersByTimeAsync(4_000)
		beginMatch('nothing')
		beginMatch(id)
		followTranscript(id, [piece(0, 'Três.')], null)
		expect(getMatchSession().document?.lines).toEqual([
			{ index: 0, offsetMs: 0, text: 'Um.' },
			{ index: 1, offsetMs: 1000, text: 'Dois.' },
			{ index: 2, offsetMs: 0, text: 'Três.' },
		])
	})

	it('ignores a file that is not a match', async () => {
		disk.set('/projects/Benfica - Sporting/match.json', '{"version":1}')
		expect(await readMatch(RECORD)).toBeNull()
	})
})

describe('the complete transcription', () => {
	const segments = [
		{ start: 0, stop: 200, text: ' Começa' },
		{ start: 200, stop: 400, text: ' o jogo.' },
		{ start: 400, stop: 900, text: ' Golo do Benfica!' },
		{ start: 900, stop: 950, text: ' ' },
	]

	it('replaces the live lines, sentence by sentence, and keeps what the user added', () => {
		armMatch(setup)
		beginMatch(id)
		followTranscript(id, [piece(0, 'Começa um jogo.')], null)
		const document = getMatchSession().document!
		const clock = [{ offsetMs: 0, phase: 'first' as const, minute: 1 }]
		const full = fromFullTranscript({ ...document, corrections: { removed: ['x'], changed: {}, added: [], clock } }, segments)
		expect(full.lines).toEqual([
			{ index: 0, offsetMs: 0, text: 'Começa o jogo.' },
			{ index: 1, offsetMs: 4000, text: 'Golo do Benfica!' },
		])
		expect(full.corrections).toEqual({ removed: [], changed: {}, added: [], clock })
		// The live transcript has no more to say, and going back is a change like any other.
		changeMatch(full)
		followTranscript(id, [piece(0, 'Começa um jogo.'), piece(1, 'Fim.')], null)
		expect(texts()).toEqual(['Começa o jogo.', 'Golo do Benfica!'])
		changeMatch(document)
		expect(texts()).toEqual(['Começa um jogo.'])
	})
})

it('names the project after the teams, when both are known', () => {
	expect(matchName(setup)).toBe('Benfica - Sporting')
	expect(matchName(emptySetup())).toBeNull()
})
