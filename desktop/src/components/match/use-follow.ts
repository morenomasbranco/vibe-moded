import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

const NEAR_PX = 32

/**
 * A list that grows while it is read: it stays at the newest end until the reader scrolls away,
 * and then what is being read stays where it is, even when lines arrive above it. Children are
 * recognised by `data-anchor`. With `active` false nothing here touches the scrolling.
 */
export function useFollow(ref: RefObject<HTMLDivElement | null>, edge: 'top' | 'bottom', active: boolean, content: unknown) {
	const followingRef = useRef(true)
	const anchorRef = useRef<{ id: string; top: number } | null>(null)
	const [away, setAway] = useState(false)

	const toEdge = useCallback(() => {
		const element = ref.current
		if (element) element.scrollTop = edge === 'top' ? 0 : element.scrollHeight
	}, [ref, edge])

	const onScroll = useCallback(() => {
		const element = ref.current
		// Hidden behind the other tab, it has no height and says nothing of what the reader wants.
		if (!element || element.clientHeight === 0) return
		const distance = edge === 'top' ? element.scrollTop : element.scrollHeight - element.scrollTop - element.clientHeight
		followingRef.current = distance < NEAR_PX
		setAway(!followingRef.current)
		const frame = element.getBoundingClientRect().top
		const first = [...element.querySelectorAll<HTMLElement>('[data-anchor]')].find((child) => child.getBoundingClientRect().bottom > frame)
		anchorRef.current = first ? { id: first.dataset.anchor!, top: first.getBoundingClientRect().top - frame } : null
	}, [ref, edge])

	useLayoutEffect(() => {
		const element = ref.current
		if (!active || !element) return
		if (followingRef.current) return toEdge()
		const anchor = anchorRef.current
		const child = anchor && [...element.querySelectorAll<HTMLElement>('[data-anchor]')].find((other) => other.dataset.anchor === anchor.id)
		if (anchor && child) element.scrollTop += child.getBoundingClientRect().top - element.getBoundingClientRect().top - anchor.top
	}, [ref, active, content, toEdge])

	// Shown again after the other tab, or with the window at another size: still at the newest end.
	useEffect(() => {
		const element = ref.current
		if (!active || !element || typeof ResizeObserver === 'undefined') return
		const observer = new ResizeObserver(() => {
			if (followingRef.current) toEdge()
		})
		observer.observe(element)
		return () => observer.disconnect()
	}, [ref, active, toEdge])

	const follow = useCallback(() => {
		followingRef.current = true
		setAway(false)
		toEdge()
	}, [toEdge])

	return { onScroll: active ? onScroll : undefined, away: active && away, follow }
}
