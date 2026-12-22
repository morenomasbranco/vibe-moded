import { ArrowDownWideNarrow, ArrowUpNarrowWide, Plus } from 'lucide-react'
import { memo, useMemo, useRef, useState, type ReactNode } from 'react'
import type { MatchEvent } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'
import { isMain } from './corrections'
import type { TeamLabels } from './event-text'
import { JumpToNewest, Segmented, ToolButton } from './parts'
import TimelineRow, { type RowActions } from './timeline-row'
import { useFollow } from './use-follow'

interface Props extends RowActions {
	/** In match order. */
	events: MatchEvent[]
	/** Read from the words still being spoken. */
	hearing: MatchEvent[]
	teams: TeamLabels
	/** The column then scrolls by itself instead of with the page. */
	live: boolean
	/** What the header begins with when there is room for one column only. */
	switcher: ReactNode
	onAdd: () => void
	className?: string
}

/** The score as the match went into each of its pauses. */
function scoresAtPauses(events: MatchEvent[]) {
	const scores = new Map<string, string>()
	let current = '0–0'
	for (const event of events) {
		if (event.kind === 'goal' && event.score) current = `${event.score.home}–${event.score.away}`
		if (event.kind === 'halftime' || event.kind === 'fulltime') scores.set(event.id, current)
	}
	return scores
}

/** "Resumo": what happened, one line each. */
export default memo(function Timeline({ events, hearing, teams, live, switcher, onAdd, onEdit, onRemove, onConfirm, className }: Props) {
	const [filter, setFilter] = useState<'main' | 'all'>('main')
	const [newestFirst, setNewestFirst] = useState(live)
	const listRef = useRef<HTMLDivElement>(null)

	const shown = useMemo(() => {
		const chosen = [...events, ...hearing].filter((event) => filter === 'all' || isMain(event))
		return newestFirst ? chosen.reverse() : chosen
	}, [events, hearing, filter, newestFirst])
	const scores = useMemo(() => scoresAtPauses(events), [events])
	const edge = newestFirst ? 'top' : 'bottom'
	const { onScroll, away, follow } = useFollow(listRef, edge, live, shown)
	const Order = newestFirst ? ArrowDownWideNarrow : ArrowUpNarrowWide

	return (
		<section aria-label={m.matchSummary()} className={cn('min-w-0 flex-col', live && 'min-h-0', className)}>
			<header className="flex h-10 shrink-0 items-center gap-1 pb-2">
				<div className="me-auto @[900px]/match:hidden">{switcher}</div>
				<h3 className="me-auto hidden text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase @[900px]/match:block">
					{m.matchSummary()}
				</h3>
				<Segmented
					label={m.matchFilter()}
					value={filter}
					onChange={setFilter}
					options={[
						{ value: 'main', label: m.matchFilterMain() },
						{ value: 'all', label: m.matchFilterAll() },
					]}
					className="me-1"
				/>
				<ToolButton label={newestFirst ? m.matchNewestFirst() : m.matchOldestFirst()} onClick={() => setNewestFirst(!newestFirst)}>
					<Order className="h-4 w-4" />
				</ToolButton>
				<ToolButton label={m.matchAddEvent()} onClick={onAdd}>
					<Plus className="h-4 w-4" />
					{m.matchAdd()}
				</ToolButton>
			</header>
			<div className={cn('relative', live && 'flex min-h-0 flex-1 flex-col')}>
				<JumpToNewest shown={away} edge={edge} onClick={follow} />
				<div ref={listRef} onScroll={onScroll} className={cn(live && 'min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none]')}>
					{shown.length > 0 ? (
						<ol className="space-y-px">
							{shown.map((event) => (
								<TimelineRow
									key={event.provisional ? `hearing-${event.id}` : event.id}
									event={event}
									teams={teams}
									score={scores.get(event.id) ?? null}
									onEdit={onEdit}
									onRemove={onRemove}
									onConfirm={onConfirm}
								/>
							))}
						</ol>
					) : (
						<p className="py-3 text-sm leading-relaxed text-muted-foreground">
							{events.length > 0
								? m.matchEventsOnlyMinor({ count: String(events.length) })
								: live
									? m.matchEventsEmptyLive()
									: m.matchEventsEmpty()}
						</p>
					)}
				</div>
			</div>
		</section>
	)
})
