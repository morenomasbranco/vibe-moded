import {
	ArrowDownUp,
	Ban,
	Cross,
	Flag,
	FlagTriangleRight,
	Flame,
	Goal,
	Pause,
	Play,
	Square,
	Target,
	Timer,
	TvMinimal,
	Users,
	X,
	type LucideIcon,
} from 'lucide-react'
import { SoccerBall } from '~/icons/soccer-ball'
import type { MatchEvent, MatchEventKind } from '~/lib/match/types'
import { cn } from '~/lib/style'

const ICONS: Partial<Record<MatchEventKind, LucideIcon>> = {
	kickoff: Play,
	halftime: Pause,
	secondHalf: Play,
	extraTime: Play,
	shootout: Goal,
	fulltime: Square,
	addedTime: Timer,
	disallowedGoal: Ban,
	penaltyAwarded: Goal,
	penaltyMissed: X,
	var: TvMinimal,
	shot: Target,
	chance: Flame,
	corner: Flag,
	offside: FlagTriangleRight,
	injury: Cross,
	substitution: ArrowDownUp,
	attendance: Users,
}

/** A card, as the referee holds it up. */
export function CardMark({ kind, className }: { kind: 'yellow' | 'red' | 'second'; className?: string }) {
	const card = 'block h-full w-full rounded-[2px]'
	if (kind === 'second') {
		return (
			<span aria-hidden className={cn('relative inline-block h-3.5 w-2.5', className)}>
				<span className={cn(card, 'absolute -start-[3px] -top-[2px] bg-amber-400')} />
				<span className={cn(card, 'relative bg-red-600')} />
			</span>
		)
	}
	return (
		<span aria-hidden className={cn('inline-block h-3.5 w-2.5', className)}>
			<span className={cn(card, kind === 'yellow' ? 'bg-amber-400' : 'bg-red-600')} />
		</span>
	)
}

/** What kind of event it is, at a glance; only the cards have a colour, as theirs means something.
 * Decorative: the words beside it say the same. */
export function EventIcon({ event }: { event: MatchEvent }) {
	if (event.kind === 'yellowCard') return <CardMark kind="yellow" />
	if (event.kind === 'redCard') return <CardMark kind={event.secondYellow ? 'second' : 'red'} />
	if (event.kind === 'goal') return <SoccerBall className="h-4 w-4 text-foreground" />
	const Icon = ICONS[event.kind] ?? Target
	return <Icon aria-hidden className="h-4 w-4 text-muted-foreground" />
}
