import * as dialog from '@tauri-apps/plugin-dialog'
import * as fs from '@tauri-apps/plugin-fs'
import { ClipboardPaste, ScanText } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { fillSetup, inOrder, missingFields, sameSetup, type MissingField } from '~/lib/match/print/fill'
import { PICTURES, takePrints, useOfferedPrints } from '~/lib/match/print/inbox'
import { completeSetup, spellNames, type Guess } from '~/lib/match/print/known'
import { readCopiedPicture, readPicture, type TextLine } from '~/lib/match/print/picture'
import { readPrint, type Print } from '~/lib/match/print/read'
import { squadOf } from '~/lib/match/names'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'

/** `closed`: the system does not let the file be read. `other`: it is of another match. */
type Failure = 'closed' | 'unreadable' | 'nothing' | 'other' | 'noneCopied'

interface Reading {
	/** The prints something was taken from. */
	files: string[]
	failed: { file: string; reason: Failure; match?: string }[]
	/** Names to look at. */
	doubtful: string[]
	/** What no print said and was filled in all the same. */
	guesses: Guess[]
	before: MatchSetup
	after: MatchSetup
	/** The one before it, whose names may still have to be looked at. */
	earlier: Reading | null
}

const FAILURES: Record<Failure, (inputs: { file: string; match: string }) => string> = {
	closed: m.matchPrintClosed,
	unreadable: m.matchPrintUnreadable,
	nothing: m.matchPrintNothing,
	other: m.matchPrintOther,
	noneCopied: () => m.matchPrintNoneCopied(),
}

const FIELDS: Record<MissingField, () => string> = {
	teams: m.matchMissingTeams,
	players: m.matchMissingPlayers,
	bench: m.matchMissingBench,
	competition: m.matchMissingCompetition,
	stadium: m.matchMissingStadium,
	coaches: m.matchMissingCoaches,
	referee: m.matchMissingReferee,
	assistants: m.matchMissingAssistants,
	fourth: m.matchMissingFourth,
	var: () => 'VAR',
	avar: () => 'AVAR',
}

/** Somewhere to take a picture from: a file, or what was copied. */
interface Source {
	file: string
	/** Null when nothing was copied. */
	lines: () => Promise<TextLine[] | null>
}

class ClosedError extends Error {}

const fromFile = (path: string): Source => ({
	file: `«${path.split(/[\\/]/).pop() ?? path}»`,
	lines: async () => {
		const bytes = await fs.readFile(path).catch((error: unknown) => {
			throw new ClosedError(String(error))
		})
		return readPicture(bytes)
	},
})

const fromClipboard = (): Source => ({ file: m.matchPrintCopied(), lines: readCopiedPicture })

/** One print after another into the same form: the line-ups are in one and the ground in another. */
async function readPrints(sources: Source[], before: MatchSetup, earlier: Reading | null, started: boolean): Promise<Reading> {
	const failed: Reading['failed'] = []
	const prints: { file: string; print: Print }[] = []
	for (const { file, lines } of sources) {
		try {
			const read = await lines()
			const print = read && readPrint(read)
			if (print) prints.push({ file, print })
			else failed.push({ file, reason: read ? 'nothing' : 'noneCopied' })
		} catch (error) {
			console.warn('could not read the print', file, error)
			failed.push({ file, reason: error instanceof ClosedError ? 'closed' : 'unreadable' })
		}
	}
	// What was only a guess gives way to what these say.
	let after = earlier ? withoutGuesses(earlier, before) : before
	const files: string[] = []
	const doubtful = [...(earlier?.doubtful ?? [])]
	for (const { file, print } of inOrder(prints)) {
		const filled = fillSetup(after, print, !started && !earlier && files.length === 0)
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
	return { files, failed, doubtful: spelled.doubtful, guesses, before, after: setup, earlier }
}

/** What was filled in without a print, as long as it stands as it was. */
const standing = ({ guesses, after }: Reading, setup: MatchSetup) =>
	guesses.filter((guess) => (guess === 'stadium' ? setup.stadium === after.stadium : setup[guess].coach === after[guess].coach))

const withoutGuesses = (reading: Reading, setup: MatchSetup) =>
	standing(reading, setup).reduce<MatchSetup>(
		(bare, guess) => (guess === 'stadium' ? { ...bare, stadium: '' } : { ...bare, [guess]: { ...bare[guess], coach: '' } }),
		setup,
	)

const guessed = (reading: Reading, setup: MatchSetup) =>
	standing(reading, setup).map((guess) => (guess === 'stadium' ? setup.stadium : `${m.matchCoachOf({ team: setup[guess].name })} – ${setup[guess].coach}`))

const isEditable = (target: EventTarget | null) =>
	target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
	started: boolean
}

/** Prints of the match, chosen, pasted or dropped on the window, fill the form by themselves. */
export default function PrintImport({ setup, onChange, started }: Props) {
	const [busy, setBusy] = useState(false)
	const [reading, setReading] = useState<Reading | null>(null)
	const offered = useOfferedPrints()
	const latest = useRef({ setup, onChange, started, busy, reading })
	useLayoutEffect(() => {
		latest.current = { setup, onChange, started, busy, reading }
	})

	const read = useCallback(async (sources: Source[]) => {
		if (sources.length === 0 || latest.current.busy) return
		latest.current.busy = true
		setBusy(true)
		try {
			const { setup, reading, started } = latest.current
			const result = await readPrints(sources, setup, reading?.files.length ? reading : null, started)
			// None of them was of any use when it still is what it was.
			if (result.files.length > 0 && result.after !== reading?.after) latest.current.onChange(result.after)
			setReading(result)
		} finally {
			setBusy(false)
		}
	}, [])

	useEffect(() => {
		if (offered.length > 0 && !busy) void read(takePrints().map(fromFile))
	}, [offered, busy, read])

	useEffect(() => {
		// In a field, only what is a picture is ours; anywhere else there is nothing to paste a text into.
		const onPaste = (event: ClipboardEvent) => {
			if (!isEditable(event.target) || ![...(event.clipboardData?.types ?? [])].includes('Files')) return
			event.preventDefault()
			void read([fromClipboard()])
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== 'v' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || isEditable(event.target)) return
			event.preventDefault()
			void read([fromClipboard()])
		}
		window.addEventListener('paste', onPaste)
		window.addEventListener('keydown', onKeyDown)
		return () => {
			window.removeEventListener('paste', onPaste)
			window.removeEventListener('keydown', onKeyDown)
		}
	}, [read])

	async function choose() {
		const chosen = await dialog.open({ multiple: true, filters: [{ name: 'PNG, JPG', extensions: PICTURES }] })
		if (chosen) await read((Array.isArray(chosen) ? chosen : [chosen]).map(fromFile))
	}

	const filled = reading !== null && reading.files.length > 0
	const missing = filled ? missingFields(setup) : []
	// Once a name is corrected there is no more to say about it.
	const written = new Set([
		...squadOf(setup.home),
		...squadOf(setup.away),
		...Object.values(setup.officials ?? {}),
		...[setup.home.coach, setup.away.coach, setup.home.name, setup.away.name, setup.stadium],
	])
	const guesses = filled ? guessed(reading, setup) : []
	const doubtful = filled ? reading.doubtful.filter((name) => written.has(name)) : []
	const uneven = filled ? [setup.home, setup.away].filter(({ players }) => players.length > 0 && players.length !== 11) : []
	// Anything written since would go with it.
	const untouched = filled && sameSetup(setup, reading.after)

	return (
		<div className="space-y-2">
			<div className="flex gap-2">
				<Button type="button" variant="outline" onClick={() => void choose()} disabled={busy} aria-busy={busy} className="h-10 min-w-0 flex-1">
					{busy ? <Spinner className="h-4 w-4" /> : <ScanText />}
					<span className="truncate">{busy ? m.matchPrintReading() : m.matchPrintChoose()}</span>
				</Button>
				<Button type="button" variant="outline" onClick={() => void read([fromClipboard()])} disabled={busy} className="h-10 min-w-0">
					<ClipboardPaste />
					<span className="truncate">{m.matchPrintPaste()}</span>
				</Button>
			</div>
			<div role="status" className="space-y-1 text-xs leading-relaxed text-muted-foreground">
				{!reading && <p>{m.matchPrintHint()}</p>}
				{filled && (
					<p className="text-foreground/85">
						{m.matchPrintFilled({ files: reading.files.join(', ') })}{' '}
						{missing.length > 0 && (
							<span className="text-muted-foreground">{m.matchPrintMissing({ fields: missing.map((field) => FIELDS[field]()).join(', ') })}</span>
						)}{' '}
						{untouched && (
							<button
								type="button"
								onClick={() => {
									onChange(reading.before)
									setReading(reading.earlier)
								}}
								className="cursor-pointer rounded font-medium text-foreground underline underline-offset-2 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
								{m.matchUndo()}
							</button>
						)}
					</p>
				)}
				{guesses.length > 0 && <p>{m.matchPrintKnown({ facts: guesses.join('; ') })}</p>}
				{doubtful.length > 0 && <Warning>{m.matchPrintCheck({ names: doubtful.join(', ') })}</Warning>}
				{uneven.map(({ name, players }) => (
					<Warning key={name}>{m.matchPrintCount({ team: name, count: String(players.length) })}</Warning>
				))}
				{reading?.failed.map(({ file, reason, match = '' }) => (
					<Warning key={file + reason}>{FAILURES[reason]({ file, match })}</Warning>
				))}
			</div>
		</div>
	)
}

const Warning = ({ children }: { children: string }) => <p className="text-amber-700 dark:text-amber-400">{children}</p>
