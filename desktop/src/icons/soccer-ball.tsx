import type { SVGProps } from 'react'

/**
 * Added: a football in the outline of the Lucide icons beside it (24×24, round 2px strokes, the
 * text's colour), which has none of its own.
 */
export function SoccerBall(props: SVGProps<SVGSVGElement>) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden
			{...props}>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 6.7q3 1.2 5 3.6 0 3.3-1.9 5.9-3.1.8-6.2 0Q7 13.6 7 10.3q2-2.4 5-3.6z" />
			<path d="M12 6.7V2" />
			<path d="m17 10.3 4.5-1.6" />
			<path d="m15.1 16.2 2.8 3.9" />
			<path d="m8.9 16.2-2.8 3.9" />
			<path d="M7 10.3 2.5 8.7" />
		</svg>
	)
}
