import * as clipboard from '@tauri-apps/plugin-clipboard-manager'
import { downloadDir, join } from '@tauri-apps/api/path'
import * as dialog from '@tauri-apps/plugin-dialog'
import * as fs from '@tauri-apps/plugin-fs'
import { Check, Columns2, Copy, Download } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { m } from '~/paraglide/messages.js'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { cn } from '~/lib/style'
import { quoted } from '~/lib/quotes'
import { asSrt, asText, formatTimestamp, speakerName } from '~/lib/transcript'
import { usePersisted } from '~/lib/config-store'
import { languageLabel } from '~/lib/translation'
import { usePreferenceProvider } from '~/providers/preference'
import { useSession } from '../session'
import type { Job } from '../hooks/use-transcribe-queue'
import { textSizeClass, type TranscriptViewOptions } from '../hooks/use-transcript-view'

/** The original line a translated one came from: the same place, or else the same start. */
function originalOf(job: Job, index: number, start: number) {
	const same = job.segments[index]
	if (same && same.start === start) return same.text
	return job.segments.find((segment) => segment.start === start)?.text ?? null
}

/**
 * The Translation tab: the transcript in the chosen language, line for line with its timing, and,
 * when asked, each line in the language it was spoken beside it.
 */
export default function TranslationView({ job, options }: { job: Job; options: TranscriptViewOptions }) {
	const preference = usePreferenceProvider()
	const { translations } = useSession()
	const [copied, setCopied] = useState(false)
	const [showOriginal, setShowOriginal] = usePersisted<boolean>('translation.showOriginal', true)
	const translation = translations.byJob[job.id]
	const progress = translations.pending[job.id]
	const error = translations.errors[job.id]

	/** What Copy and the files hold: with the original shown, each line in both languages. */
	function exported(quote = true) {
		if (!translation) return []
		// Added: in Copy and TXT each paragraph is between «» quotes; subtitles keep the bare text.
		const text = (value: string) => (quote ? quoted(value) : value.trim())
		if (!showOriginal) return translation.segments.map((segment) => ({ ...segment, text: text(segment.text) }))
		return translation.segments.map((segment, index) => {
			const original = originalOf(job, index, segment.start)
			return { ...segment, text: original ? `${text(original)}\n${text(segment.text)}` : text(segment.text) }
		})
	}

	/** Plain text; in both languages, a blank line between one line and the next. */
	function plainText() {
		const lines = exported().map((segment) => asText([segment], m.speakerPrefix(), job.speakerNames))
		return lines.join(showOriginal ? '\n' : '')
	}

	async function copy() {
		if (!translation) return
		await clipboard.writeText(plainText())
		setCopied(true)
		window.setTimeout(() => setCopied(false), 1500)
	}

	async function save(format: 'txt' | 'srt') {
		if (!translation) return
		try {
			const code = translation.language.replace(/[^\w-]+/g, '_')
			let directory: string | null = null
			try {
				directory = await downloadDir()
			} catch {
				// No Downloads folder here; the dialog picks its own.
			}
			const name = `${job.name.replace(/[\\/:*?"<>|]+/g, '_')}.${code}.${format}`
			const target = await dialog.save({
				filters: [{ name: '', extensions: [format] }],
				canCreateDirectories: true,
				defaultPath: directory ? await join(directory, name) : name,
			})
			if (!target) return
			const text = format === 'srt' ? asSrt(exported(false), m.speakerPrefix(), job.speakerNames) : plainText()
			await fs.writeTextFile(target, text)
			toast.success(m.saveSuccess(), { description: name, position: 'bottom-center' })
		} catch (failure) {
			console.error('saving the translation failed:', failure)
			toast.error(String(failure instanceof Error ? failure.message : failure), { position: 'bottom-center' })
		}
	}

	return (
		<div className="h-full min-h-0 overflow-x-hidden overflow-y-auto">
			<div dir={preference.textAreaDirection} className="mx-auto w-full max-w-[86ch] px-8 py-10 xl:max-w-[96ch]">
				<div className="mb-8 flex flex-wrap items-center gap-2">
					<p className="text-[11px] font-medium tracking-[0.08em] whitespace-nowrap text-muted-foreground uppercase">
						{m.translationTab()}
						{translation && ` · ${languageLabel(translation.language)}`}
					</p>
					{translation && !progress && (
						<div className="ms-auto flex flex-wrap items-center gap-1">
							<Button
								variant={showOriginal ? 'secondary' : 'ghost'}
								size="sm"
								className="rounded-full px-3 text-[12px]"
								aria-pressed={showOriginal}
								onClick={() => setShowOriginal(!showOriginal)}>
								<Columns2 className="h-3.5 w-3.5" />
								{m.translationShowOriginal()}
							</Button>
							<Button variant="ghost" size="sm" className="rounded-full px-3 text-[12px]" onClick={() => void copy()}>
								{copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
								{m.copy()}
							</Button>
							<Button variant="ghost" size="sm" className="rounded-full px-3 text-[12px]" onClick={() => void save('txt')}>
								<Download className="h-3.5 w-3.5" />
								TXT
							</Button>
							<Button variant="ghost" size="sm" className="rounded-full px-3 text-[12px]" onClick={() => void save('srt')}>
								<Download className="h-3.5 w-3.5" />
								SRT
							</Button>
						</div>
					)}
				</div>

				{progress && (
					<div className="mb-6 space-y-2">
						<p className="flex items-center gap-2 text-sm text-muted-foreground">
							<Spinner className="h-3.5 w-3.5" />
							{m.translating()}
							{progress.total > 1 && ` · ${Math.min(progress.done + 1, progress.total)}/${progress.total}`}
						</p>
						<div className="h-1 w-48 overflow-hidden rounded-full bg-muted-foreground/15">
							<div
								className="h-full rounded-full bg-primary/70 transition-[width] duration-300"
								style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }}
							/>
						</div>
					</div>
				)}

				{error && !progress && <p className="mb-6 text-sm break-words text-destructive">{error}</p>}

				{translation && showOriginal && (
					<div className="mb-3 hidden gap-4 md:flex">
						{options.showTimestamps && (
							<span dir="ltr" aria-hidden className="invisible shrink-0 font-mono text-[11px] tabular-nums">
								{formatTimestamp(translation.segments[0]?.start ?? 0, false, '.', false)}
							</span>
						)}
						<div className="grid min-w-0 flex-1 grid-cols-2 gap-x-6 text-[11px] font-medium tracking-[0.08em] text-muted-foreground/70 uppercase">
							<span>{m.translationOriginal()}</span>
							<span>{languageLabel(translation.language)}</span>
						</div>
					</div>
				)}

				{translation && (
					<div className={cn('space-y-3', textSizeClass[options.textSize])}>
						{translation.segments.map((segment, index) => (
							<div key={index} className="flex gap-4">
								{options.showTimestamps && (
									<span dir="ltr" className="mt-[0.2em] shrink-0 font-mono text-[11px] text-muted-foreground/70 tabular-nums">
										{formatTimestamp(segment.start, false, '.', false)}
									</span>
								)}
								<div className="min-w-0 flex-1">
									{options.showSpeakers && segment.speaker != null && (
										<p className="text-[11px] font-medium text-muted-foreground">
											{speakerName(segment.speaker, m.speakerPrefix(), job.speakerNames)}
										</p>
									)}
									{showOriginal ? (
										<div className="grid gap-x-6 gap-y-1 md:grid-cols-2">
											<p className="leading-relaxed text-muted-foreground">{quoted(originalOf(job, index, segment.start))}</p>
											<p className="leading-relaxed text-foreground">{quoted(segment.text)}</p>
										</div>
									) : (
										<p className="leading-relaxed text-foreground">{quoted(segment.text)}</p>
									)}
								</div>
							</div>
						))}
					</div>
				)}

				{!translation && !progress && !error && <p className="text-sm text-muted-foreground">{m.translationEmpty()}</p>}
			</div>
		</div>
	)
}
