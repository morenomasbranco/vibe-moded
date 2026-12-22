import { useEffect, useMemo, useRef, useState } from 'react'
import type { LiveDraft, LivePiece } from './live-transcript'

/**
 * Added: the live transcript is written out letter by letter, as in Apple Notes.
 *
 * The engines hand over words in bursts: Apple's a few at a time, Nemotron up to a second's worth
 * on a slow computer, the piece path a whole sentence. Here the text is taken as one long line of
 * characters, of which a growing number is visible. New text is written at the pace that has it
 * all out by the time the next burst is due, so it never falls behind the speaker; a word the
 * engine changes its mind about, already on screen, is simply replaced.
 */

/** Never slower than this, in characters per second: about three times fast speech. */
const MIN_PACE = 45
/** New text is out within this time, whatever its length. */
const MIN_SPREAD_MS = 220
const MAX_SPREAD_MS = 1_000
/** Text can shrink for a moment, between a sentence closing and the words after it arriving. */
const SHRINK_GRACE_MS = 400

export interface LiveRow {
	index: number
	offsetMs: number
	text: string
	/** The engine may still change it. */
	draft: boolean
	/** Position of its first character in the whole text. */
	start: number
	translation?: string | null
}

/** The transcript as rows, the words being spoken last. A piece still waiting for its text is left out. */
export function liveRows(pieces: LivePiece[], draft: LiveDraft | null): LiveRow[] {
	const rows: LiveRow[] = []
	let start = 0
	const add = (row: Omit<LiveRow, 'start'>) => {
		rows.push({ ...row, start })
		// One more for the space between a sentence and the next, so that a sentence that closes
		// leaves the words after it where they were.
		start += row.text.length + 1
	}
	let drafted = false
	for (const piece of pieces) {
		if (piece.text !== null) add({ index: piece.index, offsetMs: piece.offsetMs, text: piece.text, draft: false, translation: piece.translation })
		else if (draft?.index === piece.index) {
			drafted = true
			add({ index: piece.index, offsetMs: piece.offsetMs, text: draft.text, draft: true, translation: draft.translation })
		}
	}
	const passed = pieces.some((piece) => draft && piece.index >= draft.index)
	if (draft && !drafted && !passed) add({ index: draft.index, offsetMs: draft.offsetMs, text: draft.text, draft: true, translation: draft.translation })
	return rows
}

export function liveLength(rows: LiveRow[]) {
	const last = rows[rows.length - 1]
	return last ? last.start + last.text.length : 0
}

/** Characters per second to write `missing` of them within `spreadMs`. */
export function paceFor(missing: number, spreadMs: number) {
	return Math.max(MIN_PACE, (missing * 1_000) / spreadMs)
}

/** The time to spread new text over: about as long as the engine takes between two bursts. */
export function spreadFor(previousMs: number, sinceLastMs: number) {
	const next = previousMs * 0.6 + Math.min(sinceLastMs, MAX_SPREAD_MS * 1.5) * 0.4
	return Math.min(MAX_SPREAD_MS, Math.max(MIN_SPREAD_MS, next))
}

function prefersStill() {
	return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * The rows to show, each with only the characters written so far. What was there when the panel
 * opened is shown whole. `key` starts over (a new recording).
 */
export function useTypedRows(pieces: LivePiece[], draft: LiveDraft | null, key: string | null) {
	const rows = useMemo(() => liveRows(pieces, draft), [pieces, draft])
	const total = liveLength(rows)
	const [visible, setVisible] = useState(total)
	const state = useRef({ key, total, position: total, pace: MIN_PACE, spread: 400, changedAt: 0, shrunkAt: 0, frame: 0, last: 0 })

	useEffect(() => {
		const now = performance.now()
		const current = state.current
		if (current.key !== key) {
			current.key = key
			current.position = 0
			current.changedAt = now
		}
		if (total !== current.total) {
			if (total > current.total) {
				current.spread = spreadFor(current.spread, now - current.changedAt)
				current.changedAt = now
				current.pace = paceFor(total - current.position, current.spread)
			}
			current.shrunkAt = total < current.position ? now : 0
			current.total = total
		}
		if (prefersStill()) {
			current.position = total
			setVisible(total)
			return
		}
		const step = (at: number) => {
			const elapsed = current.last ? Math.min(100, at - current.last) : 16
			current.last = at
			if (current.position > current.total) {
				if (at - current.shrunkAt < SHRINK_GRACE_MS) {
					current.frame = requestAnimationFrame(step)
					return
				}
				current.position = current.total
			}
			current.position = Math.min(current.total, current.position + (current.pace * elapsed) / 1_000)
			setVisible(Math.floor(current.position))
			if (current.position < current.total) current.frame = requestAnimationFrame(step)
			else {
				current.frame = 0
				current.last = 0
			}
		}
		if (!current.frame && current.position !== current.total) current.frame = requestAnimationFrame(step)
	}, [total, key])

	useEffect(() => {
		const current = state.current
		return () => {
			cancelAnimationFrame(current.frame)
			current.frame = 0
			current.last = 0
		}
	}, [])

	return { rows, visible, writing: visible < total }
}

/** The part of a row that is written, or null while its turn has not come. */
export function writtenPart(row: LiveRow, visible: number): string | null {
	if (visible >= row.start + row.text.length) return row.text
	const count = visible - row.start
	if (count <= 0) return null
	return row.text.slice(0, count)
}
