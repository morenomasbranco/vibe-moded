import * as dialog from '@tauri-apps/plugin-dialog'
import { ClipboardPaste, ScanText } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { missingFields, sameSetup, type MissingField } from '~/lib/match/print/fill'
import { PICTURES } from '~/lib/match/print/inbox'
import { squadOf } from '~/lib/match/names'
import type { MatchSetup } from '~/lib/match/types'
import { m } from '~/paraglide/messages.js'
import { fromClipboard, fromFile, standing, useMatchImport, type Failure } from './use-match-import'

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

const isEditable = (target: EventTarget | null) =>
	target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

interface Props {
	setup: MatchSetup
	onChange: (setup: MatchSetup) => void
	started: boolean
}

/** Prints of the match, chosen, pasted or dropped on the window, fill the form by themselves. What was taken from them is said here. */
export default function PrintImport({ setup, onChange, started }: Props) {
	const { busy, reading, looking, take, undo } = useMatchImport(setup, onChange, started)

	useEffect(() => {
		// In a field, only what is a picture is ours; anywhere else there is nothing to paste a text into.
		const onPaste = (event: ClipboardEvent) => {
			if (!isEditable(event.target) || ![...(event.clipboardData?.types ?? [])].includes('Files')) return
			event.preventDefault()
			void take([fromClipboard()])
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== 'v' || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || isEditable(event.target)) return
			event.preventDefault()
			void take([fromClipboard()])
		}
		window.addEventListener('paste', onPaste)
		window.addEventListener('keydown', onKeyDown)
		return () => {
			window.removeEventListener('paste', onPaste)
			window.removeEventListener('keydown', onKeyDown)
		}
	}, [take])

	async function choose() {
		const chosen = await dialog.open({ multiple: true, filters: [{ name: 'PNG, JPG', extensions: PICTURES }] })
		if (chosen) await take((Array.isArray(chosen) ? chosen : [chosen]).map(fromFile))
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
	const guesses = !filled
		? []
		: standing(reading, setup).map((guess) =>
				guess === 'stadium' ? setup.stadium : `${m.matchCoachOf({ team: setup[guess].name })} – ${setup[guess].coach}`,
			)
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
				<Button type="button" variant="outline" onClick={() => void take([fromClipboard()])} disabled={busy} className="h-10 min-w-0">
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
								onClick={undo}
								className="cursor-pointer rounded font-medium text-foreground underline underline-offset-2 hover:no-underline focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
								{m.matchUndo()}
							</button>
						)}
					</p>
				)}
				{filled && reading.ground && reading.ground === setup.stadium && <p>{m.matchGroundFound({ stadium: reading.ground })}</p>}
				{looking && <p>{m.matchGroundLooking()}</p>}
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
