/** Added: how the big moments that are not goals are told. The slots are explained in `template.ts`. */
import type { VarAbout } from '../story'

/** T had the goal ruled out; `var` when the VAR was in it. */
export const DISALLOWED = [
	'{P} chegou a meter a bola na baliza‹ {min}›, mas o golo {do T} foi anulado.',
	'Golo anulado {ao T}‹, {min}›. {P} marcou, mas o lance não valeu.',
	'A bola entrou, o golo é que não. ‹{min}, ›{P} viu o lance {do T} ser anulado.',
	'{P} marcou para {o T}‹ {min}›, mas o marcador não se mexeu: golo anulado.',
	'Falso alarme‹ {min}›: o golo de {P} foi anulado.',
	'Alegria de pouca dura para {o T}: ‹{min}, ›o golo de {P} foi anulado.',
	'‹{min}, ›{P} fez abanar as redes, só que o golo {do T} não contou.',
	'Houve golo de {P} e deixou de haver. ‹{min}, ›o lance {do T} foi anulado.',
	'{?var}O golo de {P}‹, {min},› não passou no exame do VAR.',
	'{?var}{P} ainda meteu a bola na baliza‹ {min}›, mas o VAR anulou o golo {do T}.',
	'{?var}{o T} [marcou|marcaram] por {P}‹, {min}›, mas o lance foi ao VAR e não voltou.',
	'{?var}Golo {do T} por {P}‹, {min}›? O VAR disse que não.',
	'{?var}O golo de {P}‹, {min},› durou o tempo de uma consulta ao VAR. Nada feito para {o T}.',
	'{?var}O VAR tirou {ao T} o que {P} lhe[|s] tinha dado: golo anulado‹, {min}›.',
	'{?var}‹{min}, ›{P} marcou, o VAR desmarcou. Golo anulado {ao T}.',
	'{?var}Entre o golo de {P} e o marcador meteu-se o VAR. ‹{min}, ›o lance foi anulado.',
	'{o T} [meteu|meteram] a bola na baliza‹ {min}›, mas o golo foi anulado.',
	'Falso alarme‹ {min}›: golo anulado {ao T}.',
	'‹{min}, ›golo anulado {ao T}. O marcador nem chegou a mexer-se.',
	'{o T} ainda [viu|viram] a bola nas redes {do R}‹ {min}›, mas o lance não valeu.',
	'{?var}O VAR entrou em cena‹ {min}› e o golo {do T} foi anulado.',
	'{?var}Vistas as imagens, golo anulado {ao T}‹, {min}›.',
	'Houve bola na baliza‹ {min}›, mas não houve golo: lance anulado.',
	'‹{min}, ›um golo foi anulado e o resultado ficou como estava.',
	'‹{min}, ›{P} ainda meteu a bola na baliza {do R}, mas o lance {do T} foi anulado e o marcador ficou onde estava.',
	'{?var}{P} marcou‹ {min}› e {o T} já [contava|contavam] com o golo, mas o VAR foi rever o lance e mandou apagar tudo.',
	'{o T} [chegou|chegaram] a pôr a bola na baliza {do R}‹ {min}›, mas o golo não foi validado e ficou tudo como estava.',
]

export const DISALLOWED_AFTER = [
	'{?nil}O nulo resistia.',
	'{?nil}Continuava tudo a zeros.',
	'O marcador ficou em {placar}.',
	'Tudo como estava: {placar}.',
	'Seria o empate {do T}.{?behindByOne}',
	'Era o golo do empate, e ficou sem efeito.{?behindByOne}',
	'Seria a vantagem {do T}.{?level}',
	'Teria mudado muita coisa; não mudou nada.',
	'Festejo houve, golo não.',
	'Ficou o susto para {o R}.',
	'O marcador fez de conta que não viu.',
]

/** P took it for T; Q kept goal for R. `saved`, `post`, `ao lado`/`por cima` in {destino}. */
export const PENALTY_MISSED = [
	'{?saved}‹{min}, ›{P} teve o golo {do T} na marca dos onze metros, mas {Q} defendeu a grande penalidade.',
	'{?saved}Grande penalidade para {o T}‹, {min}›, e {Q} a agigantar-se: defendeu o remate de {P}.',
	'{?saved}{Q} vestiu a capa de her<ói|oína>‹ {min}› e defendeu o penálti de {P}.',
	'{?saved}Onze metros, {P} de um lado, {Q} do outro. ‹{min}, ›levou a melhor quem estava na baliza.',
	'{?saved}{P} permitiu a defesa <do|da> guarda-redes {do R} na conversão de uma grande penalidade‹, {min}›.',
	'{?saved}‹{min}, ›{P} dispôs de um penálti para {o T}, mas esbarrou <no|na> guarda-redes.',
	'{?saved}<O|A> guarda-redes {do R} adivinhou o lado e defendeu o penálti de {P}‹, {min}›.',
	'{?post}‹{min}, ›{P} atirou ao ferro uma grande penalidade a favor {do T}.',
	'{?post}O ferro salvou {o R}‹ {min}›: foi lá que acabou o penálti de {P}.',
	'{?post}{P} partiu para a bola e a bola partiu para o ferro. ‹{min}, ›penálti desperdiçado {pelo T}.',
	'{?post}Um penálti, um ferro e um suspiro de alívio {do R}: ‹{min}, ›{P} não marcou.',
	'Da marca dos onze metros, {P} atirou {destino}‹, {min}›, e {o T} [desperdiçou|desperdiçaram] a grande penalidade.',
	'‹{min}, ›{P} bateu {destino} uma grande penalidade a favor {do T}.',
	'O penálti {do T} saiu {destino}‹, {min}›. {P} nem precisou de guarda-redes para falhar.',
	'{P} falhou uma grande penalidade‹ {min}›, e {o T} [ficou|ficaram] a olhar para o marcador, que não se mexeu.',
	'‹{min}, ›{o T} [teve|tiveram] uma grande penalidade a favor, mas {P} não conseguiu convertê-la.',
	'Onze metros podem ser uma eternidade: ‹{min}, ›{P} falhou o penálti {do T}.',
	'{P} teve tudo para marcar‹ {min}›, da marca de grande penalidade, e não marcou.',
	'{o T} [desperdiçou|desperdiçaram] uma grande penalidade‹ {min}›.',
	'{?saved}<O|A> guarda-redes {do R} defendeu uma grande penalidade‹ {min}› e deixou {o T} de mãos vazias.',
	'{?post}‹{min}, ›uma grande penalidade a favor {do T} acabou no ferro.',
	'Penálti para {o T}‹, {min}›, e nem assim houve golo.',
	'Houve uma grande penalidade‹ {min}›, mas não houve golo.',
	'{?saved}‹{min}, ›{o T} [teve|tiveram] uma grande penalidade a favor e coube a {P} batê-la, mas <o|a> guarda-redes {do R} levou a melhor no duelo.',
	'{?saved}‹{min}, ›{o T} [entregou|entregaram] a {P} uma grande penalidade que parecia meio golo, mas {Q} encarregou-se de defender a outra metade.',
	'‹{min}, ›{P} teve à frente uma grande penalidade a favor {do T}, mas a bola saiu {destino} e o marcador não se mexeu.',
]

export const PENALTY_BY_VAR = [
	'O penálti tinha nascido das imagens do VAR.',
	'O VAR tinha dado uma ajuda na marcação do penálti.',
	'A grande penalidade só tinha sido assinalada depois de consultado o VAR.',
]

export const PENALTY_MISSED_AFTER = [
	'{?behindByOne}Era o empate, e ficou por fazer.',
	'{?behindByOne}O empate esteve a onze metros e lá ficou.',
	'{?behindByOne}Oportunidades destas não costumam mandar segunda via.',
	'{?level}Era a vantagem, e ficou pelo caminho.',
	'{?level}A vantagem esteve a onze metros de distância.',
	'{?level}O marcador ficou à espera de outra oportunidade.',
	'{?level}O empate agradeceu.{!nil}',
	'{?nil}O nulo agradeceu.',
	'{?ahead}Perdeu-se a hipótese de dilatar a vantagem.',
	'{?ahead}O golo da tranquilidade ficou adiado.',
	'{?far}Nem de penálti a diferença encurtava.',
]

/** P was sent off, T is left with {jogadores} ("dez jogadores", "nove jogadoras"). */
export const RED_CARD = [
	'{P} viu o cartão vermelho‹ {min}› e deixou {o T} com {jogadores} em campo.',
	'Vermelho para {P}‹, {min}›. {o T} [ficou|ficaram] {~T reduzido} a {jogadores}.',
	'O jogo mudou de figura‹ {min}›: {P} foi expuls<o|a> e {o T} [passou|passaram] a jogar com {dez}.',
	'Duche mais cedo para {P}, expuls<o|a>‹ {min}›. {o T}, a partir daí, com {jogadores}.',
	'‹{min}, ›o cartão vermelho a {P} baralhou as contas {do T}, {~T obrigado} a jogar com {dez}.',
	'{o T} [perdeu|perderam] {P}‹ {min}›, com cartão vermelho, e [ficou|ficaram] com {jogadores}.',
	'Expulsão {no T}: ‹{min}, ›{P} viu o vermelho e saiu mais cedo.',
	'{?firstRed}O cartão saiu vermelho e tinha o nome de {P}‹, {min}›. {o T} com menos um.',
	'{?second}Segundo amarelo, vermelho e porta da rua: {P} foi expuls<o|a>‹ {min}› e {o T} [ficou|ficaram] com {dez}.',
	'{?second}{P} viu o segundo amarelo‹ {min}› e deixou {o T} em inferioridade numérica.{!fewerR}{!evenMen}',
	'{?second}Dois amarelos fazem um vermelho, e a conta de {P} fechou-se‹ {min}›. {o T} com {jogadores}.',
	'{?second}Um amarelo ainda se perdoa; dois, não. {P} foi expuls<o|a>‹ {min}› e {o T} [ficou|ficaram] com {jogadores}.',
	'{o T} [ficou|ficaram] {~T reduzido} a {jogadores}‹ {min}›, com um cartão vermelho.',
	'‹{min}, ›cartão vermelho para {o T}, que [passou|passaram] a jogar com {dez}.',
	'Expulsão {no T}‹, {min}›. Restavam {jogadores}.',
	'‹{min}, ›<o árbitro|a equipa de arbitragem> mostrou um cartão vermelho.',
	'{P} viu o cartão vermelho‹ {min}› e saiu mais cedo.',
	'{arbitro} puxou do vermelho‹ {min}› e {P} deixou {o T} com {jogadores} em campo.',
	'‹{min}, ›{arbitro} mandou {P} para o balneário. {o T} [ficou|ficaram] com {jogadores}.',
	'‹{min}, ›{P} viu o cartão vermelho, e {o T} [teve|tiveram] de refazer as contas para jogar o que faltava com {jogadores}.',
	'{?second}{P} já tinha um cartão amarelo, viu o segundo‹ {min}› e foi mais cedo para o balneário, deixando {o T} com {jogadores}.',
]

/** Shown only after the pictures were seen. */
export const RED_CARD_BY_VAR = [
	'O cartão só saiu do bolso depois de vistas as imagens.',
	'A decisão chegou com a ajuda do VAR.',
	'Foi o VAR a chamar a atenção para o lance.',
]

export const RED_CARD_AFTER = [
	'{?ahead}{?fewer}A vantagem ia ter de ser guardada com menos gente.',
	'{?ahead}{?fewer}Defender o resultado passava a dar mais trabalho.',
	'{?ahead}{?fewer}O resultado pedia guarda reforçada, e os guardas passavam a ser menos.{!women}',
	'{?ahead}{?fewer}{o T} [ficava|ficavam] a ganhar no marcador e a perder na contagem de cabeças.',
	'{?behind}{?fewer}Quem já corria atrás do prejuízo passava a fazê-lo em desvantagem numérica.',
	'{?behind}{?fewer}A tarefa, que já era difícil, ganhou inclinação.',
	'{?behind}{?fewer}Recuperar com {dez} é outra conversa.',
	'{?behind}{?fewer}A perder e com menos gente: pior combinação, {o T} não [podia|podiam] pedir.',
	'{?behind}{?fewer}A montanha ficava mais alta para {o T}.',
	'{?behind}{?fewer}Às contas do marcador juntavam-se as do número de jogadores.{!women}',
	'{?level}{?fewer}O empate mantinha-se no marcador, mas não no número de jogadores.{!women}',
	'{?level}{?fewer}Convite aberto {ao R}.',
	'{?level}{?fewer}Faltava ver o que {o R} [R faria|fariam] com a vantagem numérica.',
	'{?level}{?fewer}O marcador continuava igual; o jogo, nem por isso.',
	'{?evenMen}Ficavam {dez} para cada lado.',
	'{?evenMen}Em número, voltava tudo a ficar equilibrado.',
]

/** An overturned decision about a goal that still counts can only have given it. */
type VarBank = Record<VarAbout, string[]>

export const VAR_CONFIRMED: VarBank = {
	goal: [
		'Ainda houve suspense‹ {min}›: o VAR foi conferir o lance e o golo {do T} valeu mesmo.',
		'O VAR passou o golo {do T} a pente fino e não encontrou nada a apontar.',
		'Vistas e revistas as imagens, o golo {do T} foi validado.',
		'O golo {do T} ainda teve de esperar pelo carimbo do VAR. Chegou.',
		'Confirmação do VAR: o golo {do T} contava.',
		'O VAR foi ver e disse que sim: golo validado.',
	],
	penalty: [
		'O VAR confirmou a grande penalidade a favor {do T}.',
		'Conferidas as imagens, manteve-se o penálti para {o T}.',
		'Houve consulta ao VAR, mas a decisão não mudou: grande penalidade para {o T}.',
		'O VAR não viu motivos para voltar atrás, e o penálti ficou de pé.',
		'A grande penalidade passou no exame do VAR.',
	],
	redCard: [
		'O VAR confirmou o cartão vermelho.',
		'Revistas as imagens, a expulsão manteve-se.',
		'Nem o VAR salvou o jogador expulso: vermelho confirmado.{!women}',
		'O vermelho passou no exame do VAR e a decisão ficou de pé.',
	],
	penaltyAlone: [],
	disallowedGoal: [
		'O VAR confirmou que o golo não valia.',
		'A anulação do golo recebeu o carimbo do VAR.',
		'Revistas as imagens, a decisão manteve-se: não havia golo.',
		'O VAR assinou por baixo, e o golo ficou mesmo anulado.',
	],
	other: [
		'O VAR analisou um lance‹ {min}› e confirmou a decisão de campo.',
		'‹{min}, ›houve consulta ao VAR, mas a decisão ficou como estava.',
		'O jogo esperou pelo VAR‹ {min}›, e o VAR deu razão <ao árbitro|à equipa de arbitragem>.',
		'O VAR reviu um lance‹ {min}›, e nada mudou: decisão confirmada.',
		'‹{min}, ›o VAR foi rever um lance e não encontrou razões para mexer.',
	],
}

export const VAR_OVERTURNED: VarBank = {
	goal: [
		'O golo {do T} só valeu depois de o VAR rever a decisão de campo.',
		'A palavra final foi do VAR, e o golo {do T} contou mesmo.',
		'Foi preciso rever as imagens para o golo {do T} contar.',
	],
	penalty: [
		'O VAR tirou {ao T}‹, {min},› uma grande penalidade que já estava marcada.',
		'{o T} ainda [teve|tiveram] uma grande penalidade a favor‹, {min}›, mas o VAR fez voltar tudo atrás.',
		'Houve penálti para {o T}‹, {min}›, e deixou de haver: o VAR reverteu a decisão.',
		'Penálti marcado, penálti desmarcado. ‹{min}, ›o VAR tirou a grande penalidade {ao T}.',
		'<O árbitro|A equipa de arbitragem> apontou para a marca dos onze metros‹ {min}›, mas as imagens trocaram as voltas {ao T}: sem penálti.',
		'‹{min}, ›o VAR desfez uma grande penalidade a favor {do T}.',
	],
	redCard: [
		'O VAR fez recuar a decisão: afinal, não era caso para vermelho.',
		'O cartão vermelho voltou ao bolso, depois de revistas as imagens.',
		'A expulsão não resistiu ao VAR, e a decisão foi revertida.',
	],
	penaltyAlone: [
		'{o T} ainda [teve|tiveram] uma grande penalidade a favor‹, {min}›, mas a decisão foi revertida.',
		'Houve penálti para {o T}‹, {min}›, e deixou de haver: <o árbitro|a equipa de arbitragem> voltou atrás.',
		'‹{min}, ›uma grande penalidade a favor {do T} foi assinalada e, logo a seguir, desfeita.',
	],
	disallowedGoal: [
		'A palavra final foi do VAR: golo anulado.',
		'Foi o VAR a ditar a anulação do golo.',
		'A decisão veio das imagens, e o golo ficou sem efeito.',
	],
	other: [
		'O VAR entrou em cena‹ {min}› e fez reverter uma decisão <do árbitro|da equipa de arbitragem>.',
		'‹{min}, ›o ecrã falou mais alto: uma decisão de campo foi revertida com a ajuda do VAR.',
		'Uma decisão de campo não resistiu às imagens do VAR‹, {min}›.',
		'‹{min}, ›o jogo parou, o VAR viu o lance e a decisão de campo mudou.',
		'Houve emenda‹ {min}›: revistas as imagens, <o árbitro|a equipa de arbitragem> voltou atrás numa decisão.',
		'O que estava decidido em campo deixou de estar‹ {min}›, por indicação do VAR.',
	],
}
