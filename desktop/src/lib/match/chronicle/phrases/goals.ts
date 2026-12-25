/**
 * Added: how a goal is told, by what it does to the match. The slots are explained in `template.ts`.
 * T scored, R conceded; P scored, Q assisted. What a phrase here leaves unsaid (the assist, the
 * manner) is told by the sentence after it, from `goal-details.ts`.
 *
 * In every bank the phrases without {P} are for when nobody caught who scored, or for a second
 * sentence to say it.
 */

/** 0-0 → 1-0. */
export const OPENER = [
	'‹{min}, ›{P} abriu o ativo‹ {como}› e pôs {o T} em vantagem.',
	'Estava desfeito o nulo. ‹{min}, ›{P} marcou‹ {como}› e {o T} [passou|passaram] para a frente.',
	'{?held}O nulo resistiu até ao minuto {m}. Foi então que {P} marcou‹ {como}›‹, {assist}›, e {o T} [ficou|ficaram] por cima.',
	'{P} fez o primeiro da partida‹ {min}› e deu vantagem {ao T}.',
	'‹{min}, ›{P} inaugurou o marcador para {o T}‹, {assist}›.',
	'O primeiro golo do encontro foi {do T} e tem dono: {P}‹, {min}›.',
	'‹{min}, ›a baliza {do R} cedeu pela primeira vez: {P} marcou‹ {como}› e {o T} [adiantou-se|adiantaram-se].',
	'{P} resolveu o impasse‹ {min}›‹, {como}›, e {o T} [colocou-se|colocaram-se] em vantagem.',
	'Coube a {P} quebrar o gelo‹, {min}›‹, {assist}›, e {o T} [ficou|ficaram] em vantagem.',
	'‹{min}, ›{o T} [chegou|chegaram] ao golo por {P}‹, {assist}›, e o jogo ganhou outra vida.',
	'Alguém tinha de dar o primeiro passo, e foi {P} quem o deu‹, {min}›: golo {do T}‹, {como}›.',
	'O marcador lá se mexeu‹, {min}›. {P} bateu o guarda-redes {do R}‹, {como}›, e {o T} [ganhou|ganharam] vantagem.',
	'E o zero desapareceu do marcador. {P} marcou‹ {min}›‹, {assist}›, para vantagem {do T}.',
	'‹{min}, ›{P} fez a diferença‹, {assist}›, e {o T} [agarrou|agarraram] a dianteira.',
	'‹{min}, ›{o T} [chegou|chegaram] ao golo‹ {como}› e [desfez|desfizeram] o nulo.',
	'O nulo caiu‹ {min}›, com o primeiro golo {do T}‹, {como}›.',
	'‹{min}, ›o marcador funcionou pela primeira vez, a favor {do T}.',
	'O primeiro golo da partida pertenceu {ao T}‹ e surgiu {min}›.',
	'{o T} [abriu|abriram] o ativo‹ {min}› e [passou|passaram] a jogar em vantagem.',
	'‹{min}, ›{P} marcou‹ {como}›‹, {assist}›, e {o T} [passou|passaram] para a frente de um jogo que ainda não tinha saído do zero.',
	'O marcador pedia um golo, e foi {P} quem lho deu‹, {min}›‹, {como}›‹, {assist}›, para pôr {o T} em vantagem.',
	'{?held}Foram precisos {m} minutos para o jogo sair do zero, mas {P} acabou por encontrar o caminho‹, {assist},› e deu vantagem {ao T}.',
	'{?held}O nulo ainda fez por durar, mas {P} tratou dele‹ {como}›‹ {min}›‹, {assist},› e deixou {o T} a jogar com o resultado a favor.',
	'‹{min}, ›{o T} [chegou|chegaram] ao golo‹ {como}› e [passou|passaram] para a frente de um encontro que até aí só conhecia o zero.',
]

/** In the first six minutes. */
export const EARLY_OPENER = [
	'Ainda se aqueciam os motores e {P} já marcava. ‹{min}, ›{o T} [ganhou|ganharam] vantagem‹ {como}›.',
	'Entrada a todo o gás {do T}: ‹{min}, ›{P} já tinha marcado‹, {assist}›.',
	'Mal houve tempo para tomar o pulso ao jogo. {P} marcou‹ {min}› e {o T} [adiantou-se|adiantaram-se].',
	'{o T} não [perdeu|perderam] tempo com apresentações: {P} marcou‹ {min}›‹, {como}›.',
	'Golo madrugador. ‹{min}, ›{P} pôs {o T} na frente‹, {assist}›.',
	'Quem chegou atrasado já não viu o primeiro golo. {P} marcou‹ {min}› e deu vantagem {ao T}.',
	'O jogo mal tinha começado e já havia vantagem {do T}: {P} marcou‹ {como}›‹, {min}›.',
	'‹{min}, ›{P} despachou as formalidades: golo {do T} e nulo desfeito.',
	'Ainda se aqueciam os motores e {o T} já [ganhava|ganhavam]: o golo surgiu‹ {min}›‹, {como}›.',
	'Golo madrugador {do T}‹, {min}›, e o plano {do R} a pedir revisão imediata.',
	'Ainda havia quem procurasse o lugar quando {P} marcou‹ {como}›‹ {min}›‹, {assist},› e deixou {o T} em vantagem com quase tudo por jogar.',
	'Bastaram poucos minutos para {o T} [chegar|chegarem] ao golo: {P} marcou‹ {como}›‹ {min}›‹, {assist},› e obrigou {o R} a fazer contas mais cedo do que [R queria|queriam].',
]

/** After the hour and a quarter, still 0-0. */
export const LATE_OPENER = [
	'O nulo já se julgava dono do jogo quando {P} apareceu‹ {min}› e‹, {como},› pôs {o T} na frente.',
	'Tanto se esperou que o golo lá veio. ‹{min}, ›{P} marcou‹, {assist}›, e {o T} [adiantou-se|adiantaram-se].',
	'O nulo já tinha puxado de uma cadeira para ficar, mas {P} trocou-lhe as voltas‹ {min}›. Vantagem {do T}.',
	'Já cheirava a zero-zero quando {P} marcou‹, {min}›‹, {como},› e deu a dianteira {ao T}.',
	'O golo tardou, mas chegou, e chegou para {o T}: marcou {P}‹, {min}›.',
	'Paciência recompensada. ‹{min}, ›{P} desatou o nó‹, {assist}›, e {o T} [saltou|saltaram] para a frente.',
	'O nulo já se julgava dono do jogo quando {o T} [marcou|marcaram]‹ {como}›‹, {min}›.',
	'O golo tardou, mas chegou‹ {min}›, e chegou para {o T}.',
	'Quando já toda a gente se ia habituando ao zero, {P} marcou‹ {como}›‹ {min}›‹, {assist},› e deu {ao T} a vantagem que tanto tinha custado a aparecer.',
	'O jogo parecia decidido a acabar como tinha começado, mas {P} foi de outra opinião‹ {min}›‹, {assist},› e pôs {o T} na frente.',
]

/** A goal down, level again. */
export const EQUALIZER = [
	'‹{min}, ›{P} repôs a igualdade‹ {como}› e deixou {o T} outra vez dentro do jogo.',
	'{o T} [chegou|chegaram] ao empate por {P}‹, {min}›‹, {como}›.',
	'Tudo como dantes: ‹{min}, ›{P} marcou‹, {assist}›, e {o T} [empatou|empataram] a partida.',
	'{P} devolveu {o T} ao jogo‹ {min}›‹, {como}›. {placar} no marcador.',
	'A vantagem {do R} tinha prazo de validade. Expirou‹ {min},› quando {P} marcou‹ {como}› para {o T}.',
	'‹{min}, ›{P} fez o empate {do T}‹, {assist}›, e o jogo voltou ao princípio.',
	'Contas refeitas. {P} marcou‹ {como}›‹, {min}›, e {o T} [restabeleceu|restabeleceram] a igualdade.',
	'{o T} [bateu|bateram] à porta do empate e quem a abriu foi {P}‹, {min}›‹, {assist}›.',
	'Empate {do T}. {P} marcou‹ {min}›‹, {como}›, e o {placar} voltou a deixar tudo em aberto.',
	'A desvantagem não assustou {o T}. ‹{min}, ›{P} marcou‹ {como}› e fez o {placar}.',
	'O marcador reencontrou o equilíbrio‹ {min}›, com {P} a fazer o golo {do T}‹, {assist}›.',
	'{P} acertou o passo {do T}‹, {min}›‹, {como}›: {placar}.',
	'‹{min}, ›{o T} [restabeleceu|restabeleceram] a igualdade‹ {como}›: {placar}.',
	'{o T} [chegou|chegaram] ao empate‹ {min}›‹, {como}›, e o jogo voltou ao princípio.',
	'A vantagem {do R} desfez-se‹ {min}›. Golo {do T} e {placar} no marcador.',
	'Empate {do T}‹, {min}›. Voltava tudo a estar em aberto.',
	'{o T} não se [conformou|conformaram] com a desvantagem e [chegou|chegaram] ao empate por {P}‹, {min}›‹, {como}›‹, {assist}›, para deixar o jogo outra vez à espera de dono.',
	'A vantagem {do R} resistiu até {P} marcar‹ {como}›‹, {min}›‹, {assist}›, e com o {placar} voltou tudo ao ponto de partida.',
	'‹{min}, ›{P} marcou‹ {como}›‹, {assist}›, desfez a vantagem {do R} e devolveu ao marcador o equilíbrio que {o T} [procurava|procuravam].',
]

/** Within five minutes of conceding. */
export const QUICK_EQUALIZER = [
	'A alegria {do R} foi curta. {P} respondeu‹ {min}›‹, {como},› e fez o {placar} para {o T}.',
	'Nem deu para saborear a vantagem: ‹{min}, ›{P} marcou‹, {assist}›, e {o T} [empatou|empataram].',
	'{o T} [respondeu|responderam] na volta do correio. {P} marcou‹ {min}›‹, {como},› e repôs a igualdade.',
	'Golo cá, golo lá. ‹{min}, ›{P} devolveu a gentileza‹, {assist}›, e {o T} [empatou|empataram].',
	'Resposta imediata {do T}: {P} marcou‹ {min}›‹, {como}›, e a vantagem {do R} mal chegou a sê-lo.',
	'{o R} ainda [R arrumava|arrumavam] os festejos quando {P} fez o empate {do T}‹, {min}›.',
	'Sol de pouca dura para {o R}. ‹{min}, ›{P} marcou‹ {como}› e {o T} [voltou|voltaram] a respirar.',
	'A alegria {do R} foi curta: {o T} [empatou|empataram] pouco depois‹, {min}›.',
	'{o T} [respondeu|responderam] na volta do correio‹, {min}›, e o empate regressou ao marcador.',
	'{o R} mal [R teve|tiveram] tempo de saborear a vantagem, porque {P} marcou‹ {min}›‹, {como}›‹, {assist}›, e {o T} [empatou|empataram] a partida quase de seguida.',
]

/** From the 85th minute. */
export const LATE_EQUALIZER = [
	'{o R} já [R fazia|faziam] contas à vitória quando {P} lhe[R |s] estragou a soma. Empate {do T}‹, {min}›.',
	'Até ao lavar dos cestos é vindima. {P} marcou‹ {min}›‹, {como},› e agarrou o empate para {o T}.',
	'{o T} não se [rendeu|renderam], e {P} deu-lhe[|s] razão‹ {min}›‹, {assist}›: {placar}.',
	'‹{min}, ›com o relógio a fazer de adversário, {P} marcou‹ {como}› e empatou para {o T}.',
	'Foi já em contrarrelógio que {P} fez o {placar} para {o T}‹, {min}›‹, {assist}›.',
	'Faltava pouco, mas não faltava tudo: ‹{min}, ›{P} empatou‹, {assist}›, e {o T} [recusou|recusaram] a derrota.',
	'Até ao lavar dos cestos é vindima, e {o T} [empatou|empataram] a partida‹ {min}›‹, {como}›.',
	'Faltava pouco, mas não faltava tudo: {o T} [chegou|chegaram] ao {placar}‹ {min}›.',
	'A derrota {do T} já parecia coisa assente, mas {P} marcou‹ {como}›‹ {min}›‹, {assist},› e deixou tudo empatado.',
]

/** Was behind, now in front. */
export const COMEBACK = [
	'Reviravolta consumada. ‹{min}, ›{P} marcou‹ {como}› e {o T} [passou|passaram] para a frente.',
	'A cambalhota no marcador ficou completa‹ {min}›: {P} fez o {placar} para {o T}‹, {assist}›.',
	'De trás para a frente, {o T} [virou|viraram] o jogo‹ {min}›. O golo foi de {P}‹, {assist}›.',
	'{P} completou a reviravolta {do T}‹ {min}›‹, {como}›. Quem perdia passou a ganhar.',
	'{o T} [deu|deram] a volta ao texto. ‹{min}, ›{P} assinou o {placar}‹, {assist}›.',
	'O jogo virou do avesso. ‹{min}, ›{P} marcou‹ {como}› para {o T} e {o R}, que já [R tinha|tinham] estado na frente, [R passou|passaram] a correr atrás.',
	'Já não era só empatar. {P} marcou‹ {min}›‹, {como},› e pôs {o T} a ganhar um jogo que [tinha|tinham] estado a perder.',
	'Quem o viu e quem o vê: ‹{min}, ›{P} fez o {placar} e {o T}, que [tinha|tinham] andado em desvantagem, [saltou|saltaram] para a frente.',
	'Reviravolta consumada‹ {min}›: {o T} [marcou|marcaram]‹ {como}› e [passou|passaram] a ganhar.',
	'A cambalhota no marcador ficou completa‹ {min}›, com novo golo {do T}.',
	'{o T} [deu|deram] a volta ao texto‹, {min}›, e o {placar} dizia tudo.',
	'{o T}, que [tinha|tinham] estado a perder, [completou|completaram] a reviravolta‹ {min}›, com {P} a marcar‹ {como}›‹, {assist},› e a deixar {o R} do lado errado do resultado.',
]

/** Level after having led, and in front again. */
export const REGAIN = [
	'{o T} [voltou|voltaram] a adiantar-se‹ {min}›, por {P}‹, {como}›‹, {assist}›.',
	'‹{min}, ›{P} devolveu a dianteira {ao T}‹, {assist}›: {placar}.',
	'O empate durou o que durou. {P} marcou‹ {como}›‹, {min}›, e {o T} [recuperou|recuperaram] a vantagem.',
	'{P} voltou a pôr as coisas no sítio para {o T}‹ {min}›‹, {como}›. {placar}.',
	'{o T} [queria|queriam] a liderança de volta e {P} foi buscá-la‹ {min}›‹, {assist}›.',
	'Novo golo, nova vantagem {do T}. {P} fez o {placar}‹ {min}›‹, {como}›.',
	'‹{min}, ›{P} recolocou {o T} na frente‹, {assist}›, num marcador que não parava quieto.',
	'{o T} [voltou|voltaram] à frente do marcador‹ {min}›‹, {como}›.',
	'O empate durou o que durou: ‹{min}, ›{o T} [recuperou|recuperaram] a vantagem.',
	'O empate não chegou a criar raízes: ‹{min}, ›{P} marcou‹ {como}›‹, {assist}›, e {o T} [voltou|voltaram] a ter a vantagem que já [tinha|tinham] deixado fugir.',
]

/** From the 86th minute, breaking a tie. */
export const LATE_LEAD = [
	'Já se faziam contas ao empate quando {P} tirou o lápis da mão a toda a gente. ‹{min}, ›golo {do T}: {placar}.',
	'E quase no fim apareceu {P}. ‹{min}, ›{o T} [saltou|saltaram] para a frente‹ {como}›.',
	'O empate parecia escrito, mas {P} riscou a última linha‹ {min}›‹, {assist}›. {placar}, com vantagem {do T}.',
	'Já se pensava no banho e {P} ainda tinha uma palavra a dizer. ‹{min}, ›pôs {o T} em vantagem‹, {como}›.',
	'Tão perto do fim, adeus empate: {P} marcou‹ {min}›‹, {assist}›, e {o T} [passou|passaram] para a frente.',
	'‹{min}, ›com quase tudo jogado, {P} fez o golo que faltava {ao T}‹, {como}›.',
	'Tarde, mas a boas horas para {o T}. ‹{min}, ›{P} fez o {placar}‹, {assist}›.',
	'Já se faziam contas ao empate quando {o T} [marcou|marcaram]‹ {como}›‹, {min}›: {placar}.',
	'Tarde, mas a boas horas: {o T} [chegou|chegaram] à vantagem‹ {min}›.',
	'Quando o empate já parecia coisa assente, {P} marcou‹ {como}›‹ {min}›‹, {assist},› e deixou {o T} a ganhar com muito pouco por jogar.',
]

/** 1-0 → 2-0. */
export const SECOND = [
	'{P} dobrou a vantagem {do T}‹ {min}›‹, {como}›‹, {assist}›.',
	'‹{min}, ›{o T} [ampliou|ampliaram] para {placar}. Marcou {P}‹, {como}›.',
	'Um golo sabia a pouco. ‹{min}, ›{P} fez o segundo {do T}‹, {assist}›.',
	'{P} deu outra folga {ao T}‹ {min}›‹, {assist}›: {placar}.',
	'À vantagem {do T} faltava conforto, e {P} tratou disso‹ {min}›‹, {como}›. {placar}.',
	'‹{min}, ›{P} marcou‹ {como}›, aumentou a conta {do T} e deixou {o R} com uma montanha para subir.',
	'O segundo {do T} chegou‹ {min}›, por {P}‹, {assist}›.',
	'{o T} [carregou|carregaram] no acelerador e {P} fez o {placar}‹, {min}›‹, {como}›.',
	'‹{min}, ›nova machadada {do T}: {P} marcou‹, {assist}›, e a distância passou a dois golos.',
	'‹{min}, ›{o T} [voltou|voltaram] a marcar‹ {como}› e [dobrou|dobraram] a vantagem.',
	'O segundo {do T} chegou‹ {min}›‹, {como}›, e com ele outra tranquilidade.',
	'‹{min}, ›{P} marcou‹ {como}›‹, {assist}›, e {o T} [passou|passaram] a ter dois golos de avanço e um jogo bem mais fácil de gerir.',
	'A vantagem mínima deixa sempre espaço para dúvidas, e {P} tratou de as encurtar‹ {min}›‹, {assist}›, ao fazer‹ {como}› o segundo {do T}.',
]

/** A lead of one that becomes two, when the other team has scored as well. */
export const CUSHION = [
	'‹{min}, ›{P} deu oxigénio {ao T}‹, {assist}›: {placar} e dois golos de avanço.',
	'{o T} [respirou|respiraram] fundo‹ {min}›, com o golo de {P}‹, {como}›. {placar}.',
	'‹{min}, ›{P} marcou‹ {como}› e esticou a vantagem {do T}: {placar}.',
	'‹{min}, ›{P} fez o {placar}‹, {assist}›, e {o T} [ganhou|ganharam] margem para respirar.',
	'‹{min}, ›{P} marcou‹ {como}› e afastou os fantasmas {do T}: {placar}.',
	'{?hadTwo}{o T} [repôs|repuseram] os dois golos de diferença‹ {min}›, por {P}‹, {como}›.',
	'{o T} [passou|passaram] a ter dois golos de avanço‹ {min}›‹, {como}›: {placar}.',
	'‹{min}, ›novo golo {do T}‹, {como}›, e uma margem mais confortável: {placar}.',
	'Com o golo de {P}‹, {min}›‹, {como}›‹, {assist}›, {o T} [passou|passaram] a ter dois de avanço, e {o R} [R ficou|ficaram] com o dobro do trabalho pela frente.',
]

/** Three ahead or more. */
export const ROUT = [
	'‹{min}, ›{P} fez o {ordinal} {do T}‹, {como}›‹, {assist}›.',
	'{o T} não [levantou|levantaram] o pé. {P} marcou‹ {min}›‹, {assist}›: {placar}.',
	'A vantagem {do T} ganhou contornos de goleada‹ {min},› quando {P} marcou‹ {como}›.',
	'‹{min}, ›mais um para a conta {do T}. {P} fez o {placar}‹, {assist}›.',
	'{?repeat}{P} voltou a mexer na ferida {do R}‹ {min}›‹, {como}›: {placar}.',
	'A ferida {do R} não parava de abrir. ‹{min}, ›{P} fez o {placar}‹, {como}›.',
	'{?many}O marcador já pedia descanso, mas {P} não lho deu‹ {min}›: {ordinal} golo {do T}‹, {como}›.',
	'E vão {conta}. {P} marcou‹ {min}›‹, {como}›, e {o T} [continuou|continuaram] a somar.',
	'Não havia meio de fechar a torneira: ‹{min}, ›{P} fez o {ordinal} {do T}‹, {como}›.',
	'‹{min}, ›{P} engordou o resultado {do T}‹, {assist}›: {placar}.',
	'‹{min}, ›{o T} [marcou|marcaram] o {ordinal}‹ {como}› e o resultado subiu para {placar}.',
	'E vão {conta}. {o T} não [levantou|levantaram] o pé e [voltou|voltaram] a marcar‹ {min}›.',
	'Mais um para a conta {do T}‹, {min}›: {placar}.',
	'‹{min}, ›{P} marcou‹ {como}›‹, {assist},› e juntou mais um golo {do T} a uma conta que já ia pesada para {o R}: {placar}.',
	'Com o jogo bem encaminhado, {o T} não [quis|quiseram] ficar por ali, e {P} fez o {placar}‹ {min}›‹, {como}›‹, {assist}›.',
]

/** Behind by one after it. */
export const REDUCE = [
	'‹{min}, ›{P} reduziu para {placar}‹ {como}› e {o T} [voltou|voltaram] a acreditar.',
	'{P} relançou a partida‹ {min}›‹, {assist}›. {o T} a um golo do empate.',
	'Ainda havia jogo. {P} marcou‹ {como}›‹, {min}›, e {o T} [reduziu|reduziram] para {placar}.',
	'{?closing}‹{min}, ›{P} encurtou a desvantagem {do T}‹, {assist},› e pôs {o R} a olhar para o relógio.',
	'‹{min}, ›{P} encurtou a distância‹, {assist},› e {o T} [ficou|ficaram] a um golo da igualdade.',
	'{o T} [recusou|recusaram] dar-se por {~T vencido}. ‹{min}, ›{P} fez o {placar}‹, {como}›.',
	'O jogo voltou a ter corda. ‹{min}, ›{P} reduziu para {o T}‹, {assist}›.',
	'{P} acendeu uma luz ao fundo do túnel {do T}‹ {min}›‹, {como}›: {placar}.',
	'‹{min}, ›{o T} [reduziu|reduziram] para {placar}‹ {como}› e [relançou|relançaram] o encontro.',
	'O jogo voltou a ter corda‹ {min}›, com o golo {do T}: {placar}.',
	'‹{min}, ›{P} marcou‹ {como}› para {o T}‹, {assist}›, e um jogo que parecia bem encaminhado para {o R} voltou a ter dois candidatos.',
	'{o T} ainda [tinha|tinham] uma palavra a dizer: {P} marcou‹ {min}›‹, {como}›‹, {assist}›, e a desvantagem encolheu para um golo.',
]

/** Still two or more behind. */
export const REDUCE_FAR = [
	'‹{min}, ›{P} reduziu a desvantagem {do T}‹ {como}›‹, {assist}›. Com {placar}, ainda faltava muito.',
	'{P} marcou para {o T}‹ {min}›‹, {assist}›, mas a montanha continuava alta: {placar}.',
	'‹{min}, ›{o T} [atenuou|atenuaram] os números por {P}‹, {assist}›: {placar}.',
	'{P} ainda reduziu para {o T}‹ {min}›‹, {como}›. {placar}.',
	'‹{min}, ›{o T} [reduziu|reduziram] para {placar}‹ {como}›, sem que o jogo mudasse de mãos.',
	'{o T} ainda [marcou|marcaram]‹ {min}›‹, {como}›, mas a montanha continuava alta: {placar}.',
	'{P} marcou‹ {como}›‹ {min}›‹, {assist},› e deu {ao T} uma razão para continuar a tentar, ainda que o {placar} deixasse uma subida íngreme pela frente.',
]

/** The first one of a team already well beaten, near the end. */
export const CONSOLATION = [
	'{o T} [chegou|chegaram] ao golo de honra por {P}‹, {min}›‹, {como}›.',
	'‹{min}, ›{P} salvou a honra {do T}‹, {assist}›: {placar}.',
	'Fraca consolação, mas consolação: ‹{min}, ›{P} marcou‹ {como}› para {o T}.',
	'{P} ainda assinou o golo de honra {do T}‹ {min}›‹, {assist}›.',
	'{o T} [chegou|chegaram] ao golo de honra‹ {min}›‹, {como}›.',
	'Fraca consolação para {o T}, que [marcou|marcaram] o seu golo‹ {min}›: {placar}.',
	'O resultado já pouco podia mudar, mas {P} ainda marcou‹ {min}›‹, {como}›‹, {assist}›, para que {o T} não [saísse|saíssem] do jogo em branco.',
]

/** P is of R and put it in the wrong net; T benefits. */
export const OWN_GOAL = [
	'‹{min}, ›{P} traiu o próprio guarda-redes e o golo caiu no colo {do T}. {placar}.',
	'Infelicidade de {P}‹, {min}›: a bola entrou na baliza errada e {o T} [agradeceu|agradeceram]. {placar}.',
	'O golo {do T} teve ajuda alheia. ‹{min}, ›{P} marcou na própria baliza e fez o {placar}.',
	'Há dias assim. {P} fez autogolo‹ {min}› e o marcador passou a {placar}, para proveito {do T}.',
	'Marcou {P}, mas para o lado contrário. ‹{min}, ›{o T} [ganhou|ganharam] um golo de presente: {placar}.',
	'‹{min}, ›um autogolo {do R} fez o {placar} e deixou {o T} a sorrir.',
	'O golo {do T} teve ajuda alheia‹, {min}›: autogolo {do R} e {placar} no marcador.',
	'Infelicidade {do R}‹, {min}›, com a bola a entrar na própria baliza. {o T} [agradeceu|agradeceram]: {placar}.',
	'‹{min}, ›{P} meteu a bola na própria baliza e fez um golo que {o T} [agradeceu|agradeceram] sem [ter|terem] de o assinar: {placar}.',
]

/** When nothing above is left: plain, and always right. */
export const PLAIN_GOAL = [
	'‹{min}, ›{P} marcou‹ {como}›‹, {assist}›: {placar}, com golo {do T}.',
	'Golo {do T}‹, {min}›. Marcou {P}‹, {como}›‹, {assist}›, e o resultado passou a {placar}.',
	'{P} fez o {placar} para {o T}‹ {min}›‹, {como}›‹, {assist}›.',
	'‹{min}, ›golo {do T}‹, {como}›: {placar}.',
	'{o T} [marcou|marcaram]‹ {min}›‹, {como}›, e o resultado passou a {placar}.',
	'Novo golo {do T}‹, {min}›‹, {como}›. {placar}.',
]
