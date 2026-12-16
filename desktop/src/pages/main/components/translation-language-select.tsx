import { useState } from 'react'
import { m } from '~/paraglide/messages.js'
import { Input } from '~/components/ui/input'
import { NativeSelect } from '~/components/ui/native-select'
import { cn } from '~/lib/style'
import { TRANSLATION_LANGUAGES, languageLabel } from '~/lib/translation'

const OTHER = '__other__'

/** The target language: one of the common ones, or any other typed by name. */
export function TranslationLanguageSelect({ value, onChange, className }: { value: string; onChange: (value: string) => void; className?: string }) {
	const known = TRANSLATION_LANGUAGES.includes(value)
	const [typing, setTyping] = useState(!known)
	const options = [...TRANSLATION_LANGUAGES].sort((a, b) => languageLabel(a).localeCompare(languageLabel(b)))

	return (
		<div className={cn('space-y-2', className)}>
			<NativeSelect
				className="h-9 rounded-lg text-sm"
				value={typing ? OTHER : value}
				onChange={(event) => {
					if (event.target.value === OTHER) {
						setTyping(true)
						return
					}
					setTyping(false)
					onChange(event.target.value)
				}}>
				{options.map((code) => (
					<option key={code} value={code}>
						{languageLabel(code)}
					</option>
				))}
				<option value={OTHER}>{m.translationOtherLanguage()}</option>
			</NativeSelect>
			{typing && (
				<Input
					className="h-9 rounded-lg"
					placeholder={m.translationOtherLanguagePlaceholder()}
					defaultValue={known ? '' : value}
					onChange={(event) => {
						const typed = event.target.value.trim()
						if (typed) onChange(typed)
					}}
				/>
			)}
		</div>
	)
}
