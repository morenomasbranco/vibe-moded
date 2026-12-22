import { Square } from 'lucide-react'
import { m } from '~/paraglide/messages.js'
import LiveTranscriptPanel from '~/components/live-transcript-panel'
import MatchReport from '~/components/match/match-report'
import { LevelBar, SourceIcon, isWarning, sourceNote, sourceNoteLabel } from '~/components/recording-meter'
import { Button } from '~/components/ui/button'
import { Spinner } from '~/components/ui/spinner'
import { changeMatch, useMatchSession } from '~/lib/match/session'
import type { RecordingSource } from '~/lib/recording-controller'
import { formatElapsed, sourceLabel } from '~/lib/recording-messages'
import { useRecordingController, useRecordingElapsed, useRecordingLevels, useRecordingState } from '~/providers/recording'
import { useRecordingPanel } from './record-panel'

function Source({ source, saving }: { source: RecordingSource; saving: boolean }) {
	const { levels } = useRecordingLevels()
	const note = sourceNote(source.role, source)
	const label = note ? `${source.name} · ${sourceNoteLabel(note)}` : source.name
	return (
		<div className="flex min-w-0 items-center gap-2" title={`${sourceLabel(source.role)}: ${label}`}>
			<SourceIcon role={source.role} className="h-4 w-4 shrink-0 text-muted-foreground" />
			<LevelBar level={saving || isWarning(note) ? 0 : (levels[source.role] ?? 0)} className="w-20 shrink-0" />
			{isWarning(note) && <span className="truncate text-[11px] font-medium text-amber-600 dark:text-amber-400">{sourceNoteLabel(note!)}</span>}
		</div>
	)
}

/**
 * Added: the "Jogo" tab during the match. Above, the recording's clock, its sources and Stop;
 * then the commentary as it is said, and what is made of it: the summary and the chronicle.
 */
export default function MatchLive() {
	const controller = useRecordingController()
	const { phase, sources } = useRecordingState()
	const seconds = useRecordingElapsed()
	const { document, provisional } = useMatchSession()
	const saving = phase === 'saving'
	useRecordingPanel()

	return (
		<div className="flex min-h-0 w-full flex-1 flex-col gap-3">
			<div className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-border bg-muted/30 px-4 py-2.5">
				<span dir="ltr" role="timer" className="font-mono text-xl tracking-tight tabular-nums">
					{formatElapsed(seconds)}
				</span>
				{sources.map((source) => (
					<Source key={source.role} source={source} saving={saving} />
				))}
				<Button onClick={() => void controller.stop()} disabled={saving} aria-busy={saving} className="ms-auto h-9 rounded-xl px-4">
					{saving ? <Spinner className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5 fill-current" />}
					{saving ? m.recordingSaving() : m.stopRecording()}
				</Button>
			</div>
			<div className="shrink-0">
				<LiveTranscriptPanel always title={m.matchTranscript()} className="h-[15vh] max-h-none min-h-[88px]" />
			</div>
			{document && (
				<div className="min-h-0 flex-1">
					<MatchReport document={document} onChange={changeMatch} live nowMs={seconds * 1000} provisional={provisional} />
				</div>
			)}
		</div>
	)
}
