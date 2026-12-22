import * as pathApi from '@tauri-apps/api/path'
import * as fs from '@tauri-apps/plugin-fs'
import { useSyncExternalStore } from 'react'
import type { LiveDraft, LivePiece } from '~/lib/live-transcript'
import type { Segment } from '~/lib/transcript'
import type { MatchDocument, MatchSetup, NarrationLine } from './types'

/**
 * Added: the match being recorded. It outlives the page like the recording itself: the "Jogo" tab
 * arms it, the recording that starts next takes it, the live transcript feeds it, and when the
 * recording is saved it goes beside the project as `match.json`. The last sentences and the
 * user's corrections may come after that; they are written there too.
 */

export interface MatchSession {
	/** Set up, waiting for its recording to start. */
	armed: boolean
	/** The recording it belongs to. */
	sessionId: string | null
	document: MatchDocument | null
	/** The words still being spoken, as a line of their own. */
	provisional: NarrationLine | null
	/** The project's transcript file, once the recording is saved. */
	savedPath: string | null
}

const EMPTY: MatchSession = { armed: false, sessionId: null, document: null, provisional: null, savedPath: null }

/** What a crash would lose, kept as it is written; one match at a time. */
const BACKUP_KEY = 'vibe:match-backup'
const BACKUP_DELAY_MS = 3_000
const SAVE_DELAY_MS = 800

let state: MatchSession = EMPTY
const listeners = new Set<() => void>()
/** Lines heard before a reload of the window, which the live transcript no longer has. */
let restored: NarrationLine[] = []
let backupTimer: ReturnType<typeof setTimeout> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null

function update(patch: Partial<MatchSession>) {
	state = { ...state, ...patch }
	listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export function getMatchSession() {
	return state
}

export function useMatchSession() {
	return useSyncExternalStore(subscribe, getMatchSession)
}

/** Whether the recording under way (`sessionId`) is a match. */
export function isMatchLive(session: MatchSession, phase: string, sessionId: string | null) {
	return (phase === 'recording' || phase === 'saving') && session.document !== null && sessionId !== null && session.sessionId === sessionId
}

export function emptySetup(): MatchSetup {
	return { home: { name: '', players: [] }, away: { name: '', players: [] }, competition: '', stadium: '' }
}

export function newSeed() {
	return Math.floor(Math.random() * 0x7fffffff)
}

export function newMatchDocument(setup: MatchSetup, now = new Date()): MatchDocument {
	return {
		version: 1,
		createdAt: now.toISOString(),
		setup,
		seed: newSeed(),
		rerolls: {},
		corrections: { removed: [], changed: {}, added: [], clock: [] },
		lines: [],
	}
}

/** "Benfica - Sporting", for the project; null when a team is missing. */
export function matchName(setup: MatchSetup) {
	const [home, away] = [setup.home.name.trim(), setup.away.name.trim()]
	return home && away ? `${home} - ${away}` : null
}

/** The next recording is this match. */
export function armMatch(setup: MatchSetup) {
	flushSave()
	restored = []
	update({ ...EMPTY, armed: true, document: newMatchDocument(setup) })
}

/** The recording did not start after all. */
export function disarmMatch() {
	if (state.armed) update(EMPTY)
}

/** A recording started: the armed match is its own. Any other recording lets the last match go. */
export function beginMatch(sessionId: string) {
	if (state.sessionId === sessionId) return
	if (state.armed) {
		update({ armed: false, sessionId })
		return
	}
	flushSave()
	const backup = readBackup()
	if (backup?.sessionId === sessionId) {
		// The window was reloaded in the middle of the match.
		restored = backup.document.lines
		update({ ...EMPTY, sessionId, document: backup.document })
	} else if (state.document) update(EMPTY)
}

/** Turn a recording already under way into a match; what was heard so far is read too. */
export function adoptRecording(sessionId: string, setup: MatchSetup) {
	armMatch(setup)
	beginMatch(sessionId)
}

/** The live transcript changed. Its Portuguese is what is read: the translation, where there is one. */
export function followTranscript(sessionId: string | null, pieces: LivePiece[], draft: LiveDraft | null) {
	const { document } = state
	if (!document || !sessionId || sessionId !== state.sessionId || document.source === 'full') return
	const first = restored.length > 0 ? restored[restored.length - 1].index + 1 : 0
	const lines = [...restored]
	for (const piece of pieces) {
		const text = (piece.translation || piece.text)?.trim()
		if (text) lines.push({ index: first + piece.index, offsetMs: piece.offsetMs, text })
	}
	const spoken = (draft?.translation || draft?.text)?.trim()
	const provisional = draft && spoken ? { index: first + draft.index, offsetMs: draft.offsetMs, text: spoken } : null
	const same = lines.length === document.lines.length && lines.every((line, at) => line.text === document.lines[at].text)
	if (same && provisional?.text === state.provisional?.text) return
	update({ provisional, ...(same ? {} : { document: { ...document, lines } }) })
	if (!same) keep()
}

/** Longer than any sentence of the live transcript, so that a line rarely holds two events. */
const FULL_LINE_CHARACTERS = 220

/**
 * The same match read from the complete transcription, which is made after Stop with the user's
 * own model and hears better than the live one. What the user added and the clock stay; what was
 * changed or removed belonged to lines that are no longer there.
 */
export function fromFullTranscript(document: MatchDocument, segments: Segment[]): MatchDocument {
	const lines: NarrationLine[] = []
	let open: NarrationLine | null = null
	for (const segment of segments) {
		const text = segment.text.trim()
		if (!text) continue
		// Segments may break in the middle of a sentence, and it takes a whole one to tell a goal.
		if (open && !/[.!?…]$/.test(open.text) && open.text.length < FULL_LINE_CHARACTERS) open.text += ` ${text}`
		else {
			open = { index: lines.length, offsetMs: segment.start * 10, text }
			lines.push(open)
		}
	}
	const { added, clock } = document.corrections
	return { ...document, source: 'full', lines, rerolls: {}, corrections: { removed: [], changed: {}, added, clock } }
}

/** The user changed something. The lines stay the transcript's own: more may have come meanwhile. */
export function changeMatch(document: MatchDocument) {
	if (!state.document) return
	const lines = document.source === state.document.source ? state.document.lines : document.lines
	update({ document: { ...document, lines } })
	keep()
}

/** The recording is a project now: the match goes with it. */
export async function saveMatchWith(sessionId: string | undefined, recordPath: string) {
	if (sessionId && state.document && state.sessionId === sessionId) {
		update({ savedPath: recordPath, provisional: null })
		if (await writeMatch(recordPath, state.document)) clearBackup()
		return
	}
	// A recording recovered after a crash: its match is in the backup.
	const backup = readBackup()
	if (backup && sessionId && backup.sessionId === sessionId && (await writeMatch(recordPath, backup.document))) clearBackup()
}

function keep() {
	if (state.savedPath) {
		if (saveTimer === null) saveTimer = setTimeout(flushSave, SAVE_DELAY_MS)
	} else if (backupTimer === null) {
		backupTimer = setTimeout(() => {
			backupTimer = null
			if (state.savedPath || !state.sessionId || !state.document) return
			try {
				localStorage.setItem(BACKUP_KEY, JSON.stringify({ sessionId: state.sessionId, document: state.document }))
			} catch (error) {
				console.warn('could not back up the match:', error)
			}
		}, BACKUP_DELAY_MS)
	}
}

function flushSave() {
	if (saveTimer !== null) clearTimeout(saveTimer)
	const waiting = saveTimer !== null
	saveTimer = null
	if (waiting && state.savedPath && state.document) void writeMatch(state.savedPath, state.document)
}

function readBackup(): { sessionId: string; document: MatchDocument } | null {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(BACKUP_KEY) ?? 'null')
		if (typeof parsed !== 'object' || parsed === null) return null
		const { sessionId, document } = parsed as { sessionId?: unknown; document?: unknown }
		return typeof sessionId === 'string' && isMatchDocument(document) ? { sessionId, document } : null
	} catch {
		return null
	}
}

function clearBackup() {
	if (backupTimer !== null) clearTimeout(backupTimer)
	backupTimer = null
	try {
		localStorage.removeItem(BACKUP_KEY)
	} catch {
		// Nothing to clear without storage.
	}
}

/** Where a saved recording's match lives: beside it, like its translation. */
export async function matchPath(savedPath: string) {
	if (savedPath.endsWith('transcript.vibe.json')) return pathApi.join(await pathApi.dirname(savedPath), 'match.json')
	return savedPath.replace(/\.vibe\.json$/, '') + '.match.json'
}

function isMatchDocument(value: unknown): value is MatchDocument {
	if (typeof value !== 'object' || value === null) return false
	const { version, setup, seed, corrections, lines } = value as Partial<MatchDocument>
	return (
		version === 1 &&
		typeof seed === 'number' &&
		Array.isArray(lines) &&
		typeof setup?.home?.name === 'string' &&
		typeof setup.away?.name === 'string' &&
		Array.isArray(corrections?.removed) &&
		Array.isArray(corrections.added) &&
		Array.isArray(corrections.clock) &&
		typeof corrections.changed === 'object'
	)
}

export async function readMatch(savedPath: string): Promise<MatchDocument | null> {
	try {
		const path = await matchPath(savedPath)
		if (!(await fs.exists(path))) return null
		const parsed: unknown = JSON.parse(await fs.readTextFile(path))
		return isMatchDocument(parsed) ? { ...parsed, rerolls: parsed.rerolls ?? {} } : null
	} catch (error) {
		console.warn('failed to read the match of', savedPath, error)
		return null
	}
}

export async function writeMatch(savedPath: string, document: MatchDocument): Promise<boolean> {
	try {
		const path = await matchPath(savedPath)
		const partial = `${path}.tmp`
		await fs.writeTextFile(partial, JSON.stringify(document, null, 2))
		await fs.rename(partial, path)
		return true
	} catch (error) {
		console.warn('failed to save the match of', savedPath, error)
		return false
	}
}
