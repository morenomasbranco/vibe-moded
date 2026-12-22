/**
 * Added: the voice of a chronicle: one thread of imagery per match, drawn from its seed, that shows
 * in the opening, at half-time, in the last lines and once or twice after a goal. Never about what
 * would be a fact: no weather, no noise from the stands.
 *
 * In `goal`, {?leads} is for a team in front, {?wide} for one two ahead or more.
 */
export interface Voice {
	name: string
	opening: string[]
	goal: string[]
	half: string[]
	win: string[]
	draw: string[]
	nil: string[]
}

export const VOICES: Voice[] = [
	{
		name: 'teatro',
		opening: [
			'Subiu o pano, e nenhuma das companhias sabia o fim da peça.',
			'O palco estava montado; faltava saber quem ficava com o papel principal.',
			'Primeiro ato, cena um: zero a zero.',
		],
		goal: [
			'{!wide}O enredo ganhava outra intriga.',
			'{?leads}{o T} [ficava|ficavam] com o papel principal.',
			'{!wide}Mudava o cenário, e {o R} [R tinha|tinham] de rever as falas.',
		],
		half: ['Caía o pano sobre o primeiro ato, com o desfecho guardado para o segundo.', 'A peça ia a meio, e o melhor papel ainda estava por atribuir.'],
		win: ['Caiu o pano, e a última vénia foi {do T}.', 'No fim da peça, o papel principal coube {ao T}.'],
		draw: ['Caiu o pano sem que ninguém ficasse com o papel principal.', 'Fim da peça, com a vénia dividida pelas duas companhias.'],
		nil: ['Caiu o pano sobre uma peça a que só faltou o golo.', 'Foi uma peça sem clímax: cai o pano, fica o nulo.'],
	},
	{
		name: 'mar',
		opening: [
			'Dois barcos a sair do cais, e a maré ainda sem dono.',
			'Levantou-se âncora sem saber para que lado ia correr a maré.',
			'Mar aberto pela frente e duas tripulações com pressa de chegar.',
		],
		goal: ['{?leads}A maré corria a favor {do T}.', '{?wide}O barco {do R} metia água.', '{!wide}O vento soprava agora para o lado {do T}.'],
		half: ['O intervalo serviu de porto de abrigo, com a viagem ainda a meio.', 'Ao descanso, lançou-se âncora para rever a rota.'],
		win: ['{o T} [chegou|chegaram] a bom porto.', 'Feitas as contas à maré, [foi|foram] {o T} a trazer o peixe para terra.'],
		draw: ['Os dois barcos chegaram ao cais ao mesmo tempo.', 'Nem maré cheia nem maré vazia: ficou tudo a meia água.'],
		nil: ['Muito mar, e nenhum peixe na rede.', 'As redes voltaram a terra como tinham partido: vazias.'],
	},
	{
		name: 'música',
		opening: [
			'Afinados os instrumentos, faltava ver quem marcava o compasso.',
			'Soaram os primeiros acordes, com a melodia ainda por descobrir.',
			'A batuta estava à espera de quem a agarrasse.',
		],
		goal: ['{?leads}Quem dava o tom [era|eram] {o T}.', '{!wide}A música passava a ser outra.', '{?wide}{o R} [R andava|andavam] fora de tom.'],
		half: ['Pausa na partitura, com metade do concerto por tocar.', 'O intervalo chegou como uma pausa entre andamentos.'],
		win: ['No acorde final, a melodia era {do T}.', 'No fim, [foi|foram] {o T} a dar música.'],
		draw: ['Acabou em dueto, sem solista.', 'As duas equipas terminaram na mesma nota.'],
		nil: ['Muito ensaio, nenhum refrão.', 'A orquestra tocou, mas o refrão ficou por ouvir.'],
	},
	{
		name: 'xadrez',
		opening: [
			'Peças no tabuleiro e a primeira jogada por fazer.',
			'Neste xadrez com onze peças de cada lado, ninguém queria ser o primeiro a perder uma.',
			'No tabuleiro verde, os dois reis bem guardados.',
		],
		goal: ['{?leads}{o T} [dava|davam] xeque.', 'A jogada seguinte cabia {ao R}.', '{?wide}O rei {do R} ficava sem casas para onde fugir.'],
		half: ['Ao intervalo, houve tempo para estudar o tabuleiro.', 'O relógio de xadrez parou, com muitas jogadas ainda por fazer.'],
		win: ['Xeque-mate {do T}.', 'No tabuleiro, o rei que ficou de pé foi o {do T}.'],
		draw: ['No tabuleiro, nenhum dos reis tombou.', 'Aperto de mão sobre o tabuleiro, e partida empatada.'],
		nil: ['Muita estratégia, nenhum xeque.', 'Os dois reis acabaram onde tinham começado.'],
	},
	{
		name: 'cozinha',
		opening: [
			'Ingredientes na bancada, lume aceso e receita por inventar.',
			'O forno estava ligado; faltava saber o que ia sair dali.',
			'Mesa posta para dois, com o prato principal ainda em segredo.',
		],
		goal: ['{!wide}O jogo levantava fervura.', '{o T} [punha|punham] sal na partida.', '{?wide}O caldo entornava-se para {o R}.'],
		half: ['O jogo ficou a marinar durante o intervalo.', 'Ao descanso, baixou-se o lume para provar o tempero.'],
		win: ['{o T} [levou|levaram] a receita até ao fim.', 'À sobremesa, a melhor fatia foi para {o T}.'],
		draw: ['No fim, cada equipa ficou com metade do bolo.', 'À hora da conta, dividiu-se ao meio.'],
		nil: ['Muito tempo ao lume, e o prato saiu sem sal.', 'Faltou o ingrediente principal: o golo.'],
	},
	{
		name: 'estrada',
		opening: [
			'Motores ligados e noventa minutos de estrada pela frente.',
			'Partida dada, sem se saber quem ia ao volante.',
			'A estrada era longa, e o mapa não trazia atalhos.',
		],
		goal: ['{?leads}Ao volante [ia|iam] agora {o T}.', 'Curva apertada para {o R}.', '{?wide}{o R} [R via|viam] a estrada ganhar inclinação.'],
		half: ['Paragem na estação de serviço, com metade da viagem por fazer.', 'Meio caminho andado, e a outra metade por andar.'],
		win: ['{o T} [chegou|chegaram] primeiro ao destino.', 'Viagem cumprida, com {o T} a cortar a meta na frente.'],
		draw: ['As duas equipas cortaram a meta lado a lado.', 'No fim da viagem, ninguém chegou primeiro.'],
		nil: ['Muitos quilómetros e nenhum destino.', 'Andou-se muito para ficar no mesmo sítio.'],
	},
	{
		name: 'cinema',
		opening: ['Luzes, câmara, bola.', 'Primeira cena, com o argumento ainda em branco.', 'O filme começou sem que ninguém soubesse como acabava.'],
		goal: ['{!wide}O argumento dava uma volta.', '{?leads}O protagonista passava a ser {o Tn}.', 'Cena para rever em câmara lenta.'],
		half: ['Intervalo no filme, com o final ainda por rodar.', 'Ficava metade do filme por ver.'],
		win: ['Créditos finais, com {o T} em cabeça de cartaz.', 'O final feliz foi para um lado só: o {do T}.'],
		draw: ['Final em aberto, daqueles que dividem a crítica.', 'O filme acabou sem herói, e os créditos foram repartidos.'],
		nil: ['Ficou por filmar a cena por que todos esperavam: o golo.', 'Filme sem efeitos especiais, e sem golos também.'],
	},
	{
		name: 'livro',
		opening: [
			'Página em branco, e duas equipas com vontade de a escrever.',
			'Primeira linha do primeiro capítulo: zero a zero.',
			'A história ainda não tinha dono.',
		],
		goal: ['Virava-se mais uma página.', '{?leads}Quem segurava a caneta [era|eram] {o T}.', '{!wide}O capítulo ganhava outro rumo.'],
		half: ['Ficava meia história por escrever.', 'Fechou-se o capítulo, com o livro ainda a meio.'],
		win: ['O ponto final foi escrito com a letra {do T}.', 'Fechou-se o livro, e a última linha era {do T}.'],
		draw: ['A história acabou em reticências.', 'Livro fechado, com dois autores e nenhum vencedor.'],
		nil: ['A página ficou em branco.', 'Um livro com muitas linhas e nenhum enredo: faltou o golo.'],
	},
	{
		name: 'costura',
		opening: [
			'Linha, agulha e noventa minutos para coser um resultado.',
			'Tiradas as medidas, faltava cortar o tecido.',
			'O tecido era o mesmo para os dois; faltava ver quem tinha melhor tesoura.',
		],
		goal: ['{!wide}Cabia {ao R} ir buscar a linha e remendar.', '{?leads}O fato assentava bem {ao T}.', '{?wide}A costura {do R} rebentava pelas pontas.'],
		half: ['O intervalo era boa altura para remendos.', 'Meio fato cosido, com a bainha por fazer.'],
		win: ['O fato ficou à medida {do T}.', '{o T} [coseu|coseram] a vitória, ponto por ponto.'],
		draw: ['O fato acabou dividido ao meio, com uma manga para cada lado.', 'Cortou-se o tecido em partes iguais.'],
		nil: ['Muita linha gasta, e o golo por coser.', 'Tecido havia; faltou quem lhe desse o ponto.'],
	},
	{
		name: 'cartas',
		opening: [
			'Cartas dadas, e ninguém disposto a mostrar o jogo.',
			'Baralhadas as cartas, faltava saber quem tinha os trunfos.',
			'Na mesa verde, as duas equipas estudavam a primeira jogada.',
		],
		goal: ['{o T} [punha|punham] um trunfo na mesa.', 'A vaza foi para {o T}.', '{!wide}{o R} [R tinha|tinham] agora de ir a jogo.'],
		half: ['Ao intervalo, baralhou-se para voltar a dar.', 'Ficavam muitas cartas por jogar.'],
		win: ['Contadas as vazas, [ganhou|ganharam] {o T}.', 'O último trunfo estava na mão {do T}.'],
		draw: ['Contadas as vazas, ninguém ganhou a mão.', 'As cartas ficaram repartidas, e a desforra por marcar.'],
		nil: ['Muito baralhar, e o ás ficou por sair.', 'Ninguém chegou a mostrar os trunfos.'],
	},
	{
		name: 'escola',
		opening: [
			'Lição número um: todos os jogos começam empatados.',
			'Soou a campainha, com a matéria toda por dar.',
			'Quadro limpo, giz na mão e a prova por fazer.',
		],
		goal: [
			'{o T} [fazia|faziam] os trabalhos de casa.',
			'{?wide}{o R} [R precisava|precisavam] de explicações.',
			'Mais uma conta para {o R} [R resolver|resolverem].',
		],
		half: ['Recreio, com metade da matéria por dar.', 'Tocou para o intervalo, e a prova ia a meio.'],
		win: ['Prova entregue, e a melhor nota foi para {o T}.', '{o T} [passou|passaram] no exame.'],
		draw: ['Na pauta final, a mesma nota para os dois lados.', 'Prova entregue, e a mesma nota para ambos.'],
		nil: ['No quadro, só ficou escrito o zero.', 'Muitas contas feitas, e todas a dar zero.'],
	},
	{
		name: 'relógio',
		opening: [
			'O ponteiro começou a andar, e ninguém queria ficar para trás.',
			'Noventa minutos no relógio, todos por gastar.',
			'O tempo começou a contar igual para as duas equipas.',
		],
		goal: [
			'{?leads}O relógio passava a jogar do lado {do T}.',
			'{!wide}Os minutos ganhavam outro peso.',
			'{?wide}Para {o R}, cada minuto parecia ter mais de sessenta segundos.',
			'{?leads}Para {o R}, o tempo começava a correr mais depressa.',
		],
		half: ['O relógio parou a meio, com outra volta por dar.', 'Metade do tempo gasto, metade por gastar.'],
		win: ['Quando o relógio parou, a hora era {do T}.', '{o T} [acertou|acertaram] o relógio pela vitória.'],
		draw: ['O relógio parou com os dois ponteiros sobrepostos.', 'O tempo acabou antes de haver vencedor.'],
		nil: ['O relógio deu a volta completa, e o marcador nem um passo.', 'Noventa minutos gastos, e troco nenhum.'],
	},
]
