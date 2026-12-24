import * as dialog from '@tauri-apps/plugin-dialog'
import * as fs from '@tauri-apps/plugin-fs'
import { FileUp } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { fillSetup, isEmptySheet, missingFields, sameSetup, type SheetField } from '~/lib/match/sheet/fill'
import { takeSheets, useOfferedSheets } from '~/lib/match/sheet/inbox'
import type { SheetPage } from '~/lib/match/sheet/layout'
import { PdfError, readPdf, type PdfFailure } from '~/lib/match/sheet/pdf'
import { readSheet } from '~/lib/match/sheet/read'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'

/** `closed`: the system does not let the file be read. */
type Failure = PdfFailure | 'closed' | 'nothing' | 'several'

interface Reading {
	/** The sheets something was taken from. */
	files: string[]
	failed: { file: string; reason: Failure }[]
	before: MatchSetup
	after: MatchSetup
}

const FAILURES: Record<Failure, (inputs: { file: string }) => string> = {
	picture: m.matchSheetPicture,
	password: m.matchSheetPassword,
	unreadable: m.matchSheetUnreadable,
	closed: m.matchSheetClosed,
	nothing: m.matchSheetNothing,
	several: m.matchSheetSeveral,
}

const FIELDS: Record<SheetField, () => string> = {
	teams: m.matchMissingTeams,
	players: m.matchMissingPlayers,
	bench: m.matchMissingBench,
	competition: m.matchMissingCompetition,
	stadium: m.matchMissingStadium,
	referee: m.matchMissingReferee,
	assistants: m.matchMissingAssistants,
	fourth: m.matchMissingFourth,
	var: () => 'VAR',
	avar: () => 'AVAR',
}

const nameOf = (path: string) => path.split(/[\\/]/).pop() ?? path

/** One sheet after another into the same form: the line-ups may be in one and the referees in another. */
async function readSheets(paths: string[], before: MatchSetup): Promise<Reading> {
	const failed: Reading['failed'] = []
	const sheets: { file: string; pages: SheetPage[] }[] = []
	for (const path of paths) {
		const file = nameOf(path)
		try {
			const bytes = await fs.readFile(path).catch((error: unknown) => {
				failed.push({ file, reason: 'closed' })
				console.warn('could not open the match sheet', path, error)
			})
			if (bytes) sheets.push({ file, pages: await readPdf(bytes) })
		} catch (error) {
			console.warn('could not read the match sheet', path, error)
			failed.push({ file, reason: error instanceof PdfError ? error.reason : 'unreadable' })
		}
	}
	let after = before
	const files: string[] = []
	const take = ({ file, pages }: (typeof sheets)[number]): Failure | null => {
		const sheet = readSheet(pages, { home: after.home.name, away: after.away.name }, file)
		if (sheet.several) return 'several'
		if (isEmptySheet(sheet)) return 'nothing'
		after = fillSetup(after, sheet)
		files.push(file)
		return null
	}
	// A list of the referees of the whole round is read once the others have said which match it is.
	const again = sheets.filter((sheet) => {
		const reason = take(sheet)
		if (reason === 'nothing') failed.push({ file: sheet.file, reason })
		return reason === 'several'
	})
	for (const sheet of again) {
		const reason = take(sheet)
		if (reason) failed.push({ file: sheet.file, reason })
	}
	return { files, failed, before, after }
}

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
}

/** The match sheet in PDF, chosen or dropped on the window, fills the form by itself. */
export default function SheetImport({ setup, onChange }: Props) {
	const [busy, setBusy] = useState(false)
	const [reading, setReading] = useState<Reading | null>(null)
	const offered = useOfferedSheets()
	const latest = useRef({ setup, onChange })
	useLayoutEffect(() => {
		latest.current = { setup, onChange }
	})

	const read = useCallback(async (paths: string[]) => {
		if (paths.length === 0) return
		setBusy(true)
		try {
			const result = await readSheets(paths, latest.current.setup)
			if (result.files.length > 0) latest.current.onChange(result.after)
			setReading(result)
		} finally {
			setBusy(false)
		}
	}, [])

	useEffect(() => {
		if (offered.length > 0 && !busy) void read(takeSheets())
	}, [offered, busy, read])

	async function choose() {
		const chosen = await dialog.open({ multiple: true, filters: [{ name: 'PDF', extensions: ['pdf'] }] })
		if (chosen) await read(Array.isArray(chosen) ? chosen : [chosen])
	}

	const missing = reading && reading.files.length > 0 ? missingFields(setup) : []
	// Anything written since would go with it.
	const untouched = reading !== null && reading.files.length > 0 && sameSetup(setup, reading.after)

	return (
		<div className="space-y-2">
			<Button type="button" variant="outline" onClick={() => void choose()} disabled={busy} aria-busy={busy} className="h-10 w-full">
				{busy ? <Spinner className="h-4 w-4" /> : <FileUp />}
				{busy ? m.matchSheetReading() : m.matchSheetChoose()}
			</Button>
			<div role="status" className="space-y-1 text-xs leading-relaxed text-muted-foreground">
				{!reading && <p>{m.matchSheetHint()}</p>}
				{reading && reading.files.length > 0 && (
					<p className="text-foreground/85">
						{m.matchSheetFilled({ files: reading.files.map((file) => `«${file}»`).join(', ') })}{' '}
						{missing.length > 0 && (
							<span className="text-muted-foreground">{m.matchSheetMissing({ fields: missing.map((field) => FIELDS[field]()).join(', ') })}</span>
						)}{' '}
						{untouched && (
							<button
								type="button"
								onClick={() => {
									onChange(reading.before)
									setReading(null)
								}}
								className="cursor-pointer rounded font-medium text-foreground underline underline-offset-2 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
								{m.matchUndo()}
							</button>
						)}
					</p>
				)}
				{reading?.failed.map(({ file, reason }) => (
					<p key={file} className="text-amber-700 dark:text-amber-400">
						{FAILURES[reason]({ file })}
					</p>
				))}
			</div>
		</div>
	)
}
