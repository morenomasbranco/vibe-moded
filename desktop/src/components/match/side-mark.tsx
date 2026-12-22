import type { Side } from '~/lib/match/types'
import { cn } from '~/lib/style'

/** The home side is the full dot, the away side the ring: told apart without colours, on any theme. */
export default function SideMark({ side, className }: { side: Side; className?: string }) {
	return (
		<span
			aria-hidden
			className={cn(
				'inline-block h-2 w-2 shrink-0 rounded-full border-[1.5px] border-foreground/70',
				side === 'home' ? 'bg-foreground/70' : 'bg-transparent',
				className,
			)}
		/>
	)
}
