import { heard, setupOf } from './narration'
/** Added: radio style. No squads for the visitors, a recap at the break, and goals from other grounds. */
export const radio = {
	setup: setupOf(
		'Vitória SC',
		'Bruno Varela, Miguel Maga, Borevković, Filipe Relvas, João Mendes, Tiago Silva, Händel, Nuno Santos, Nélson Oliveira, Kaio César, Gustavo Silva',
		'Famalicão',
		'',
		{ stadium: 'Estádio D. Afonso Henriques' },
	),
	lines: heard(`
[0:02] Boa noite, bem-vindos ao Dom Afonso Henriques, noite fria em Guimarães para o Vitória, Famalicão.
[0:40] Apita o árbitro Fábio Veríssimo, está em andamento a partida!
[2:15] Primeiro remate do jogo é de Gustavo Sá, muito por cima da baliza de Bruno Varela.
[6:30] O Vitória não ganha em casa há três jogos, precisa de golos como de pão para a boca.
[9:10] Ai, ai, ai, Nélson Oliveira na cara do guarda-redes, permite a defesa de Carevic! Que perdida!
[12:00] Golo na Luz! O Benfica já ganha ao Arouca, um zero, marcou Pavlidis.
[15:45] Falta dura de Mathias De Amorim, e vai ver o amarelo.
[19:20] Contra-ataque do Famalicão, Sorriso pela esquerda, vai para cima de Maga, cruza, Aranda! Gooooolo! Gooooolo do Famalicão! Óscar Aranda!
[19:45] Cruzamento de Sorriso e Aranda, à boca da baliza, só teve de encostar.
[20:10] Zero um, ganha o Famalicão em Guimarães.
[24:30] Pede-se penálti no estádio, o árbitro manda seguir.
[24:50] Está o VAR a analisar esse lance na área do Famalicão.
[26:10] Não há penálti, segue o jogo.
[33:00] Meia hora de jogo cumprida, e o Vitória ainda à procura do golo do empate.
[38:20] João Mendes caído no relvado, entra a equipa médica do Vitória.
[41:00] Que bola de Tiago Silva ao poste! Que azar tem o Vitória!
[45:05] Vamos ter mais dois minutos.
[47:10] E apita para o intervalo Fábio Veríssimo. Golo de Aranda aos dezanove minutos, a dar vantagem ao Famalicão ao intervalo.
[49:00] Vamos recordar o golo da primeira parte: cruzamento de Sorriso, Aranda encosta para o um zero.
[52:00] Golo do Porto no Dragão, marca Samu, dois a zero ao Estoril.
[62:30] Recomeça o encontro em Guimarães, sai o Vitória com a bola.
[62:50] Uma alteração no Vitória, entrou Telmo Arcanjo para o lugar de Kaio César.
[70:00] Remate de Händel de fora da área, defende Carevic para canto.
[70:30] Canto para o Vitória, bate Tiago Silva, cabeça de Borevković, está lá dentro! É golo! É golo do Vitória! Borevković!
[71:00] Está feito o empate, um a um no Dom Afonso Henriques.
[78:00] Vinte e um mil trezentos e quarenta espetadores esta noite no estádio.
[84:00] Golo anulado ao Famalicão! Estava em fora de jogo Sorriso.
[91:15] Penálti! Penálti para o Vitória! Mão de Justin de Haas dentro da área!
[92:40] Nélson Oliveira contra Carevic... partiu... Atirou para as nuvens! Falha o penálti Nélson Oliveira!
[107:00] Cinco minutos de tempo extra.
[110:30] Cartão vermelho direto para Mathias De Amorim, entrada violentíssima sobre Tiago Silva.
[112:40] Acabou! Um a um em Guimarães, Vitória e Famalicão dividem os pontos.
[113:30] Recordamos, golos de Aranda e de Borevković.
`),
}
