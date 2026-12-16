import * as clipboard from '@tauri-apps/plugin-clipboard-manager'
import { Check, Copy, Languages, MessageSquareText } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Spinner } from '~/components/ui/spinner'
import { liveTranscriptText, useLiveTranscript } from '~/lib/live-transcript'
import { formatElapsed } from '~/lib/recording-messages'
import { cn } from '~/lib/style'
import { languageLabel, useLiveTranscriptSettings, useTranslationSettings } from '~/lib/translation'
import { usePreferenceProvider } from '~/providers/preference'

type Mode = 'original' | 'translation' | 'both'

/** Under the recording clock: what has been said so far, and its translation, as it arrives. */
export default function LiveTranscriptPanel() {
	const [settings] = useLiveTranscriptSettings()
	const [translation] = useTranslationSettings()
	const preference = usePreferenceProvider()
	const { pieces, transcribing, error } = useLiveTranscript()
	const [mode, setMode] = useState<Mode>('both')
	const [copied, setCopied] = useState(false)
	const scrollRef = useRef<HTMLDivElement>(null)
	const stickRef = useRef(true)

	const translating = translation.auto && translation.live && Boolean(translation.targetLanguage.trim())
	const hasTranslation = pieces.some((piece) => piece.translation !== undefined)
	const showTranslation = (translating || hasTranslation) && mode !== 'original'
	const showOriginal = !(translating || hasTranslation) || mode !== 'translation'

	// Follow the newest words unless the reader scrolled up.
	useEffect(() => {
		const element = scrollRef.current
		if (element && stickRef.current) element.scrollTop = element.scrollHeight
	}, [pieces])

	if (!settings.enabled) return null

	async function copy() {
		const text = liveTranscriptText(pieces, showTranslation && !showOriginal)
		if (!text) return
		await clipboard.writeText(text)
		setCopied(true)
		window.setTimeout(() => setCopied(false), 1500)
	}

	const modes: { value: Mode; label: string }[] = [
		{ value: 'original', label: m.liveOriginal() },
		{ value: 'translation', label: languageLabel(translation.targetLanguage) },
		{ value: 'both', label: m.liveBoth() },
	]

	return (
		<div className="w-full rounded-xl border border-border/60 bg-card">
			<div className="flex items-center gap-2 border-b border-border/45 px-3 py-2">
				<span className="relative flex h-2 w-2">
					<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/60" />
					<span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" />
				</span>
				<span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{m.liveTranscript()}</span>
				{transcribing && <Spinner className="h-3 w-3 text-muted-foreground" />}
				<div className="ms-auto flex items-center gap-1">
					{(translating || hasTranslation) && (
						<div className="inline-flex items-center gap-0.5 rounded-full border border-border bg-muted/50 p-0.5">
							<Languages className="mx-1 h-3 w-3 text-muted-foreground" />
							{modes.map((option) => (
								<button
									key={option.value}
									type="button"
									onClick={() => setMode(option.value)}
									className={cn(
										'max-w-[9rem] cursor-pointer truncate rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
										mode === option.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
									)}>
									{option.label}
								</button>
							))}
						</div>
					)}
					<button
						type="button"
						onClick={() => void copy()}
						aria-label={m.copy()}
						className="cursor-pointer rounded-md p-1 text-muted-foreground hover:text-foreground">
						{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
					</button>
				</div>
			</div>
			<div
				ref={scrollRef}
				onScroll={(event) => {
					const element = event.currentTarget
					stickRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 40
				}}
				dir={preference.textAreaDirection}
				className="max-h-[38vh] min-h-[96px] space-y-2.5 overflow-y-auto px-3 py-3 text-start">
				{pieces.length === 0 && !error && <p className="text-sm text-muted-foreground">{m.liveListening()}</p>}
				{pieces.map((piece) => (
					<div key={piece.index} className="flex gap-2.5">
						<span dir="ltr" className="mt-0.5 shrink-0 font-mono text-[10px] text-muted-foreground/70 tabular-nums">
							{formatElapsed(Math.floor(piece.offsetMs / 1000))}
						</span>
						<div className="min-w-0 flex-1 space-y-0.5">
							{piece.text === null ? (
								<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
									<Spinner className="h-3 w-3" />…
								</span>
							) : (
								<>
									{showOriginal && (
										<p className={cn('text-sm leading-6 text-foreground', showTranslation && 'text-foreground/80')}>{piece.text}</p>
									)}
									{showTranslation &&
										(piece.translation === null ? (
											<span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
												<Spinner className="h-3 w-3" />
												{m.translating()}
											</span>
										) : piece.translation ? (
											<p className={cn('text-sm leading-6', showOriginal ? 'text-primary' : 'text-foreground')}>{piece.translation}</p>
										) : null)}
								</>
							)}
						</div>
					</div>
				))}
				{error && <p className="text-xs text-destructive">{error}</p>}
			</div>
		</div>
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
