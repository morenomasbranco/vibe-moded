import * as clipboard from '@tauri-apps/plugin-clipboard-manager'
import { Check, Copy, MessageSquareText } from 'lucide-react'
import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Spinner } from '~/components/ui/spinner'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { liveTranscriptText, useLiveTranscript, type LiveCopyPart } from '~/lib/live-transcript'
import { useTypedRows, writtenPart, type LiveRow } from '~/lib/live-typing'
import { LiveStreamOffer } from './live-stream-offer'
import { formatElapsed } from '~/lib/recording-messages'
import { cn } from '~/lib/style'
import { useLiveTranscriptSettings } from '~/lib/translation'
import { usePreferenceProvider } from '~/providers/preference'

/** The rows that can still be being written; the ones before them only change with the transcript. */
const LIVE_ROWS = 4

/**
 * Under the recording clock: what has been said so far, written out as it is said, in the language
 * it was said in, and under each piece its translation as soon as it is ready.
 *
 * `always` shows it with the live transcript switched off in Settings (the match mode needs it);
 * `className` sizes the scrolling text.
 */
export default function LiveTranscriptPanel({ always = false, title, className }: { always?: boolean; title?: string; className?: string }) {
	const [settings] = useLiveTranscriptSettings()
	const preference = usePreferenceProvider()
	const { sessionId, pieces, draft, transcribing, error, engine, installing, offerStreamModel } = useLiveTranscript()
	const { rows, visible, writing } = useTypedRows(pieces, draft, sessionId)
	const settled = useMemo(() => rows.slice(0, -LIVE_ROWS), [rows])
	const [copied, setCopied] = useState(false)
	const scrollRef = useRef<HTMLDivElement>(null)
	const stickRef = useRef(true)

	// Follow the newest words unless the reader scrolled up.
	useLayoutEffect(() => {
		const element = scrollRef.current
		if (element && stickRef.current) element.scrollTop = element.scrollHeight
	}, [pieces, draft, visible])

	if (!settings.enabled && !always) return null

	const recent = rows.slice(settled.length)
	const waiting = pieces.some((piece) => piece.text === null && draft?.index !== piece.index)

	const translated = pieces.some((piece) => Boolean(piece.translation?.trim()))

	async function copy(part: LiveCopyPart) {
		const text = liveTranscriptText(pieces, part)
		if (!text) return
		await clipboard.writeText(text)
		setCopied(true)
		window.setTimeout(() => setCopied(false), 1500)
	}

	return (
		<div className="w-full rounded-xl border border-border/60 bg-card">
			<div className="flex items-center gap-2 border-b border-border/45 px-3 py-2">
				<span className="relative flex h-2 w-2">
					<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/60" />
					<span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
				</span>
				<span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{title ?? m.liveTranscript()}</span>
				{/* Added: which engine listens continuously, if one does. */}
				{engine && (
					<span className="rounded-full border border-border/60 px-1.5 py-px text-[10px] leading-4 text-muted-foreground/80">
						{engine === 'apple' ? m.liveEngineApple() : m.liveEngineNemotron()}
					</span>
				)}
				{transcribing && !engine && <Spinner className="h-3 w-3 text-muted-foreground" />}
				{/* Added: copy everything, only the original, or only the translation. */}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button
							type="button"
							aria-label={m.copy()}
							className="ms-auto cursor-pointer rounded-md p-1 text-muted-foreground hover:text-foreground">
							{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						{translated && <DropdownMenuItem onClick={() => void copy('both')}>{m.liveCopyBoth()}</DropdownMenuItem>}
						<DropdownMenuItem onClick={() => void copy('original')}>{m.liveCopyOriginal()}</DropdownMenuItem>
						{translated && <DropdownMenuItem onClick={() => void copy('translation')}>{m.liveCopyTranslation()}</DropdownMenuItem>}
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
			<div
				ref={scrollRef}
				onScroll={(event) => {
					const element = event.currentTarget
					stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40
				}}
				dir={preference.textAreaDirection}
				className={cn('max-h-[38vh] min-h-[96px] space-y-2.5 overflow-y-auto px-3 py-3 text-start', className)}>
				{installing && (
					<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
						<Spinner className="h-3 w-3" />
						{m.liveInstallingApple()}
					</span>
				)}
				{rows.length === 0 && !waiting && !error && !installing && (
					<p className="text-sm text-muted-foreground">{engine ? m.liveListeningStream() : m.liveListening()}</p>
				)}
				<Settled rows={settled} />
				{recent.map((row, at) => {
					const text = writtenPart(row, visible)
					if (text === null) return null
					// The caret stands where the next letter goes.
					const last = at === recent.length - 1 || visible <= recent[at + 1].start
					return (
						<Row
							key={row.index}
							offsetMs={row.offsetMs}
							text={text}
							draft={row.draft}
							caret={last && (writing || row.draft)}
							translation={translationOf(row, text)}
						/>
					)
				})}
				{waiting && !recent.some((row) => row.draft) && (
					<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
						<Spinner className="h-3 w-3" />…
					</span>
				)}
				{error && <p className="text-xs text-destructive">{error}</p>}
			</div>
			{offerStreamModel && !engine && <LiveStreamOffer />}
		</div>
	)
}

/** Already in Portuguese: said once, not twice. While the row is being written, its translation waits. */
function translationOf(row: LiveRow, written: string) {
	if (row.translation === null) return null
	if (!row.translation || row.translation === row.text) return undefined
	return row.draft || written.length === row.text.length ? row.translation : undefined
}

interface RowProps {
	offsetMs: number
	text: string
	draft: boolean
	caret: boolean
	/** null: on its way. */
	translation: string | null | undefined
}

/** One stretch of speech; the words the engine may still change are a little lighter. */
const Row = memo(function Row({ offsetMs, text, draft, caret, translation }: RowProps) {
	return (
		<div className="flex gap-2.5">
			<span dir="ltr" className="mt-1 shrink-0 font-mono text-[10px] text-muted-foreground/70 tabular-nums">
				{formatElapsed(Math.floor(offsetMs / 1000))}
			</span>
			<div className="min-w-0 flex-1 space-y-0.5">
				<p className={cn('text-sm leading-6 transition-colors duration-300', draft ? 'text-foreground/75' : 'text-foreground')}>
					{text}
					{caret && <span aria-hidden className="ms-px inline-block h-[1.05em] w-[2px] animate-pulse rounded-full bg-primary align-text-bottom" />}
				</p>
				{translation === null ? (
					<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
						<Spinner className="h-3 w-3" />
						{m.translating()}
					</span>
				) : translation ? (
					<p className={cn('text-sm leading-6', draft ? 'text-primary/70' : 'text-primary')}>{translation}</p>
				) : null}
			</div>
		</div>
	)
})

/** What is written for good: left alone while the newest words are being written out. */
const Settled = memo(function Settled({ rows }: { rows: LiveRow[] }) {
	return rows.map((row) => (
		<Row key={row.index} offsetMs={row.offsetMs} text={row.text} draft={false} caret={false} translation={translationOf(row, row.text)} />
	))
})

/** For the compact recording bar: the same panel, one click away, wherever the user is. */
export function LiveTranscriptButton() {
	const [settings] = useLiveTranscriptSettings()
	const { pieces } = useLiveTranscript()
	if (!settings.enabled) return null
	return (
		<Popover>
			<PopoverTrigger asChild>
				<button
					type="button"
					aria-label={m.liveTranscript()}
					title={m.liveTranscript()}
					className="relative flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
					<MessageSquareText className="h-3.5 w-3.5" />
					{pieces.length > 0 && <span className="absolute end-1 top-1 h-1.5 w-1.5 rounded-full bg-primary" />}
				</button>
			</PopoverTrigger>
			<PopoverContent align="center" className="w-[min(92vw,30rem)] rounded-2xl p-2">
				<LiveTranscriptPanel />
			</PopoverContent>
		</Popover>
	)
}
