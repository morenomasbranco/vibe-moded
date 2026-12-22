import { Download, X } from 'lucide-react'
import { useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { streamModel } from '~/lib/live-stream'
import { installCatalogModel, useInstallState } from '~/lib/model-install'
import { useLiveTranscriptSettings } from '~/lib/translation'

function megabytes(bytes: number) {
	return `${Math.round(bytes / 1_000_000)} MB`
}

/**
 * Added: under the live transcript, when no engine listens continuously here (no Apple engine, no
 * Nemotron file): one offer to download Nemotron, through the same install as the model catalog.
 * Dismissed once, it stays dismissed.
 */
export function LiveStreamOffer() {
	const [settings, setSettings] = useLiveTranscriptSettings()
	const install = useInstallState()
	const [result, setResult] = useState<'ready' | 'failed' | null>(null)
	const model = streamModel()
	if (!model || settings.streamOfferDismissed) return null
	const downloading = install.active?.id === model.id

	async function download() {
		if (!model) return
		try {
			const outcome = await installCatalogModel(model)
			setResult(outcome.status === 'installed' ? 'ready' : outcome.status === 'cancelled' || outcome.status === 'busy' ? null : 'failed')
		} catch (error) {
			console.error('[live] Nemotron download failed:', error)
			setResult('failed')
		}
	}

	return (
		<div className="flex items-start gap-2 border-t border-border/45 px-3 py-2 text-xs text-muted-foreground">
			<p className="min-w-0 flex-1 leading-5">
				{result === 'ready'
					? m.liveStreamOfferReady()
					: result === 'failed'
						? m.liveStreamOfferFailed()
						: m.liveStreamOffer({ size: megabytes(model.size ?? 500_000_000) })}
			</p>
			{result !== 'ready' && (
				<button
					type="button"
					disabled={downloading || Boolean(install.active)}
					onClick={() => void download()}
					className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-primary hover:bg-muted disabled:cursor-default disabled:opacity-70">
					<Download className="h-3 w-3" />
					{downloading ? m.liveStreamOfferDownloading({ percent: Math.round(install.active?.progress ?? 0) }) : m.liveStreamOfferDownload()}
				</button>
			)}
			<button
				type="button"
				aria-label={m.liveStreamOfferDismiss()}
				title={m.liveStreamOfferDismiss()}
				onClick={() => setSettings({ ...settings, streamOfferDismissed: true })}
				className="shrink-0 cursor-pointer rounded-md p-0.5 hover:bg-muted hover:text-foreground">
				<X className="h-3 w-3" />
			</button>
		</div>
	)
}
