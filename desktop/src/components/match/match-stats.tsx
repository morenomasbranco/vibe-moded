import type { MatchAnalysis, TeamStats } from '~/lib/match/types'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'

const ROWS: { field: keyof TeamStats; label: () => string }[] = [
	{ field: 'shots', label: m.matchStatShots },
	{ field: 'shotsOnTarget', label: m.matchStatOnTarget },
	{ field: 'corners', label: m.matchStatCorners },
	{ field: 'offsides', label: m.matchStatOffsides },
	{ field: 'yellowCards', label: m.matchStatYellow },
	{ field: 'redCards', label: m.matchStatRed },
]

/** The numbers of the match, home on the left as on the scoreboard, the higher of the two darker. */
export default function MatchStats({ stats, home, away }: { stats: MatchAnalysis['stats']; home: string; away: string }) {
	return (
		<dl aria-label={m.matchStats()} className="mx-auto grid max-w-4xl grid-cols-3 gap-y-2 @[700px]/match:flex @[700px]/match:justify-between">
			{ROWS.map(({ field, label }) => {
				const [ours, theirs] = [stats.home[field], stats.away[field]]
				const figure = (value: number, higher: boolean) => (
					<span className={cn(higher ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{value}</span>
				)
				return (
					<div
						key={field}
						className="flex min-w-0 flex-col-reverse px-1 text-center @[700px]/match:flex-row @[700px]/match:items-baseline @[700px]/match:gap-2">
						<dt className="truncate text-[11px] leading-4 @[700px]/match:text-xs @[700px]/match:leading-5 text-muted-foreground">{label()}</dt>
						<dd className="text-sm leading-5 tabular-nums">
							<span aria-hidden className="grid grid-cols-[1fr_auto_1fr] gap-x-1">
								<span className="text-end">{figure(ours, ours > theirs)}</span>
								<span className="text-muted-foreground/60">–</span>
								<span className="text-start">{figure(theirs, theirs > ours)}</span>
							</span>
							<span className="sr-only">{m.matchScoreLabel({ home, homeGoals: String(ours), away, awayGoals: String(theirs) })}</span>
						</dd>
					</div>
				)
			})}
		</dl>
	)
}
