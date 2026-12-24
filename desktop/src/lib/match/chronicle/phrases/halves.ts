/**
 * Added: how a match opens, stops for half-time and ends. The slots are explained in `template.ts`.
 * {estadio} is "no Estádio da Luz", {curto} "na Luz", {jogo} "em jogo da Liga Portugal" or "nas
 * meias-finais da Taça", {jogoda} "da Liga Portugal", {final} "a final da Taça"; {?casa} is there
 * when somebody plays at home, which nobody does in a final. T leads or won; in a draw, T is the
 * team the sentence is about.
 */

/** The meeting: who, where, what for. H and A by name. */
export const OPENING = [
	'{?casa}{o H} [H recebeu|receberam] {o A}‹ {estadio}›‹, {jogo}›.',
	'{?casa}{estadio}, {o H} [H abriu|abriram] as portas {ao A}‹, {jogo}›.',
	'{o H} e {o A}, frente a frente‹ {estadio}›‹, {jogo}›.',
	'{o H} e {o A} encontraram-se‹ {estadio}›‹ para um jogo {jogoda}›.',
	'{?jogoda}{estadio}, mais um capítulo {jogoda}: {o H} de um lado, {o A} do outro.',
	'‹{estadio}, ›{o H} e {o A} partiram do sítio do costume: do zero.',
	'{?casa}A jogar em casa, {o H} [H teve|tiveram] {o A} pela frente‹ {estadio}›.',
	'{o H} de um lado, {o A} do outro e uma bola no meio.‹ O resto decidia-se {estadio}.›',
	'{?casa}{o A} [A bateu|bateram] à porta {do H}‹, {estadio}›, com vontade de entrar sem pedir licença.',
	'{?jogoda}O calendário {jogoda} juntou {o H} e {o A}‹ {estadio}›.',
	'{?kickoff}A bola começou a rolar‹ {estadio}› com {o H} e {o A} em igualdade de circunstâncias: zero a zero.',
	'{?kickoff}Soou o apito‹ {estadio}›, e {o H} e {o A} começaram a medir forças.',
	'{?casa}{o H} [H fez|fizeram] as honras da casa‹ {estadio}›, com {o A} do outro lado do campo.',
	'Duas equipas, uma bola e muito por decidir: {o H} e {o A} mediram forças‹ {estadio}›.',
	'{?casa}Casa {do H}, visita {do A}‹, jogo {jogoda}›.‹ Encontro marcado {estadio}.›',
	'{?jogoda}Jogo {jogoda}‹ {estadio}›, com {o H} e {o A} em campo.',
	'Antes de haver história para contar, havia {o H}, {o A} e um zero para cada lado‹ {estadio}›.',
	'{?casa}{?estadio}Foi {estadio} que {o H} [H esperou|esperaram] {pelo A}‹, {jogo}›.',
	'{?casa}{o A} [A foi|foram] a casa {do H}‹, {estadio}›,‹ {jogo},› à procura do que todos procuram: ganhar.',
	'{?final}{o H} e {o A} tinham encontro marcado com {final}‹ {estadio}›.',
	'{?final}Numa final só há lugar para um sorriso, e {o H} e {o A} foram à procura dele‹ {estadio}›.{!women}',
	'{?final}Chegou o dia {dafinal}‹ {estadio}›: {o H} contra {o A}.',
	'{?kickoff}Apito inicial‹ {estadio}›: {o H} contra {o A}‹, {jogo}›.',
]

/** The recording begins with the match under way. */
export const OPENING_MIDWAY = [
	'A crónica apanha o jogo em andamento: {o H} e {o A}, frente a frente‹ {estadio}›‹, {jogo}›.',
	'Já a bola rolava há algum tempo entre {o H} e {o A}‹, {estadio}›, quando começa este relato.',
	'{o H} e {o A} já iam a meio da conversa‹ {estadio}› quando a crónica se juntou a eles.{!women}',
	'Entrada tardia, com lugar ainda na primeira fila: {o H} e {o A} mediam forças‹ {estadio}›‹, {jogo}›.',
]

/** There were goals before the recording began. */
export const OPENING_ALREADY = ['O marcador já ia em {placar}.', 'Nessa altura, {placar} no marcador.', 'Já havia golos para contar: {placar}.']

/** The second sentence of the opening, for the voices that have nothing to say today. */
export const OPENING_AFTER = [
	'Onze de cada lado e noventa minutos para tirar as dúvidas.',
	'No papel, tudo em aberto; na relva, a mesma coisa.',
	'Faltava saber quem ia dar o primeiro passo.',
	'O marcador começou como começam todos: a zeros e à espera de trabalho.',
	'O resto, como sempre, ficava por conta da bola.',
	'Promessas, há muitas; golos, só contam os que entram.',
	'A bola é redonda, e é por isso que vale a pena esperar pelo fim.',
	'À partida, as mesmas hipóteses para os dois lados.',
]

export const OPENING_ATTENDANCE = ['À volta do relvado, {publico}.', 'Havia {publico} nas bancadas.', 'Marcaram presença {publico}.']

/** {arbitro}: "João Pinheiro". */
export const OPENING_REFEREE = [
	'Com o apito, {arbitro}.',
	'O apito estava entregue a {arbitro}.',
	'A arbitragem ficou a cargo de {arbitro}.',
	'{arbitro} tinha o apito e a última palavra.',
	'Para tirar as dúvidas, {arbitro} de apito na mão.',
]

// ── Half-time ─────────────────────────────────────────────────────────────────

export const HALF_NIL = [
	'Ao intervalo, zero a zero.',
	'O nulo aguentou-se até ao descanso.',
	'A primeira parte acabou como tinha começado: sem golos.',
	'Intervalo sem golos‹ {curto}›.',
	'{o Hn} e {o An} foram para o balneário sem que o marcador se mexesse.',
	'Chegou o intervalo, e o marcador continuava por estrear.',
	'Quarenta e cinco minutos depois, ainda não havia golos para contar.',
	'O descanso chegou antes do golo.',
]

export const HALF_LEVEL = [
	'O intervalo apanhou as equipas empatadas a {iguais}.',
	'Com {placar} se chegou ao descanso.',
	'Ao intervalo, contas empatadas: {placar}.',
	'Igualdade a {iguais} ao intervalo, e tudo por decidir.',
	'{o Hn} e {o An} foram para o balneário com a mesma conta: {placar}.',
	'Ao descanso, ninguém ria mais do que ninguém: {placar}.',
	'Fechou-se a primeira parte com {placar} e razões de esperança para os dois lados.',
]

export const HALF_LEAD = [
	'{o T} [foi|foram] para o intervalo a vencer por {placar}.',
	'Ao intervalo, vantagem {do T}: {placar}.',
	'Com {placar} no marcador, {o T} [recolheu|recolheram] ao balneário com outro sossego.',
	'{o T} [levou|levaram] para o balneário uma vantagem de {diferenca}.',
	'Intervalo‹ {curto}›, com {o T} na frente: {placar}.',
	'Ao descanso, {o R} [R tinha|tinham] {diferenca} para recuperar.',
	'A primeira parte fechou com {o T} por cima: {placar}.',
	'O chá do intervalo soube melhor {ao T}, a ganhar por {placar}.',
	'{?wide}Ao intervalo, {placar}: {o T} [tinha|tinham] o jogo muito bem encaminhado.',
	'{?wide}Com {placar} ao descanso, {o R} [R precisava|precisavam] de mais do que uma boa conversa no balneário.',
]

/** T shot clearly more than R in the half. Leading, level, or behind in spite of it. */
export const HALF_DESERVED = [
	'A vantagem condizia com o que se tinha visto: [tinha|tinham] sido {o T} a rematar mais.',
	'O resultado ajustava-se ao jogo, com mais remates {do T}.',
	'Quem mais tentou foi quem mais marcou.',
]
export const HALF_WASTED = [
	'{o T} até [tinha|tinham] rematado mais, mas o marcador não aceita tentativas.',
	'As tentativas tinham sido sobretudo {do T}; o marcador é que não se deixou convencer.',
	'{o T} [rematou|remataram] mais, sem que isso se notasse no resultado.',
]
export const HALF_EFFICIENT = [
	'E, no entanto, {o R} até [R tinha|tinham] rematado mais.',
	'Chama-se eficácia: {o R} [R rematou|remataram] mais, {o T} [acertou|acertaram] melhor.',
	'{o R} [R podia|podiam] queixar-se da pontaria: [R tinha|tinham] rematado mais e [R perdia|perdiam].',
]
export const HALF_EVEN = [
	'O equilíbrio do marcador era também o do jogo.',
	'Houve ocasiões para os dois lados, e nenhum quis ficar atrás.',
	'Uns e outros tinham tido as suas ocasiões.',
]
export const HALF_QUIET = [
	'As balizas pouco trabalho tiveram.',
	'Ocasiões, só com lupa.',
	'Os guarda-redes podiam ter levado um livro.{!women}',
	'Foi uma primeira parte de muita cerimónia e poucos remates.',
]
export const HALF_POST = ['Só o ferro esteve perto de contar outra história.', 'O mais perto que a bola andou do golo foi o ferro.']

// ── Extra time and penalties ──────────────────────────────────────────────────

export const EXTRA_TIME = [
	'Noventa minutos não chegaram. Seguiu-se o prolongamento.',
	'{?level}O empate obrigou a mais trinta minutos de jogo.',
	'{?level}Com {placar}, foi preciso prolongamento.',
	'Quem tinha pressa enganou-se no jogo: houve prolongamento.',
	'Ainda não era o fim. Vinha aí o prolongamento.',
]
export const SHOOTOUT = [
	'Tudo ficou para as grandes penalidades.',
	'Nem o prolongamento resolveu a questão: seguiram-se os penáltis.{?extra}',
	'A decisão foi entregue à marca dos onze metros.',
	'Restava a lotaria, que é como quem diz os penáltis.',
]
/** {falhas}: names; {defesas}: what the goalkeeper stopped. */
export const SHOOTOUT_MISSES = ['{falhas} {falhou} na hora da verdade.', '{falhas} {tremeu} no momento de bater.', 'Os onze metros foram cruéis para {falhas}.']

// ── Full time ─────────────────────────────────────────────────────────────────

export const FULL_WIN = [
	'{o T} [venceu|venceram] {o R} por {placar}‹ {estadio}›.',
	'Apito final, e vitória {do T} por {placar}.',
	'Fim de jogo‹ {curto}›. {o T} [levou|levaram] a melhor por {placar}.',
	'A vitória ficou nas mãos {do T}: {placar}.',
	'O apito final chegou com {o T} na frente: {placar}.',
	'Com {placar} se fechou a conta, a favor {do T}.',
	'O último apito confirmou a vitória {do T}, por {placar}.',
	'{!shootout}{?comeback}Da desvantagem à vitória: {o T} [virou|viraram] o jogo e [venceu|venceram] por {placar}.',
	'{?narrow}Pela margem mínima, {o T} [venceu|venceram] {o R}: {placar}.',
	'{?narrow}Um golo de diferença bastou {ao T} para vencer {o R}: {placar}.',
	'{?wide}{o T} [goleou|golearam] {o R} por {placar}.',
	'{?wide}Apito final e goleada {do T}: {placar}.',
	'{?wide}{o T} não [deixou|deixaram] margem para dúvidas: {placar}.',
	'{?comeback}{o T} [venceu|venceram] por {placar}, e [teve|tiveram] de recuperar para lá chegar.',
	'{?comeback}{o T} [esteve|estiveram] a perder e [acabou|acabaram] a ganhar: {placar}.',
]

export const FULL_DRAW = [
	'Empate a {iguais} entre {o Hn} e {o An}.',
	'Terminou empatado‹ {curto}›: {placar}.',
	'Nem {o Hn} nem {o An}: o jogo acabou empatado a {iguais}.',
	'{o Hn} e {o An} repartiram os golos: {placar}.',
	'Apito final com tudo igual: {placar}.',
	'O último apito deixou a balança ao meio, com {placar}.',
	'Fechou-se a conta com {placar} e sem vencedor.',
]

export const FULL_NIL = [
	'{o Hn} e {o An} empataram a zero‹ {estadio}›.',
	'Acabou sem golos‹ {curto}›.',
	'O nulo aguentou até ao fim.',
	'Nem {o Hn} nem {o An} conseguiram desatar o nó: zero a zero.',
	'Apito final, e o marcador por estrear.',
	'Zero a zero, do primeiro ao último minuto.',
]

export const FULL_SHOOTOUT = [
	'{o T} [venceu|venceram] {o R} no desempate por grandes penalidades‹ ({penaltis})›, depois do {placar} com que se fechou o jogo.',
	'Depois do {placar}, foram os penáltis a dar a vitória {ao T}‹: {penaltis}›.',
	'Acabou por ser da marca dos onze metros que {o T} [afastou|afastaram] {o R}‹ ({penaltis})›, depois do {placar}.',
]

/** Why, for a win: the deciding goal, the man of the match, the numbers. */
export const WON_BY_ONE_GOAL = [
	'Bastou o golo de {P}‹, {min}›.',
	'O golo de {P}‹, {min},› fez toda a diferença.',
	'Um golo de {P}‹, {min},› chegou para as encomendas.',
]
export const WON_LATE = [
	'Decidiu {P}‹, {min}›, quando o empate já se tinha instalado.',
	'O golo de {P}‹, {min},› chegou a tempo de evitar o empate.',
	'A diferença fez-se tarde, com o golo de {P}‹, {min}›.',
]
/** The goal that broke the last tie, when the other team had scored as well. */
export const WON_BY_DECIDER = [
	'O empate desfez-se de vez com o golo de {P}‹, {min}›.',
	'O golo que fez a diferença foi de {P}‹, {min}›.',
	'Foi {P} quem desempatou a conversa‹, {min}›.',
]
export const WON_WITH_FIGURE = [
	'{P} foi a figura, com {golos}.',
	'Com {golos}, {P} ficou com o papel de destaque.',
	'{P} assinou {golos} e ficou com a fatia maior.',
]
export const WON_DESERVED = [
	'O resultado condiz com o jogo: [foi|foram] {o T} a rematar mais.',
	'[Foi|Foram] {o T} a procurar mais o golo, e o marcador reconheceu-o.',
	'Os números traduzem a insistência {do T}, que [foi|foram] quem mais rematou.',
]
export const WON_EFFICIENT = [
	'{o R} [R rematou|remataram] mais, mas [foi|foram] {o T} a acertar quando interessava.',
	'{o R} [R tentou|tentaram] mais vezes; {o T} [tentou|tentaram] melhor.',
	'A eficácia {do T} falou mais alto do que a insistência {do R}.',
]
export const WON_WITH_FEWER = [
	'E tudo isto com {jogadores} no fim, o que dá outro peso ao resultado.',
	'Acabar com {jogadores} em campo só valoriza a vitória.',
	'Nem a inferioridade numérica travou {o T}.',
]
export const LOST_WITH_FEWER = [
	'{o R} [R acabou|acabaram] com {jogadoresR} em campo, e isso pesa.',
	'Jogar com {jogadoresR} também não facilitou a vida {ao R}.',
]
export const LOST_PENALTY = [
	'A grande penalidade falhada por {falhou} fez falta {ao R}.',
	'{o R} [R vai|vão] lembrar-se do penálti que {falhou} não converteu.',
]

export const DREW_LATE = [
	'O golo de {P}‹, {min},› evitou a derrota {do T}.',
	'{o T} [deve|devem] o empate a {P}, que marcou‹ {min}›.',
	'{P}‹, {min},› tirou a vitória das mãos {ao R}.',
]
export const DREW_WASTED = [
	'[Foi|Foram] {o T} a rematar mais, mas o marcador não se deixou impressionar.',
	'{o T} [tentou|tentaram] mais, e nem por isso [levou|levaram] mais.',
	'{o T} [pode|podem] queixar-se da pontaria: [rematou|remataram] mais e [ficou|ficaram] pelo empate.',
]
export const DREW_AFTER_LEADING = [
	'{o T} [esteve|estiveram] na frente, mas não [soube|souberam] lá ficar.',
	'{o T} [teve|tiveram] a vitória na mão e [deixou-a|deixaram-na] fugir.',
]
export const DREW_PENALTY = [
	'Pelo meio, ficou uma grande penalidade desperdiçada por {falhou}.',
	'A grande penalidade falhada por {falhou} podia ter mudado o desfecho.',
]
export const NIL_POST = ['O mais perto do golo foi mesmo o ferro.', 'Os ferros ainda deram sinal de vida, mas a bola não quis entrar.']
export const NIL_DISALLOWED = [
	'{?one}A bola ainda entrou uma vez, mas não contou.',
	'{?one}Golo, só um, e anulado.',
	'{!one}Golos, só dos que não contam.',
	'Houve festejos, mas sem direito a mexer no marcador.',
]
export const NIL_PENALTY = ['Nem de grande penalidade o marcador se mexeu.', 'E houve um penálti, desperdiçado por {falhou}.']
export const EVEN_MATCH = ['As duas equipas tiveram ocasiões para mais.', 'Ocasiões, houve-as para os dois lados.']

/** The last paragraph, for any voice. */
export const CLOSING_WIN = [
	'O resto é conversa de café, e essa também faz parte do jogo.',
	'Ao último apito, houve um sorriso de um lado só: o {do T}.',
	'{!shootout}No fim, conta o que fica no marcador, e lá ficou {placar}.',
	'{?tried}{!wide}{o R} bem [R tentou|tentaram], mas o relógio não dá troco.',
	'{?tried}Tentativas não faltaram {ao R}; faltou o resto.',
	'{?tried}{o R} [R insistiu|insistiram], mas insistir nem sempre chega.',
	'{?narrow}Por um golo se ganha, por um golo se perde.',
	'{?narrow}Uma vitória pela margem mínima também se festeja por inteiro.',
	'{?narrow}A diferença foi curta, a satisfação {do T} nem por isso.',
	'{?wide}Há resultados que dispensam legendas, e este é um deles.',
	'{?wide}Para {o R}, o melhor deste jogo foi ter acabado.',
	'{?comeback}Quem só viu o princípio não acredita no fim.',
	'{?comeback}Fica a lição: um jogo só acaba quando acaba.',
	'{?late}Moral da história: convém não sair mais cedo.',
	'{?late}Os últimos minutos também se jogam, e {o T} [sabia-o|sabiam-no] bem.',
	'{?shootout}Nos penáltis, a distância entre rir e chorar mede onze metros.',
	'{?shootout}Tanto jogo para tudo se decidir em meia dúzia de passos.',
	'{o T} [segue|seguem] caminho com a vitória na bagagem.',
	'Para {o T}, dever cumprido; para {o R}, contas para fazer.',
]

export const CLOSING_DRAW = [
	'{?liga}Um ponto para cada lado, e a conversa fica para outro dia.',
	'Ninguém perdeu, ninguém ganhou, e o marcador não quis tomar partido.',
	'Entre o copo meio cheio e o copo meio vazio, cada um escolha o seu.',
	'Ficou tudo como começou, mas com golos pelo meio.',
	'Foi um daqueles jogos em que toda a gente tem razão e ninguém tem a vitória.',
	'O empate deixa as duas equipas com metade do sorriso.',
]

export const CLOSING_NIL = [
	'O nulo entrou em campo ao lado das equipas e foi o último a sair.',
	'Quem foi à procura de golos terá de procurar noutro dia.',
	'Acabou como começou, e isso diz quase tudo.',
	'O marcador teve folga.',
	'{?liga}Um ponto para cada lado e nenhum golo para mais tarde recordar.',
]
