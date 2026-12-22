/**
 * Added: titles and leads, for the state the match is in. The slots are explained in `template.ts`.
 * In a title a team goes without its article ({nomeT}: "Benfica na frente"), unless a preposition
 * asks for it. {curto} is "na Luz"; {animal} is the one on the shirt: "Águia", "Leão".
 */

export const TITLE_SCORELESS = [
	'Tudo em aberto‹ {curto}›',
	'À procura do primeiro golo‹ {curto}›',
	'{nomeH} e {nomeA} medem forças‹ {curto}›',
	'Quem dá o primeiro passo‹ {curto}›?',
	'Falta o sal‹ {curto}›',
	'Marcador à espera de estreia‹ {curto}›',
	'Nem ata nem desata‹ {curto}›{?later}',
	'Golo precisa-se‹ {curto}›{?later}',
	'O nulo continua a resistir‹ {curto}›{?later}',
	'Balneário com o marcador a zeros{?interval}',
]

export const TITLE_LEADING = [
	'{nomeT} na frente‹ {curto}›',
	'Vantagem {do T} com a assinatura de {P}',
	'{P} desfaz o nulo‹ {curto}›{?first}',
	'{P} abre caminho {ao T}{?first}',
	'{nomeT} por cima‹ {curto}›',
	'{nomeT} com um pé à frente{?narrow}',
	'{P} põe {nomeT} a ganhar{?lastWasT}',
	'Vantagem magra {do T}‹ {curto}›{?narrow}',
	'{nomeT} [respira|respiram] com outra folga{?two}',
	'{nomeT} com o jogo na mão{?two}',
	'{nomeT} [embala|embalam]‹ {curto}›{?two}',
	'Vantagem de peso {do T}‹ {curto}›{?two}',
	'{nomeT} com uma mão na vitória{?two}',
	'{nomeT} em modo goleada{?wide}',
	'{nomeT} não [levanta|levantam] o pé{?wide}',
	'{nomeT} [dá|dão] a volta‹ {curto}›{?comeback}',
	'Cambalhota {do T}‹ {curto}›{?comeback}',
	'{P} em dose dupla{?brace}',
	'{P} marca por dois{?brace}',
	'{P} não se contenta com um{?brace}',
	'{P} com as contas em dia: três golos{?hatTrick}',
]

export const TITLE_LEVEL = [
	'Tudo igual‹ {curto}›',
	'Golo cá, golo lá‹ {curto}›',
	'{P} repõe a igualdade',
	'Balança ao meio‹ {curto}›',
	'Ninguém descola‹ {curto}›',
	'{nomeT} [iguala|igualam] a conta‹ {curto}›',
	'{P} responde {pelo T}',
	'Contas empatadas‹ {curto}›',
	'Volta tudo ao princípio‹ {curto}›',
	'{nomeT} não se [deixa|deixam] ficar',
	'{nomeH} e {nomeA} em pé de igualdade{!women}',
]

export const TITLE_WON = [
	'{nomeT} [leva|levam] a melhor‹ {curto}›',
	'Sorriso {do T}‹ {curto}›',
	'{nomeT} [faz|fazem] a festa‹ {curto}›',
	'{P} faz a diferença‹ {curto}›{?single}',
	'Um golo e chega{?single}',
	'Bastou {P}{?single}',
	'{P} e mais ninguém{?single}',
	'Um golo solitário de {P}{?single}',
	'{nomeT} pela margem mínima{?narrow}',
	'Vitória curta, sorriso comprido {do T}{?narrow}',
	'{nomeT} por uma unha negra‹ {curto}›{?narrow}',
	'Pouco, mas quanto baste {para o T}{?narrow}',
	'{nomeT} sem piedade {do R}{?wide}',
	'{nomeT} sem travões‹ {curto}›{?wide}',
	'Passeio {do T}‹ {curto}›{?wide}',
	'Goleada {do T}‹ {curto}›{?wide}',
	'Festival {do T}‹ {curto}›{?wide}',
	'{nomeT} de mão cheia‹ {curto}›{?five}',
	'{nomeT} [dá|dão] a volta ao texto{?comeback}',
	'Primeiro o susto, depois a vitória {do T}{?comeback}',
	'Reviravolta com final feliz {para o T}{?comeback}',
	'Quem ri por último ri melhor‹ {curto}›{?comeback}',
	'Do susto ao sorriso‹ {curto}›{?comeback}',
	'{P} resolve ao cair do pano{?late}',
	'{P} guarda o melhor para o fim{?late}',
	'{P} tem a última palavra‹ {curto}›{?late}',
	'Vitória {do T} tirada a ferros{?late}',
	'Mais vale tarde do que nunca‹ {curto}›{?late}',
	'Água mole em pedra dura{?late}',
	'{P} em dose dupla‹ {curto}›{?brace}',
	'{P} bisa e {nomeT} [sorri|sorriem]{?brace}',
	'{P} marca por dois{?brace}',
	'Bis de {P}, sorriso {do T}{?brace}',
	'{P} não se contenta com um{?brace}',
	'{P} leva a bola para casa{?hatTrick}',
	'Não há dois sem três para {P}{?hatTrick}',
	'Concerto a três tempos de {P}{?hatTrick}',
	'Três vezes {P}‹ {curto}›{?hatTrick}',
	'{nomeT} com dez, mas de pé{?ten}',
	'Casa arrumada‹ {curto}›{?homeWon}{?calm}',
	'Em casa mandam os da casa{?homeWon}{?calm}',
	'Visita sem cerimónia {do T}{?awayWon}{?calm}',
	'{nomeT} [traz|trazem] a vitória na bagagem{?awayWon}',
	'Golos para todos os gostos‹ {curto}›{?many}',
	'Fartura de golos‹ {curto}›{?many}',
	'Mira afinada {do T}{?efficient}',
	'Pouca parra, muita uva {para o T}{?efficient}',
	'{nomeT} [aproveita|aproveitam], {nomeR} [R lamenta|lamentam]{?efficient}',
	'{nomeT} [sobrevive|sobrevivem] à lotaria dos penáltis{?shootout}',
	'{nomeT} com nervos de aço na hora dos penáltis{?shootout}',
	'Nos penáltis, [sorri|sorriem] {o T}{?shootout}',
	'Onze metros de felicidade {para o T}{?shootout}',
	'{nomeT} não [treme|tremem] nos penáltis{?shootout}',
	'A sorte grande saiu {ao T} nos penáltis{?shootout}',
	'Final feliz a onze metros {para o T}{?shootout}',
]

export const TITLE_DREW = [
	'Ninguém quis ficar para trás‹ {curto}›',
	'Golos sim, vencedor não‹ {curto}›',
	'Contas repartidas‹ {curto}›',
	'Meio sorriso para cada lado‹ {curto}›',
	'Nem para um lado nem para o outro‹ {curto}›',
	'Balança ao meio‹ {curto}›',
	'Empate a {iguais} sem que ninguém se fique a rir',
	'{P} salva {nomeT} no fim{?late}',
	'{P} evita o pior {para o T}{?late}',
	'{nomeT} [deixa|deixam] fugir a vitória‹ {curto}›{?escaped}',
	'Um golo para cada lado, sorrisos para ninguém{?oneEach}',
	'Golo para ti, golo para mim‹ {curto}›{?oneEach}',
	'Um golo não chegou a ninguém{?oneEach}',
	'Golos para todos os gostos, vitória para ninguém{?many}',
	'Empate com sabor a pouco‹ {curto}›',
	'Dividir para ninguém reinar‹ {curto}›',
]

export const TITLE_NIL = [
	'O golo faltou à chamada‹ {curto}›',
	'Zero a zero e nada mais‹ {curto}›',
	'Nem ata nem desata‹ {curto}›',
	'Muita parra, pouca uva‹ {curto}›{?busy}',
	'Pólvora seca‹ {curto}›{?busy}',
	'Tanta tentativa, golo nenhum‹ {curto}›{?busy}',
	'Muito barulho, nenhum golo‹ {curto}›{?busy}',
	'O nulo foi quem mais resistiu‹ {curto}›',
	'Marcador de folga‹ {curto}›',
	'Balizas fechadas para obras‹ {curto}›',
]

/** By the animal on the shirt; the winner's, or the one in front. */
export const ANIMAL_TITLES: Record<string, { leading: string[]; won: string[] }> = {
	Águia: {
		leading: ['Águia levanta voo‹ {curto}›', 'Águia de asas abertas‹ {curto}›', '{P} dá asas à águia'],
		won: [
			'Águia voa‹ {curto}›',
			'Águia de garras afiadas‹ {curto}›',
			'Voo de cruzeiro da águia{?wide}',
			'Águia voa baixinho, mas chega{?narrow}',
			'{P} dá asas à águia',
		],
	},
	Leão: {
		leading: ['Leão mostra os dentes‹ {curto}›', 'Leão ruge primeiro‹ {curto}›{?first}', '{P} solta o leão'],
		won: [
			'Leão ruge‹ {curto}›',
			'Leão com fome de golos{?wide}',
			'Leão puxa das garras no fim{?late}',
			'Rugido curto, mas suficiente{?narrow}',
			'{P} solta o leão',
		],
	},
	Dragão: {
		leading: ['Dragão acende o fogo‹ {curto}›', 'Dragão aquece o jogo‹ {curto}›', '{P} acende o dragão'],
		won: [
			'Dragão deita fogo‹ {curto}›',
			'Dragão com fogo de sobra{?wide}',
			'Dragão guarda a chama para o fim{?late}',
			'Bastou uma labareda ao dragão{?single}',
			'{P} acende o dragão',
		],
	},
	Pantera: { leading: ['Pantera de garras de fora‹ {curto}›'], won: ['Pantera dá o salto‹ {curto}›', 'Pantera mostra as garras‹ {curto}›'] },
	Galo: { leading: ['Galo canta primeiro‹ {curto}›{?first}'], won: ['Galo canta de alto‹ {curto}›', 'Galo é dono da capoeira‹ {curto}›{?casa}'] },
	Canarinho: { leading: ['Canarinho começa a cantar‹ {curto}›'], won: ['Canarinho canta vitória‹ {curto}›'] },
	Ganso: { leading: ['Ganso levanta voo‹ {curto}›'], won: ['Ganso de pescoço erguido‹ {curto}›', 'Ganso levanta voo‹ {curto}›'] },
	Castor: { leading: ['Castor começa a obra‹ {curto}›'], won: ['Castor faz obra‹ {curto}›'] },
}

/** Before the match has anything to tell. */
export const LEAD_SCORELESS = [
	'{o H} e {o A} ainda procuram o primeiro golo‹ {estadio}›‹, {jogo}›.',
	'Sem golos, para já, entre {o H} e {o A}‹ {estadio}›.',
	'Zero a zero, por enquanto, no jogo entre {o H} e {o A}‹, {estadio}›.',
	'{?interval}Intervalo sem golos no jogo entre {o H} e {o A}‹, {estadio}›.',
]

/** {autores}: "com golos de Pote e Trincão". */
export const LEAD_LEADING = [
	'{o T} [está|estão] a vencer {o R} por {placar}‹ {estadio}›‹, {autores}›.',
	'{o T} [lidera|lideram] por {placar} frente {ao R}‹, {estadio}›‹, {autores}›.',
	'Vantagem {do T} sobre {o R}‹ {estadio}›: {placar}‹, {autores}›.',
	'{?interval}Ao intervalo, {o T} [vence|vencem] {o R} por {placar}‹ {estadio}›‹, {autores}›.',
]

export const LEAD_LEVEL = [
	'Há empate a {iguais} entre {o H} e {o A}‹, {estadio}›.‹ {marcaram}.›',
	'Igualdade a {iguais} no jogo entre {o H} e {o A}‹, {estadio}›.‹ {marcaram}.›',
	'{o H} e {o A} seguem empatados a {iguais}‹ {estadio}›.‹ {marcaram}.›{!bothFeminine}',
]

/** The final lead: the result, who made it and where. */
export const LEAD_WON = [
	'{o T} [venceu|venceram] {o R} por {placar}‹, {estadio}›‹, {jogo}›‹, {autores}›.',
	'{?Autores}{Autores}, {o T} [venceu|venceram] {o R} por {placar}‹, {estadio}›‹, {jogo}›.',
	'{?casa}{?homeWon}{o T} [recebeu|receberam] e [venceu|venceram] {o R} por {placar}‹, {estadio}›‹, {jogo}›‹, {autores}›.',
	'{?casa}{?awayWon}{o T} [foi|foram] a casa {do R} vencer por {placar}‹, {jogo}›‹, {autores}›.',
	'Vitória {do T} sobre {o R}, por {placar}‹, {estadio}›‹, {jogo}›‹, {autores}›.',
]
export const LEAD_WON_AFTER = [
	'{?comeback}{o T} [esteve|estiveram] a perder, mas [deu|deram] a volta.',
	'{?comeback}Houve reviravolta no marcador.',
	'{?late}O golo decisivo só apareceu perto do fim.',
	'{?late}A decisão ficou guardada para os últimos minutos.',
	'{?fewer}{o T} [acabou|acabaram] o jogo com {jogadores}.',
	'{?fewerR}{o R} [R acabou|acabaram] o jogo com {jogadoresR}.',
	'{?extra}Foi preciso prolongamento.',
]
export const LEAD_SHOOTOUT = [
	'{o T} [venceu|venceram] {o R} no desempate por grandes penalidades‹ ({penaltis})›‹, {estadio}›‹, {jogo}›, depois de um empate a {iguais}.{!nil}',
	'{?nil}{o T} [venceu|venceram] {o R} no desempate por grandes penalidades‹ ({penaltis})›‹, {estadio}›‹, {jogo}›, depois de um jogo sem golos.',
]
export const LEAD_DREW = [
	'{o H} e {o A} empataram a {iguais}‹, {estadio}›‹, {jogo}›.‹ {marcaram}.›',
	'Empate a {iguais} entre {o H} e {o A}‹, {estadio}›‹, {jogo}›.‹ {marcaram}.›',
]
export const LEAD_NIL = [
	'{o H} e {o A} empataram sem golos‹, {estadio}›‹, {jogo}›.',
	'Empate sem golos entre {o H} e {o A}‹, {estadio}›‹, {jogo}›.',
	'{o H} e {o A} não saíram do zero‹ {estadio}›‹, {jogo}›.',
]
