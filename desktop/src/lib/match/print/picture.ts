/** Added: the text in a picture, read on this computer by the app (`src-tauri/src/ocr`). */
import { invoke } from '@tauri-apps/api/core'

/** One way of reading a line: the text, and how sure each letter is, up to 100. */
export interface Reading {
	text: string
	sure: number[]
}

/** A line of text where it stands in the picture, in pixels. */
export interface TextLine {
	x: number
	y: number
	width: number
	height: number
	/** The same line read more than once: where they differ, one of them is wrong. */
	readings: Reading[]
}

/** The lines of a picture from top to bottom. Throws when it is not one that can be opened. */
export const readPicture = (bytes: Uint8Array) => invoke<TextLine[]>('read_picture', bytes)

/** The same for the picture that was copied; null when what was copied is something else. */
export const readCopiedPicture = () => invoke<TextLine[] | null>('read_copied_picture')
