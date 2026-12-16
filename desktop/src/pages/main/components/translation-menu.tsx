import { Languages, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { Button } from '~/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '~/components/ui/popover'
import { Spinner } from '~/components/ui/spinner'
import { Switch } from '~/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { cn } from '~/lib/style'
import { engineOf, languageLabel } from '~/lib/translation'
import { useSession } from '../session'
import type { Job } from '../hooks/use-transcribe-queue'
import type { TranscriptTab } from '../hooks/use-transcript-view'
import { TranslationLanguageSelect } from './translation-language-select'

/** The toolbar's translation button: switch to the translation, translate (again), pick the language. */
export default function TranslationMenu({ job, tab, setTab }: { job: Job | null; tab: TranscriptTab; setTab: (tab: TranscriptTab) => void }) {
	const { translations } = useSession()
	const [open, setOpen] = useState(false)
	const { settings, setSettings } = translations

	const translation = job ? translations.byJob[job.id] : undefined
	const progress = job ? translations.pending[job.id] : undefined
	const error = job ? translations.errors[job.id] : undefined
	const translating = Boolean(progress)
	const hasText = (job?.segments.length ?? 0) > 0
	const canTranslate = hasText && job?.status !== 'running'
	if (!job || (!canTranslate && !translation)) return null

	const label = translating
		? progress && progress.total > 1
			? `${m.translating()} ${Math.min(progress.done + 1, progress.total)}/${progress.total}`
			: m.translating()
		: translation
			? m.translationTab()
			: m.translateTranscript()

	function run() {
		setOpen(false)
		if (job) void translations.translate(job).then((done) => done && setTab('translation'))
	}

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<Tooltip>
				<TooltipTrigger asChild>
					<PopoverTrigger asChild>
						<Button variant="ghost" size="sm" className="rounded-full px-3 text-[13px] font-medium" aria-label={label}>
							{translating ? <Spinner className="h-3.5 w-3.5" /> : <Languages className="h-3.5 w-3.5" />}
							{label}
						</Button>
					</PopoverTrigger>
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
			<PopoverContent align="end" className="w-72 rounded-2xl p-4">
				<p className="mb-2 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{m.translationSection()}</p>
				<div className="space-y-3">
					{translation && (
						<div className="inline-flex w-full items-center gap-1 rounded-full border border-border bg-muted/50 p-1">
							{(['transcript', 'translation'] as const).map((value) => (
								<button
									key={value}
									type="button"
									onClick={() => setTab(value)}
									className={cn(
										'flex-1 cursor-pointer truncate rounded-full px-2 py-1 text-[12px] font-medium transition-colors duration-150',
										tab === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
									)}>
									{value === 'transcript' ? m.segmentsTab() : languageLabel(translation.language)}
								</button>
							))}
						</div>
					)}

					<div className={cn('space-y-2', translation && 'border-t border-border pt-3')}>
						<span className="text-xs text-muted-foreground">{m.translationTargetLanguage()}</span>
						<TranslationLanguageSelect
							value={settings.targetLanguage}
							onChange={(targetLanguage) => setSettings({ ...settings, targetLanguage })}
						/>
						{canTranslate && (
							<Button size="sm" className="w-full rounded-lg" disabled={translating} onClick={run}>
								{translating ? (
									<Spinner className="h-3.5 w-3.5" />
								) : translation ? (
									<RefreshCw className="h-3.5 w-3.5" />
								) : (
									<Languages className="h-3.5 w-3.5" />
								)}
								{translation ? m.translateAgain() : m.translateTranscript()}
							</Button>
						)}
						{error && <p className="text-xs break-words text-destructive">{error}</p>}
					</div>

					<label className="flex cursor-pointer items-center justify-between gap-3 border-t border-border pt-3">
						<span className="text-sm text-foreground">{m.translateAutomatically()}</span>
						<Switch checked={settings.auto} onCheckedChange={(auto) => setSettings({ ...settings, auto })} />
					</label>
					<p className="text-[11px] text-muted-foreground">
						{engineOf(settings) === 'offline' ? m.translationOfflineShort() : m.translationUsesAi()}
					</p>
				</div>
			</PopoverContent>
		</Popover>
	)
}
