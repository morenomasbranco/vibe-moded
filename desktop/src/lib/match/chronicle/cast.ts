/** Added: what is known about the match before it starts, ready for sentences: teams, ground, competition. */
import { feminineNickname, isWomensTeam, plainName, teamProfile } from '../teams'
import type { MatchSetup, Side, TeamProfile } from '../types'
import { competitionOf, placeOf } from './place'
import type { Values } from './template'
import type { TeamNames } from './writer'

export interface Cast {
	teams: Record<Side, TeamNames>
	women: boolean
	/** {estadio}, {curto}, {jogo}, {jogoda}, {final}, {dafinal}, {casa}, {liga}, {arbitro}. */
	values: Values
	/** "Águia", for the title. */
	animals: Record<Side, string | null>
}

const ANIMALS: Record<string, string> = {
	Benfica: 'Águia',
	Sporting: 'Leão',
	'FC Porto': 'Dragão',
	Boavista: 'Pantera',
	'Gil Vicente': 'Galo',
	Estoril: 'Canarinho',
	'Casa Pia': 'Ganso',
	'Paços de Ferreira': 'Castor',
}

function namesOf(side: Side, profile: TeamProfile, women: boolean, neutral: boolean): TeamNames {
	const nicknames = [
		...profile.nicknames.map((text) => ({ text, article: 'os' as const, nickname: true })),
		...profile.feminineNicknames.map((text) => ({ text, article: 'as' as const, nickname: true })),
	]
	// Nobody is at home in a final.
	const generic = neutral ? [] : side === 'home' ? ['anfitriões', 'visitados'] : ['visitantes', 'forasteiros']
	const anybody: TeamNames['generic'] = []
	for (const text of generic) {
		const feminine = text === 'anfitriões' ? 'anfitriãs' : text === 'visitantes' ? text : feminineNickname(text)
		anybody.push(women ? { text: feminine ?? text, article: 'as', nickname: true } : { text, article: 'os', nickname: true })
	}
	const name = profile.name
		? { text: profile.name, article: profile.article, nickname: false }
		: { text: side === 'home' ? 'equipa da casa' : 'equipa visitante', article: 'a' as const, nickname: false }
	return { name, nicknames, generic: anybody }
}

/** "minhotos" names nobody in a Braga–Vitória, nor "leões" next to "leões de Faro". */
function tellApart(teams: Record<Side, TeamNames>) {
	const first = (text: string) => plainName(text).split(' ')[0]
	const clash = (a: TeamNames, b: TeamNames) => {
		const theirs = [b.name, ...b.nicknames]
		return a.nicknames.filter(({ text }) => {
			if (plainName(b.name.text).split(' ').includes(first(text))) return false
			const same = theirs.find((ref) => first(ref.text) === first(text))
			return !same || plainName(same.text).length > plainName(text).length
		})
	}
	const [home, away] = [clash(teams.home, teams.away), clash(teams.away, teams.home)]
	return { home: { ...teams.home, nicknames: home }, away: { ...teams.away, nicknames: away } }
}

export function castOf(setup: MatchSetup): Cast {
	const profiles = { home: teamProfile(setup.home.name), away: teamProfile(setup.away.name) }
	const women = isWomensTeam(setup.home.name) || isWomensTeam(setup.away.name)
	const competition = competitionOf(setup.competition)
	const neutral = competition?.neutral ?? false
	const { home } = profiles
	// A club that plays at home plays on its ground, unless the user says otherwise.
	const stadium = setup.stadium.trim() || (home.known && !home.country && !neutral ? home.stadium : null)
	const place = stadium ? placeOf(stadium) : null
	const league =
		/\bliga\b|campeonato|premier|bundesliga|serie a|ligue/u.test(plainName(setup.competition)) &&
		!/campeoes|europa|conferencia|conference|taca|nacoes/u.test(plainName(setup.competition))
	const teams = tellApart({ home: namesOf('home', profiles.home, women, neutral), away: namesOf('away', profiles.away, women, neutral) })
	// Not "no Estádio do Marítimo, com o Marítimo na frente", nor a name longer than the headline.
	const own = plainName(teams.home.name.text)
	const curto = place && place.short.length <= 26 && !(own && plainName(place.short).includes(own)) ? place.short : null
	return {
		teams,
		women,
		values: {
			estadio: place?.where,
			curto,
			jogo: competition?.at,
			jogoda: competition?.of,
			final: competition?.final,
			dafinal: competition?.final && `d${competition.final}`,
			casa: neutral ? null : 'sim',
			liga: league ? 'sim' : null,
			women: women ? 'sim' : null,
			arbitro: refereeName(setup.officials?.referee),
			nomeH: headlineName(teams.home),
			nomeA: headlineName(teams.away),
		},
		animals: { home: ANIMALS[profiles.home.name] ?? null, away: ANIMALS[profiles.away.name] ?? null },
	}
}

/** "João Pedro da Silva Pinheiro" is João Pinheiro to everybody. */
function refereeName(name = '') {
	const words = name.trim().split(/\s+/).filter(Boolean)
	return words.length > 3 ? `${words[0]} ${words[words.length - 1]}` : words.join(' ') || null
}

export const headlineName = ({ name }: TeamNames) => name.text.replace(/^equipa/u, 'Equipa')
