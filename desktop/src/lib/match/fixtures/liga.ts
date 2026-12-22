/** Added: a league match with both squads known, as a radio commentary would be heard. */
import { type Commentary, heard, setupOf } from './narration'

const setup = setupOf(
	'Sporting CP',
	'Rui Silva, Iván Fresneda, Ousmane Diomande, Gonçalo Inácio, Maxi Araújo, Morten Hjulmand, Hidemasa Morita, Geny Catamo, Francisco Trincão, Pedro Gonçalves, Luis Suárez, João Simões, Geovany Quenda, Conrad Harder, Eduardo Quaresma, Matheus Reis, Alisson Santos, Daniel Bragança',
	'FC Porto',
	'Diogo Costa, Alberto Costa, Jan Bednarek, Jakub Kiwior, Francisco Moura, Alan Varela, Victor Froholdt, Gabri Veiga, Pepê, Samu Aghehowa, Borja Sainz, Rodrigo Mora, William Gomes, Deniz Gül, Pablo Rosario, Zaidu, Eustáquio, Cláudio Ramos',
	{ competition: 'Liga Portugal', stadium: 'Estádio José Alvalade' },
)

const text = `
[0:00] Boa noite a todos, sejam bem-vindos ao Estádio José Alvalade, jogo grande da jornada, Sporting e Futebol Clube do Porto.
[0:11] Na época passada, neste estádio, o Sporting venceu por 2-0, golos de Gyökeres e de Trincão, vamos ver como corre hoje.
[0:22] O árbitro da partida é Luís Godinho, no VAR está Tiago Martins.
[0:31] O Porto que vem de uma vitória por 4-0 na última jornada, com dois golos de Samu.
[0:44] As equipas já estão em campo, falta pouco para o apito inicial.
[1:30] E apita Luís Godinho, está em andamento o clássico, bola do Sporting.
[1:42] Sai a jogar o Sporting por Rui Silva, bola para Diomandé.
[2:20] Cumprimentos também para quem nos ouve lá fora, nas comunidades.
[3:05] Trincão pela direita, tenta o passe para Suárez, corta Bednarek.
[4:12] Pontapé de baliza para Diogo Costa.
[5:40] Bola longa de Hjulmand para Geny Catamo, cruza, e é canto, canto para o Sporting, cortou Moura.
[6:02] Canto batido por Pedro Gonçalves, afasta a defesa do Porto.
[7:15] Está o Porto agora com mais bola, Alan Varela, Gabri Veiga, volta atrás a Kiwior.
[8:30] Samu, tenta rodar sobre Diomande, falta sobre o avançado do Porto.
[9:48] Atenção ao remate! Rodrigo Mora de fora da área, e Rui Silva a defender para a frente, que grande defesa!
[9:58] A bola levava selo de golo, foi quase golo do Porto.
[11:20] Cartão amarelo para Froholdt, entrada dura sobre o Morita.
[11:31] É o primeiro cartão do jogo, amarelo para o médio dinamarquês do Porto, Froholt.
[13:02] Estamos com treze minutos de jogo, zero a zero em Alvalade.
[15:27] Pepê na direita, à procura do golo o Porto, cruzamento, corta Inácio de cabeça.
[17:10] Está a ganhar o Braga em casa, golo de Ricardo Horta, um a zero para o Braga frente ao Estoril.
[19:44] Livre perigoso para o Sporting, à entrada da área, falta de Varela sobre Trincão.
[20:31] Pedro Gonçalves na bola, atira, por cima da barra!
[22:15] Luis Suárez isolado, sai Diogo Costa, e o árbitro assistente levanta a bandeirola, fora de jogo do avançado do Sporting.
[25:33] Trincão, Trincão para Pedro Gonçalves, pode rematar, para Maxi Araújo, cruzamento, Suárez, golo!
[25:41] Goooooolo do Sporting! Goooolo!
[25:50] Luis Suárez! De cabeça, a responder ao cruzamento de Maxi Araújo!
[26:04] Está feito o um a zero em Alvalade, aos 24 minutos, Sporting um, Porto zero.
[26:20] Vamos rever o golo: a bola em Pedro Gonçalves, abre na esquerda, cruzamento perfeito e o Suárez, nas costas do Bednarek, cabeceia para o fundo das redes.
[26:41] Décimo quinto golo de Suárez no campeonato, melhor marcador da prova.
[27:15] Recomeça o jogo com a bola do Porto.
[29:00] O golo do Sporting foi aos 24 minutos, para quem chega agora.
[31:12] Canto para o Porto. Gabri Veiga vai marcar.
[31:40] Bola na área, cabeceamento de Bednarek, ao lado!
[33:05] O Sporting vai vencendo o Porto por uma bola a zero.
[35:22] Problemas para o Sporting, Morita está caído no relvado, vai ser assistido.
[36:10] Entra a equipa médica, o japonês queixa-se do joelho.
[37:45] Vai haver alteração no Sporting, Morita não consegue continuar.
[38:20] Sai Morita, entra João Simões.
[41:10] Samu recebe na área, remata, defende Rui Silva!
[43:30] Penálti! O árbitro aponta para a marca de grande penalidade! Penálti para o Porto!
[43:42] Falta de Gonçalo Inácio sobre Samu, os jogadores do Sporting protestam.
[43:58] E há cartão amarelo para Gonçalo Inácio.
[44:20] O VAR está a analisar o lance.
[44:55] Está confirmado o penálti.
[45:20] Samu vai bater, Rui Silva entre os postes.
[45:41] Partiu Samu, rematou, defendeu Rui Silva! Defendeu Rui Silva! Falha o Porto o empate!
[45:55] Samu permite a defesa de Rui Silva, grande penalidade desperdiçada.
[46:20] Três minutos de compensação, mostra o quarto árbitro.
[49:35] Apita Luís Godinho para o intervalo, um a zero ganha o Sporting.
[50:10] Um zero ao intervalo, golo de Luis Suárez, de cabeça, aos 24 minutos.
[52:30] No outro jogo da noite, o Braga também vence ao intervalo.
[55:00] Recorde-se que o Samu falhou uma grande penalidade mesmo em cima do intervalo.
[64:30] Tudo pronto para a segunda parte, uma alteração no Porto: entra William Gomes para o lugar de Borja Sainz.
[65:00] Aí está, começa a segunda parte, bola para o Sporting.
[67:20] William Gomes na esquerda, remate cruzado, passa ao lado do poste.
[69:55] Canto para o Porto, o segundo da equipa azul e branca.
[70:20] Marca o canto Gabri Veiga, sobe Bednarek, golo! Golo do Porto!
[70:28] Golo do Futebol Clube do Porto, Bednarek, na sequência do canto!
[70:40] Está empatado o jogo em Alvalade, um a um.
[71:05] Assistência de Gabri Veiga, sobe mais alto o central polaco.
[71:30] Bola ao centro.
[75:14] Quando estamos com dez minutos na segunda parte, um igual em Alvalade.
[78:40] Cartão amarelo para Diomande, corta com a mão.
[80:12] Substituições no Sporting, vão entrar Quenda e Harder.
[80:35] Saem Geny Catamo e Pedro Gonçalves, para as entradas de Quenda e Harder.
[82:50] Estão 49 320 espetadores esta noite no José Alvalade.
[84:33] Contra-ataque do Sporting, Quenda, Quenda ainda, entra na área, remata, ao poste! Ao poste a bola de Quenda!
[84:45] Que oportunidade para o Sporting, tremeu o ferro da baliza de Diogo Costa.
[88:02] Golo do Porto! Samu! Samu faz o golo do Porto!
[88:12] Mas atenção, a bandeirola está levantada, fora de jogo!
[88:20] Está anulado o golo ao Porto, fora de jogo de Samu.
[88:50] O VAR confirma a posição irregular de Samu, mantém-se o empate a um.
[92:10] Troca no Porto, sai Gabri Veiga, entra Eustáquio.
[95:00] Setenta e cinco minutos, um a um em Alvalade.
[99:20] Segundo amarelo para Diomande! Vai para a rua, cartão vermelho para o defesa do Sporting!
[99:35] Expulso Ousmane Diomande, o Sporting fica reduzido a dez.
[101:00] Mexe o Rui Borges, entra Eduardo Quaresma, sai Trincão.
[104:15] Harder, na cara do golo, falha de forma incrível! Grande oportunidade para o Sporting.
[107:40] Vamos ter mais seis minutos.
[109:50] Livre para o Sporting, na direita, Hjulmand na bola.
[110:05] Hjulmand cruza, desvio, e golo! Golo do Sporting! Está louco Alvalade!
[110:15] Gonçalo Inácio! Gonçalo Inácio de cabeça ao segundo poste, golo do Sporting!
[110:30] Dois a um para o Sporting, aos noventa mais um.
[111:20] Golo que pode valer o campeonato.
[114:10] Remate de Froholdt, encaixa Rui Silva sem dificuldade.
[116:05] E acabou! Final em Alvalade, o Sporting vence o Porto por dois a um!
[116:30] Vitória do Sporting com golos de Luis Suárez e de Gonçalo Inácio, Bednarek marcou para o Porto.
[118:00] Grande jogo, obrigado por nos ter acompanhado, um golo aos 90 mais 1 decidiu o clássico.
`

export const liga: Commentary = { setup, lines: heard(text) }
