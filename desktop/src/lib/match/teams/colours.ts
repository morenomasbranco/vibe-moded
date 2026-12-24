/**
 * Added: the colours each team plays in, the main one first, for the charts. As with the rest of the
 * team data, only what is certain: a team that is not here gets a colour of its own from the pair
 * every chart falls back to. White, black and grey are one here, `plain`: white is no colour on paper.
 */
export type Colour = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'plain'

// prettier-ignore
export const COLOURS: [wears: string, teams: string][] = [
	// Clubs of Portugal
	['red plain', 'Benfica, SC Braga, Santa Clara, Leixões, Penafiel, Salgueiros, Olhanense, Oriental, AFS, Desportivo das Aves'],
	['green plain', 'Sporting, Rio Ave, Moreirense, Vitória de Setúbal, Sporting da Covilhã'],
	['blue plain', 'FC Porto, Famalicão, Feirense, Vizela, Belenenses, B SAD'],
	['plain', 'Vitória SC, Casa Pia, Nacional, Académico de Viseu, Académica, Farense, Portimonense, Boavista, Varzim'],
	['red blue', 'Gil Vicente'],
	['blue red', 'Chaves, Torreense'],
	['yellow blue', 'Estoril, Arouca, Atlético CP'],
	['yellow plain', 'Beira-Mar'],
	['yellow green', 'Tondela, Paços de Ferreira'],
	['green red', 'Marítimo'],
	['red green', 'Estrela da Amadora'],
	// Clubs of the rest of the world
	['red plain', 'Manchester United, Liverpool, Arsenal, Nottingham Forest, Brentford, Athletic Bilbau, Atlético de Madrid, Sevilha, Girona, Maiorca, Granada, Almería, Sporting de Gijón, Bayern Munique, Bayer Leverkusen, RB Leipzig, AC Milan, Roma, Ajax, PSV, Lille, Mónaco, Olympiacos, Estrela Vermelha, Flamengo, Internacional, River Plate, São Paulo'],
	['blue plain', 'Manchester City, Chelsea, Everton, Brighton, Real Sociedad, Celta de Vigo, Espanyol, Getafe, Alavés, Oviedo, Leganés, Málaga, Deportivo da Corunha, Saragoça, Inter, Nápoles, Lazio, Atalanta, Schalke 04, Hoffenheim, Marselha, Cruzeiro, Grémio, Al Hilal, Dínamo Kiev'],
	['plain', 'Real Madrid, Valência, Fulham, Tottenham, Newcastle, Juventus, Udinese, Borussia Mönchengladbach, Eintracht Frankfurt, Corinthians, Santos, Vasco da Gama, Atlético Mineiro, Botafogo, Besiktas'],
	['blue red', 'Barcelona, PSG, Crystal Palace, Lyon, Levante'],
	['red blue', 'Aston Villa, West Ham, Osasuna, Bolonha'],
	['green plain', 'Betis, Celtic, Werder Bremen, Wolfsburgo, Palmeiras, Racing Santander, Elche, Saint-Étienne, Panathinaikos, Ferencváros'],
	['yellow plain', 'Borussia Dortmund, Wolverhampton, AEK Atenas'],
	['yellow blue', 'Villarreal, Las Palmas, Cádiz, Fenerbahçe, Al Nassr'],
	['yellow red', 'Galatasaray'],
	['orange plain', 'Hull City'],
	['purple plain', 'Fiorentina, Valladolid, Toulouse, Anderlecht'],
	// National teams
	['red green', 'Portugal, Marrocos'],
	['red plain', 'Dinamarca, Suíça, Áustria, Polónia, Turquia, País de Gales, Albânia, Tunísia, Egito, Canadá, Coreia do Sul, Peru, Chile, Angola, Moçambique'],
	['red yellow', 'Espanha, Bélgica, Montenegro, Macedónia do Norte'],
	['red blue', 'Croácia, Sérvia, Noruega, Chéquia, Costa Rica'],
	['blue plain', 'França, Itália, Grécia, Finlândia, Islândia, Eslováquia, Uruguai, Argentina, Japão, Escócia, Israel, Cabo Verde'],
	['plain red', 'Inglaterra, Alemanha, Geórgia'],
	['yellow blue', 'Suécia, Ucrânia, Colômbia, Equador'],
	['yellow green', 'Brasil, África do Sul, Austrália'],
	['green plain', 'República da Irlanda, Irlanda do Norte, México, Nigéria, Senegal, Argélia, Arábia Saudita'],
	['orange blue', 'Países Baixos, Costa do Marfim'],
]
