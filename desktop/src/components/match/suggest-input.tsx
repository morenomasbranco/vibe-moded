import { useId, useState, type ComponentProps } from 'react'
import { Input } from '~/components/ui/input'
import { Popover, PopoverAnchor, PopoverContent } from '~/components/ui/popover'
import { cn } from '~/lib/style'
import { nameKey } from '~/lib/match/squad'

const SHOWN = 6

interface Props extends Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'list'> {
	value: string
	onChange: (value: string) => void
	suggestions: string[]
}

/**
 * A text box that suggests names as one types. A `<datalist>` would do, but the webviews this app
 * runs in on Linux do not show one. Any other text can still be typed.
 */
export default function SuggestInput({ value, onChange, suggestions, className, onKeyDown, onFocus, onBlur, ...props }: Props) {
	const listId = useId()
	const [open, setOpen] = useState(false)
	const [active, setActive] = useState(-1)

	const typed = nameKey(value)
	const matches = suggestions
		.filter((name) => {
			const key = nameKey(name)
			return key !== typed && (typed === '' || key.startsWith(typed) || key.includes(` ${typed}`))
		})
		.slice(0, SHOWN)
	const shown = open && matches.length > 0

	function choose(name: string) {
		onChange(name)
		setOpen(false)
		setActive(-1)
	}

	return (
		<Popover open={shown} onOpenChange={setOpen}>
			<PopoverAnchor asChild>
				<Input
					{...props}
					value={value}
					autoComplete="off"
					autoCorrect="off"
					spellCheck={false}
					role="combobox"
					aria-expanded={shown}
					aria-controls={shown ? listId : undefined}
					aria-autocomplete="list"
					aria-activedescendant={shown && active >= 0 ? `${listId}-${active}` : undefined}
					className={className}
					onChange={(event) => {
						onChange(event.target.value)
						setOpen(true)
						setActive(-1)
					}}
					onFocus={(event) => {
						onFocus?.(event)
						// Empty, the box waits for a letter or an arrow: a list over a form nobody touched is noise.
						if (value) setOpen(false)
					}}
					onBlur={(event) => {
						onBlur?.(event)
						setOpen(false)
					}}
					onKeyDown={(event) => {
						if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
							event.preventDefault()
							if (!shown) return setOpen(true)
							const step = event.key === 'ArrowDown' ? 1 : -1
							return setActive((active + step + matches.length) % matches.length)
						}
						if (shown && event.key === 'Enter' && matches[active]) {
							event.preventDefault()
							return choose(matches[active])
						}
						if (shown && event.key === 'Escape') {
							// Closes the list, not the dialog around it.
							event.preventDefault()
							event.stopPropagation()
							return setOpen(false)
						}
						onKeyDown?.(event)
					}}
				/>
			</PopoverAnchor>
			<PopoverContent
				id={listId}
				role="listbox"
				align="start"
				onOpenAutoFocus={(event) => event.preventDefault()}
				onCloseAutoFocus={(event) => event.preventDefault()}
				className="w-(--radix-popover-trigger-width) min-w-40 rounded-xl p-1">
				{matches.map((name, index) => (
					<div
						key={name}
						id={`${listId}-${index}`}
						role="option"
						aria-selected={index === active}
						// Before the blur, so the box keeps the focus.
						onMouseDown={(event) => {
							event.preventDefault()
							choose(name)
						}}
						onMouseMove={() => setActive(index)}
						className={cn('cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-sm', index === active && 'bg-accent')}>
						{name}
					</div>
				))}
			</PopoverContent>
		</Popover>
	)
}
