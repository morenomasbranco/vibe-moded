/**
 * Added: the text of a PDF with its places on the paper. pdf.js is loaded only when a sheet is given
 * to be read, and works in this window: a sheet is a page or two, and a worker of its own would have
 * to be let through on every system.
 */
import type { SheetPage } from './layout'

/** More than any match sheet has; a whole press kit has its line-ups early. */
const MAX_PAGES = 12

export type PdfFailure = 'password' | 'unreadable' | 'picture'

export class PdfError extends Error {
	constructor(readonly reason: PdfFailure) {
		super(`the PDF could not be read: ${reason}`)
	}
}

async function loadPdfjs() {
	const [pdfjs, worker] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.min.mjs'), import('pdfjs-dist/legacy/build/pdf.worker.min.mjs')])
	;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker
	return pdfjs
}

export async function readPdf(bytes: Uint8Array): Promise<SheetPage[]> {
	const pdfjs = await loadPdfjs()
	const loading = pdfjs.getDocument({ data: bytes, verbosity: 0, disableFontFace: true, useSystemFonts: false })
	try {
		const document = await loading.promise
		const pages: SheetPage[] = []
		for (let number = 1; number <= Math.min(document.numPages, MAX_PAGES); number += 1) {
			const page = await document.getPage(number)
			const view = page.getViewport({ scale: 1 })
			const { items } = await page.getTextContent()
			const pieces = items.flatMap((item) => {
				if (!('str' in item) || !item.str.trim()) return []
				const [a, b, c, d, x, y] = pdfjs.Util.transform(view.transform, item.transform) as number[]
				// Written up the side of the paper: a watermark or a code.
				if (Math.abs(b) > Math.abs(a)) return []
				return [{ text: item.str, x, y, width: item.width, size: Math.hypot(c, d) }]
			})
			pages.push({ width: view.width, height: view.height, pieces })
		}
		// Scanned, or a photograph: there is nothing to read but the picture.
		if (pages.reduce((sum, { pieces }) => sum + pieces.length, 0) < 10) throw new PdfError('picture')
		return pages
	} catch (error) {
		if (error instanceof PdfError) throw error
		throw new PdfError((error as { name?: string }).name === 'PasswordException' ? 'password' : 'unreadable')
	} finally {
		void loading.destroy()
	}
}
