import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip'
import { cn } from '~/lib/style'
import { m } from '~/paraglide/messages.js'

/** The small pieces the form, the summary and the chronicle have in common. */

/** The label above a field. */
export const eyebrow = 'block text-[11px] leading-4 font-medium tracking-[0.08em] text-muted-foreground uppercase'

/** Whether the scoreboard shows the ground and the coaches, in the app's settings. */
export const SHOW_DETAILS = 'match.showDetails'

export function ToolButton({
	label,
	pressed,
	onClick,
	disabled,
	children,
}: {
	label: string
	pressed?: boolean
	onClick: () => void
	disabled?: boolean
	children: ReactNode
}) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-label={label}
					aria-pressed={pressed}
					disabled={disabled}
					onClick={onClick}
					className="flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-1.5 text-xs font-medium text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40">
					{children}
				</button>
			</TooltipTrigger>
			<TooltipContent side="bottom">{label}</TooltipContent>
		</Tooltip>
	)
}

/** A choice between two or three, joined like the source switcher of the home page. */
export function Segmented<Value extends string>({
	label,
	value,
	options,
	onChange,
	className,
}: {
	label: string
	value: Value
	options: { value: Value; label: string }[]
	onChange: (value: Value) => void
	className?: string
}) {
	return (
		<div role="group" aria-label={label} className={cn('inline-flex shrink-0 items-center rounded-full border border-border bg-muted/60 p-0.5', className)}>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={option.value === value}
					onClick={() => onChange(option.value)}
					className={cn(
						'h-6 flex-1 cursor-pointer rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none',
						option.value === value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
					)}>
					{option.label}
				</button>
			))}
		</div>
	)
}

/** Back to the newest end, for a reader who scrolled away from it. */
export function JumpToNewest({ shown, edge, onClick }: { shown: boolean; edge: 'top' | 'bottom'; onClick: () => void }) {
	if (!shown) return null
	const Arrow = edge === 'top' ? ArrowUp : ArrowDown
	return (
		<button
			type="button"
			onClick={onClick}
			className={cn(
				'absolute start-1/2 z-10 flex h-7 -translate-x-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-popover px-3 text-xs font-medium text-foreground shadow-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/80 focus-visible:outline-none rtl:translate-x-1/2',
				edge === 'top' ? 'top-2' : 'bottom-2',
			)}>
			<Arrow className="h-3.5 w-3.5" />
			{m.matchJumpToNewest()}
		</button>
	)
}
