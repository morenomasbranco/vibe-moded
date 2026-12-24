import { describe, expect, it } from 'vitest'
import { PdfError, readPdf } from './pdf'

/** The smallest PDF there is, with these lines on its page. */
function pdfOf(lines: string[]) {
	const content = `BT /F1 12 Tf 14 TL 72 700 Td ${lines.map((line) => `(${line}) Tj T*`).join(' ')} ET`
	const objects = [
		'<< /Type /Catalog /Pages 2 0 R >>',
		'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
		'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
		`<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
	]
	let file = '%PDF-1.4\n'
	const offsets = objects.map((object, index) => {
		const at = file.length
		file += `${index + 1} 0 obj\n${object}\nendobj\n`
		return at
	})
	const xref = file.length
	file += `xref\n0 6\n0000000000 65535 f \n${offsets.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}`
	return new TextEncoder().encode(`${file}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
}

const reasonOf = (bytes: Uint8Array) =>
	readPdf(bytes).then(
		() => null,
		(error: unknown) => (error instanceof PdfError ? error.reason : error),
	)

describe('the text of a PDF', () => {
	it('comes with its place, from the top of the page', async () => {
		const [page] = await readPdf(pdfOf(Array.from({ length: 12 }, (_, index) => `Linha ${index + 1}`)))
		expect(page).toMatchObject({ width: 595, height: 842 })
		expect(page.pieces).toHaveLength(12)
		expect(page.pieces[0]).toMatchObject({ text: 'Linha 1', x: 72, y: 142, size: 12 })
		expect(page.pieces[1].y).toBe(156)
	})

	it('comes the same where a stream cannot be gone through with for await, as in the web view of macOS 15', async () => {
		const stream = ReadableStream.prototype
		const own = [Symbol.asyncIterator, 'values'].map((key) => [key, Object.getOwnPropertyDescriptor(stream, key)!] as const)
		own.forEach(([key]) => Reflect.deleteProperty(stream, key))
		try {
			expect(Symbol.asyncIterator in stream).toBe(false)
			const [page] = await readPdf(pdfOf(Array.from({ length: 12 }, (_, index) => `Linha ${index + 1}`)))
			expect(page.pieces).toHaveLength(12)
		} finally {
			own.forEach(([key, descriptor]) => Object.defineProperty(stream, key, descriptor))
		}
	})

	it('says when there is only a picture, or no PDF at all', async () => {
		expect(await reasonOf(pdfOf(['1']))).toBe('picture')
		expect(await reasonOf(new TextEncoder().encode('this is not a PDF'))).toBe('unreadable')
	})
})
