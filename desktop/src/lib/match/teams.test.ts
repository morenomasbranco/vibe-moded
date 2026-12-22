import { describe, expect, it } from 'vitest'
import { feminineNickname, isWomensTeam, spokenNames, teamProfile } from './teams'
import { EUROPE } from './teams/europe'
import { PORTUGAL } from './teams/portugal'
import { COUNTRIES, WORLD_CLUBS } from './teams/world'

const ROWS = [PORTUGAL, COUNTRIES, ...EUROPE, ...WORLD_CLUBS].flatMap((group) => group.rows)

describe('teamProfile', () => {
	it('finds a team however it is written', () => {
		for (const [typed, name] of [
			['SL Benfica', 'Benfica'],
			['benfica', 'Benfica'],
			['S.L. Benfica', 'Benfica'],
			['Sporting CP', 'Sporting'],
			['SPORTING CLUBE DE PORTUGAL', 'Sporting'],
			['F.C. Porto', 'FC Porto'],
			['Porto', 'FC Porto'],
			['Sp. Braga', 'SC Braga'],
			['V. Guimarães', 'Vitória SC'],
			['Vitória SC', 'Vitória SC'],
			['Vitória', 'Vitória SC'],
			['V. Setúbal', 'Vitória de Setúbal'],
			['Estrela Amadora', 'Estrela da Amadora'],
			['Nacional da Madeira', 'Nacional'],
			['CS Marítimo', 'Marítimo'],
			['Paços Ferreira', 'Paços de Ferreira'],
			['PSG', 'PSG'],
			['Paris Saint-Germain', 'PSG'],
			['Man City', 'Manchester City'],
			['Inter de Milão', 'Inter'],
			['Bayern München', 'Bayern Munique'],
			['Atlético Madrid', 'Atlético de Madrid'],
			['Bodo/Glimt', 'Bodø/Glimt'],
			['Holanda', 'Países Baixos'],
			['EUA', 'Estados Unidos'],
		]) {
			expect(teamProfile(typed).name, typed).toBe(name)
		}
	})

	it('knows the article', () => {
		expect(teamProfile('Académica').article).toBe('a')
		expect(teamProfile('Juventus').article).toBe('a')
		expect(teamProfile('Portugal').article).toBe('')
		expect(teamProfile('Estados Unidos').article).toBe('os')
	})

	it('keeps an unknown team as typed', () => {
		expect(teamProfile('  Águias  do Moradal ')).toMatchObject({ name: 'Águias do Moradal', article: 'o', nicknames: [], stadium: null, known: false })
		expect(teamProfile('')).toMatchObject({ name: '', known: false, spoken: [] })
	})

	it('falls back to the club for reserves, youth and women', () => {
		expect(teamProfile('FC Porto B')).toMatchObject({ name: 'FC Porto B', article: 'o', stadium: null, known: true })
		expect(teamProfile('SL Benfica B').spoken).toContain('aguias')
		expect(teamProfile('Portugal Sub-21').name).toBe('Portugal sub-21')
		const women = teamProfile('Sporting Feminino')
		expect(women).toMatchObject({ name: 'Sporting', nicknames: [] })
		expect(women.feminineNicknames).toContain('leoas')
		expect(teamProfile('Portugal (F)').feminineNicknames).toContain('portuguesas')
		expect(isWomensTeam('Benfica Feminino')).toBe(true)
		expect(isWomensTeam('Benfica')).toBe(false)
	})

	it('listens for what a commentator says, never for an ordinary word', () => {
		expect(teamProfile('Benfica').spoken).toEqual(expect.arrayContaining(['benfica', 'aguias', 'encarnados']))
		expect(teamProfile('Vitória SC').spoken).toEqual(expect.arrayContaining(['do vitoria', 'vimaranenses']))
		expect(teamProfile('Vitória SC').spoken).not.toContain('vitoria')
		expect(teamProfile('Nacional').spoken).not.toContain('nacional')
		expect(teamProfile('SC Braga').spoken).not.toContain('minhotos')
	})

	it('hears the names of a region only when they tell the teams apart', () => {
		expect(spokenNames('Benfica', 'SC Braga').away).toContain('minhotos')
		expect(spokenNames('Vitória SC', 'SC Braga').away).not.toContain('minhotos')
		expect(spokenNames('Sporting', 'Real Madrid').away).toContain('espanhois')
	})

	it('has clean data', () => {
		for (const row of ROWS) {
			const profile = teamProfile(row[0])
			expect(profile.name, row[0]).toBe(row[0])
			for (const spoken of profile.spoken) expect(spoken, row[0]).toMatch(/^[a-z0-9 ]{2,}$/)
			for (const nickname of [...profile.nicknames, ...profile.feminineNicknames]) expect(nickname, row[0]).toMatch(/^[\p{L}\d' .-]+$/u)
		}
	})

	it('puts nicknames in the feminine', () => {
		expect(feminineNickname('encarnados')).toBe('encarnadas')
		expect(feminineNickname('leões')).toBe('leoas')
		expect(feminineNickname('minhotos')).toBe('minhotas')
		expect(feminineNickname('sportinguistas')).toBe('sportinguistas')
		expect(feminineNickname('alemães')).toBe('alemãs')
		expect(feminineNickname('ingleses')).toBe('inglesas')
		expect(feminineNickname('verdes e brancos')).toBeNull()
		expect(feminineNickname('dragões')).toBeNull()
	})
})
