/**
 * Added: what fills in the form of a match by itself: prints, chosen, pasted or dropped on the window, and
 * the match picked from the list. What none of them says is completed with what is known.
 */
import * as fs from '@tauri-apps/plugin-fs'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { isSameMatch, printOf, type Fixture } from '~/lib/match/fixtures/fixtures'
import { lookUp } from '~/lib/match/fixtures/site'
import { fillSetup, inOrder } from '~/lib/match/print/fill'
import { takeOffers, useOffers } from '~/lib/match/print/inbox'
import { completeSetup, spellNames, type Guess } from '~/lib/match/print/known'
import { readCopiedPicture, readPicture } from '~/lib/match/print/picture'
import { readPrint, type Print } from '~/lib/match/print/read'
import { plainName } from '~/lib/match/teams'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'

/** `closed`: the system does not let the file be read. `other`: it is of another match. */
export type Failure = 'closed' | 'unreadable' | 'nothing' | 'other' | 'noneCopied'

export interface Reading {
	/** What something was taken from. */
	files: string[]
	failed: { file: string; reason: Failure; match?: string }[]
	/** Names to look at. */
	doubtful: string[]
	/** What nothing said and was filled in all the same. */
	guesses: Guess[]
	/** Where the site says that this match is played. */
	ground?: string
	before: MatchSetup
	after: MatchSetup
	/** The one before it, whose names may still have to be looked at. */
	earlier: Reading | null
}

/** Somewhere to take a match from. */
interface Source {
	file: string
	/** Null when there is no match in it, and `noneCopied` when nothing was copied. */
	print: (setup: MatchSetup) => Promise<Print | null | 'noneCopied'>
	/** Picked for the match it is of: the form starts over with it when it is of another. */
	picked?: boolean
}

class ClosedError extends Error {}

export const fromFile = (path: string): Source => ({
	file: `«${path.split(/[\\/]/).pop() ?? path}»`,
	print: async () => {
		const bytes = await fs.readFile(path).catch((error: unknown) => {
			throw new ClosedError(String(error))
		})
		return readPrint(await readPicture(bytes))
	},
})

export const fromClipboard = (): Source => ({
	file: m.matchPrintCopied(),
	print: async () => {
		const lines = await readCopiedPicture()
		return lines ? readPrint(lines) : 'noneCopied'
	},
})

const fromList = (fixture: Fixture): Source => ({
	file: m.matchFixturesSource(),
	print: async (setup) => printOf(fixture, setup),
	picked: true,
})

/** What was filled in without a print, as long as it stands as it was. */
export const standing = ({ guesses, after }: Reading, setup: MatchSetup) =>
	guesses.filter((guess) => (guess === 'stadium' ? setup.stadium === after.stadium : setup[guess].coach === after[guess].coach))

const withoutGuesses = (reading: Reading, setup: MatchSetup) =>
	standing(reading, setup).reduce<MatchSetup>(
		(bare, guess) => (guess === 'stadium' ? { ...bare, stadium: '' } : { ...bare, [guess]: { ...bare[guess], coach: '' } }),
		setup,
	)

/** One after another into the same form: the line-ups are in one and the ground in another. */
async function readAll(sources: Source[], before: MatchSetup, earlier: Reading | null, started: boolean): Promise<Reading> {
	const failed: Reading['failed'] = []
	const prints: { file: string; print: Print; picked?: boolean }[] = []
	for (const { file, print: open, picked } of sources) {
		try {
			const print = await open(before)
			if (print && print !== 'noneCopied') prints.push({ file, print, picked })
			else failed.push({ file, reason: print ?? 'nothing' })
		} catch (error) {
			console.warn('could not read the print', file, error)
			failed.push({ file, reason: error instanceof ClosedError ? 'closed' : 'unreadable' })
		}
	}
	// What was only a guess gives way to what these say.
	let after = earlier ? withoutGuesses(earlier, before) : before
	const files: string[] = []
	const doubtful = [...(earlier?.doubtful ?? [])]
	for (const { file, print, picked } of inOrder(prints)) {
		const filled = fillSetup(after, print, picked || (!started && !earlier && files.length === 0))
		if (!filled) {
			failed.push({ file, reason: 'other', match: `${print.home?.name} – ${print.away?.name}` })
			continue
		}
		after = filled
		files.push(file)
		doubtful.push(...print.doubtful)
	}
	if (files.length === 0) return earlier ? { ...earlier, failed } : { files, failed, doubtful, guesses: [], before, after: before, earlier }
	const spelled = spellNames(after, [...new Set(doubtful)])
	const { setup, guesses } = completeSetup(spelled.setup)
	const ground = earlier?.ground === setup.stadium ? earlier.ground : undefined
	return { files, failed, doubtful: spelled.doubtful, guesses, ground, before, after: setup, earlier }
}

const lacksGround = ({ files, after, guesses }: Reading) =>
	files.length > 0 && Boolean(after.home.name.trim() && after.away.name.trim()) && (!after.stadium.trim() || guesses.includes('stadium'))

export function useMatchImport(setup: MatchSetup, onChange: (setup: MatchSetup) => void, started: boolean) {
	const [busy, setBusy] = useState(false)
	const [reading, setReading] = useState<Reading | null>(null)
	/** The reading whose ground the site is being asked for. */
	const [asking, setAsking] = useState<Reading | null>(null)
	const offers = useOffers()
	const latest = useRef({ setup, onChange, started, busy, reading })
	useLayoutEffect(() => {
		latest.current = { setup, onChange, started, busy, reading }
	})

	/** The match is recognised among those to come: the site may know its ground, and its competition. */
	const complete = useCallback(async (result: Reading) => {
		if (!lacksGround(result)) return
		setAsking(result)
		const found = await lookUp(result.after)
		setAsking((current) => (current === result ? null : current))
		// It took its time: only what is still as it was left is touched.
		const { setup, onChange, reading } = latest.current
		if (!found || reading !== result || !isSameMatch(found.fixture, setup)) return
		const gained: Partial<MatchSetup> = {}
		const settled: Partial<Reading> = {}
		if (!setup.competition.trim() && found.fixture.competition) gained.competition = found.fixture.competition
		if (found.stadium && setup.stadium === result.after.stadium) {
			// Written the same but for an accent, ours stays.
			gained.stadium = plainName(found.stadium) === plainName(setup.stadium) ? setup.stadium : found.stadium
			settled.ground = gained.stadium
			settled.guesses = result.guesses.filter((guess) => guess !== 'stadium')
		}
		onChange({ ...setup, ...gained })
		setReading({ ...result, ...settled, after: { ...result.after, ...gained } })
	}, [])

	const take = useCallback(
		async (sources: Source[]) => {
			if (sources.length === 0 || latest.current.busy) return
			latest.current.busy = true
			setBusy(true)
			try {
				const { setup, reading, started } = latest.current
				const result = await readAll(sources, setup, reading?.files.length ? reading : null, started)
				// None of them was of any use when it still is what it was.
				const useful = result.files.length > 0 && result.after !== reading?.after
				if (useful) latest.current.onChange(result.after)
				setReading(result)
				// The site may answer before this is on screen.
				latest.current = { ...latest.current, reading: result, ...(useful && { setup: result.after }) }
				if (useful) void complete(result)
			} finally {
				setBusy(false)
			}
		},
		[complete],
	)

	useEffect(() => {
		if (offers.length > 0 && !busy) void take(takeOffers().map((offer) => (typeof offer === 'string' ? fromFile(offer) : fromList(offer))))
	}, [offers, busy, take])

	const undo = () => {
		if (!reading) return
		onChange(reading.before)
		setReading(reading.earlier)
	}

	return { busy, reading, looking: asking !== null && asking === reading, take, undo }
}
