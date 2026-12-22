import * as clipboard from '@tauri-apps/plugin-clipboard-manager'
import { Check, Copy, MessageSquareText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Spinner } from '~/components/ui/spinner'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/components/ui/dropdown-menu'
import { liveTranscriptText, useLiveTranscript, type LiveCopyPart } from '~/lib/live-transcript'
import { LiveStreamOffer } from './live-stream-offer'
import { formatElapsed } from '~/lib/recording-messages'
import { useLiveTranscriptSettings } from '~/lib/translation'
import { usePreferenceProvider } from '~/providers/preference'

/**
 * Under the recording clock: what has been said so far, in the language it was said in, and under
 * each piece its translation as soon as it is ready.
 */
export default function LiveTranscriptPanel() {
	const [settings] = useLiveTranscriptSettings()
	const preference = usePreferenceProvider()
	const { pieces, draft, transcribing, error, engine, installing, offerStreamModel } = useLiveTranscript()
	const [copied, setCopied] = useState(false)
	const scrollRef = useRef<HTMLDivElement>(null)
	const stickRef = useRef(true)

	// Follow the newest words unless the reader scrolled up.
	useEffect(() => {
		const element = scrollRef.current
		if (element && stickRef.current) element.scrollTop = element.scrollHeight
	}, [pieces, draft])

	if (!settings.enabled) return null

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
				<span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{m.liveTranscript()}</span>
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
						<button type="button" aria-label={m.copy()} className="ms-auto cursor-pointer rounded-md p-1 text-muted-foreground hover:text-foreground">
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
				className="max-h-[38vh] min-h-[96px] space-y-2.5 overflow-y-auto px-3 py-3 text-start">
				{installing && (
					<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
						<Spinner className="h-3 w-3" />
						{m.liveInstallingApple()}
					</span>
				)}
				{pieces.length === 0 && !draft && !error && !installing && (
					<p className="text-sm text-muted-foreground">{engine ? m.liveListeningStream() : m.liveListening()}</p>
				)}
				{pieces.map((piece) => (
					<div key={piece.index} className="flex gap-2.5">
						<span dir="ltr" className="mt-0.5 shrink-0 font-mono text-[10px] text-muted-foreground/70 tabular-nums">
							{formatElapsed(Math.floor(piece.offsetMs / 1000))}
						</span>
						<div className="min-w-0 flex-1 space-y-0.5">
							{piece.text === null && draft?.index === piece.index ? (
								<DraftText text={draft.text} translation={draft.translation} />
							) : piece.text === null ? (
								<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
									<Spinner className="h-3 w-3" />…
								</span>
							) : (
								<>
									<p className="text-sm leading-6 text-foreground">{piece.text}</p>
									{piece.translation === null ? (
										<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
											<Spinner className="h-3 w-3" />
											{m.translating()}
										</span>
									) : piece.translation && piece.translation !== piece.text ? (
										// Already in the target language: said once, not twice.
										<p className="text-sm leading-6 text-primary">{piece.translation}</p>
									) : null}
								</>
							)}
						</div>
					</div>
				))}
				{draft && !pieces.some((piece) => piece.index >= draft.index) && (
					<div className="flex gap-2.5">
						<span dir="ltr" className="mt-0.5 shrink-0 font-mono text-[10px] text-muted-foreground/70 tabular-nums">
							{formatElapsed(Math.floor(draft.offsetMs / 1000))}
						</span>
						<div className="min-w-0 flex-1 space-y-0.5">
							<DraftText text={draft.text} translation={draft.translation} />
						</div>
					</div>
				)}
				{error && <p className="text-xs text-destructive">{error}</p>}
			</div>
			{offerStreamModel && !engine && <LiveStreamOffer />}
		</div>
	)
}

/** Added: the words being spoken, lighter until their piece is transcribed for good. */
function DraftText({ text, translation }: { text: string; translation?: string }) {
	return (
		<>
			<p className="text-sm leading-6 text-foreground/55">{text}</p>
			{translation && translation !== text && <p className="text-sm leading-6 text-primary/55">{translation}</p>}
		</>
	)
}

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
