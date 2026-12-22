/**
 * How a team is written down in the data files beside this one. Lists are separated by commas.
 *
 * - `written`: other ways to write its name. Used to find the team and, spoken, to hear it. One with
 *   `~` in front only finds it: "vitória" is Vitória SC in a form, and an ordinary word in a sentence.
 * - `aloud`: what a commentator (or the speech engine) may also call it. `o+nacional` stands for "o
 *   nacional", "do nacional", "ao nacional"…, for names that are ordinary words without the article;
 *   a leading `!` says the bare name is one of those, and must not be listened for.
 * - `os`, `as`: plural names for prose. One with `*` is shared by several teams ("minhotos*"), so it
 *   names nobody by itself in a match between two of them.
 */
export type TeamRow = [
	name: string,
	article: 'o' | 'a' | 'os' | 'as' | '',
	written?: string,
	aloud?: string,
	os?: string,
	as?: string,
	stadium?: string,
	city?: string,
]

export interface TeamGroup {
	/** What all of them can be called when the other team comes from elsewhere: "espanhóis". */
	people?: string
	/** National teams. */
	country?: boolean
	rows: TeamRow[]
}
