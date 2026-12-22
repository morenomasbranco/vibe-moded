import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { m } from '~/paraglide/messages.js'
import MatchReport from '~/components/match/match-report'
import { Button } from '~/components/ui/button'
import { fromFullTranscript } from '~/lib/match/session'
import type { MatchDocument } from '~/lib/match/types'
import { useSession } from '../session'
import type { Job } from '../hooks/use-transcribe-queue'

/**
 * Added: the match tab of a recording made in the "Jogo" mode, open to corrections like it was
 * live. Once the complete transcription is there, the match can be read again from it.
 */
export default function MatchView({ job, document }: { job: Job; document: MatchDocument }) {
	const { matches } = useSession()
	const offerFull = document.source !== 'full' && job.status === 'done' && job.segments.length > 0

	function redo() {
		matches.change(job, fromFullTranscript(document, job.segments))
		toast.success(m.matchRedone(), {
			position: 'bottom-center',
			action: { label: m.matchUndo(), onClick: () => matches.change(job, document) },
		})
	}

	return (
		<div className="h-full min-h-0 overflow-x-hidden overflow-y-auto">
			<div className="mx-auto w-full max-w-[1400px] px-6 py-8">
				{offerFull && (
					<div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-border bg-muted/30 px-4 py-3">
						<p className="min-w-0 flex-1 basis-72 text-[13px] text-muted-foreground">{m.matchRedoDescription()}</p>
						<Button variant="secondary" size="sm" className="rounded-full px-3 text-[12px]" onClick={redo}>
							<RefreshCw className="h-3.5 w-3.5" />
							{m.matchRedo()}
						</Button>
					</div>
				)}
				<MatchReport document={document} onChange={(changed) => matches.change(job, changed)} live={false} nowMs={null} provisional={null} />
			</div>
		</div>
	)
}
