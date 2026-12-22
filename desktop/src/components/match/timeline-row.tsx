import { Check, Pencil, Trash2 } from 'lucide-react'
import { memo, useId, useState, type ReactNode } from 'react'
import { formatElapsed } from '~/lib/recording-messages'
import type { MatchEvent } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { EventIcon } from './event-icon'
import { lacksTeam } from './corrections'
import { describeEvent, minuteLabel, namesTeam, type TeamLabels } from './event-text'
import SideMark from './side-mark'

export interface RowActions {
	onEdit: (event: MatchEvent) => void
	onRemove: (event: MatchEvent) => void
	onConfirm: (event: MatchEvent) => void
}

const COURSE = new Set(['kickoff', 'halftime', 'secondHalf', 'extraTime', 'shootout', 'fulltime'])

function RowButton({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: ReactNode }) {
	return (
		<button
			type="button"
			aria-label={label}
			title={label}
			onClick={onClick}
			className={cn(
				'flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none',
				className,
			)}>
			{children}
		</button>
	)
}

interface Props extends RowActions {
	event: MatchEvent
	teams: TeamLabels
	/** The score at this point, shown with the end of a half. */
	score: string | null
}

/** One event: when, what, whose. Pressed, it shows the words it was read from. */
const TimelineRow = memo(function TimelineRow({ event, teams, score, onEdit, onRemove, onConfirm }: Props) {
	const id = useId()
	const [open, setOpen] = useState(false)
	const course = COURSE.has(event.kind)
	const goal = event.kind === 'goal'
	const doubtful = Boolean(event.uncertain && !event.manual)
	const shownScore = goal && event.score ? `${event.score.home}–${event.score.away}` : score
	const quote = event.quote.trim()

	const words = (
		<span className={cn('min-w-0 break-words', goal && 'font-semibold', course && 'font-medium')}>
			{describeEvent(event, teams)}{' '}
			{doubtful && (
				<span className="inline-block rounded-full bg-amber-500/15 px-1.5 text-[11px] leading-[18px] font-medium whitespace-nowrap text-amber-800 dark:text-amber-300">
					{m.matchToConfirm()}
				</span>
			)}
			{event.provisional && <span className="sr-only">({m.matchStillHearing()})</span>}
		</span>
	)

	return (
		<li
			data-anchor={event.id}
			className={cn(
				'group relative rounded-lg transition-colors duration-150',
				goal ? 'bg-muted/70' : 'hover:bg-muted/50',
				event.provisional && 'opacity-55',
			)}>
			<div className="grid grid-cols-[2.75rem_1.5rem_minmax(0,1fr)_auto] items-start gap-x-2 px-2 py-[7px]">
				<span className="text-end text-xs leading-5 text-muted-foreground tabular-nums">{minuteLabel(event)}</span>
				<span className="flex h-5 items-center justify-center">
					<EventIcon event={event} />
				</span>
				{quote && !event.provisional ? (
					<button
						type="button"
						aria-expanded={open}
						aria-controls={open ? id : undefined}
						title={open ? undefined : `«${quote}»`}
						onClick={() => setOpen(!open)}
						lang="pt-PT"
						dir="ltr"
						className="min-w-0 cursor-pointer rounded text-start text-sm leading-5 text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none">
						{words}
					</button>
				) : (
					<p lang="pt-PT" dir="ltr" className="min-w-0 text-start text-sm leading-5 text-foreground">
						{words}
					</p>
				)}
				<span
					className={cn(
						'flex max-w-32 min-w-0 items-center gap-1.5 text-xs leading-5 text-muted-foreground',
						!event.provisional && 'group-focus-within:invisible group-hover:invisible',
					)}>
					{event.side && !namesTeam(event) && (
						<>
							<SideMark side={event.side} />
							<span className="truncate">{teams[event.side].name}</span>
						</>
					)}
					{lacksTeam(event) && !event.provisional && <span className="italic">{m.matchWhichTeam()}</span>}
					{shownScore && (
						<span dir="ltr" className="shrink-0 ps-1 text-sm font-semibold text-foreground tabular-nums">
							{shownScore}
						</span>
					)}
				</span>
			</div>
			{open && quote && (
				<div id={id} className="ps-[5.75rem] pe-3 pb-2.5">
					<blockquote lang="pt-PT" dir="ltr" className="border-s-2 border-border ps-2.5 text-[13px] leading-5 text-muted-foreground">
						«{quote}»
					</blockquote>
					<p className="mt-1 text-[11px] leading-4 text-muted-foreground">
						{m.matchHeardAt({ time: formatElapsed(Math.floor(event.offsetMs / 1000)) })}
					</p>
				</div>
			)}
			{!event.provisional && (
				// In the place of the team while the row is pointed at, so no row is wider for it.
				<div className="pointer-events-none absolute end-1 top-[3px] flex opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
					{doubtful && (
						<RowButton label={m.matchConfirm()} onClick={() => onConfirm(event)}>
							<Check className="h-4 w-4" />
						</RowButton>
					)}
					<RowButton label={m.matchEditEvent()} onClick={() => onEdit(event)}>
						<Pencil className="h-3.5 w-3.5" />
					</RowButton>
					<RowButton label={m.matchRemoveEvent()} onClick={() => onRemove(event)} className="hover:text-destructive">
						<Trash2 className="h-3.5 w-3.5" />
					</RowButton>
				</div>
			)}
		</li>
	)
})

export default TimelineRow
