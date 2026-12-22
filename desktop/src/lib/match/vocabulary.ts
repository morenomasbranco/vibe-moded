/**
 * Added: the words of a football commentary that are not names. A speech engine writes the first word
 * of a line with a capital and hears "Quenda" as "quando": a word in this list is never taken for a
 * player, however close it sounds. Lower case, without accents.
 */

const words = (text: string) => text.split(/\s+/).filter(Boolean)

/** Ordinary words, most of them often heard at the start of a sentence or close to a player's name. */
export const COMMON = new Set(
	words(`
	a abre abriu acaba acabou acaso acerta acertou acho acima acredito acrescimo adepto adeptos adversaria adversario afasta
	afastou afinal agarra agarrou agora ah ai ainda ajuda ajudou ala alas alem algo alguem algum alguma algumas alguns ali
	aliviou alivia alteracao alteracoes alto alta alvo amarelado amarelo amarelos amigo amigos anda andamento ano anos antes
	antigo anula anulado ao aos aparece apareceu apelido apenas aperta apesar apita apitou apito apoio aponta apontou apos
	aproveita aproveitou aquela aquelas aquele aqueles aqui aquilo ar arbitragem arbitro area arranca arrancada arrancou arrisca
	arriscou as assim assinala assinalada assinalado assinalou assiste assistencia assistencias assistente assistentes assistiu
	ataca atacante atacantes atacou ataque ataques ate atencao atira atirou atraso atras atrasa atrasou autogolo auto avanca
	avancado avancados avancou avanco azar azul azuis
	baixa baixo baliza balizas balneario balnearios balon banco bancada bancadas bandeirola barra barreira barulho basta bastante
	bate bateu batido beija beijou belissima belissimo belo bela bem bicicleta bisa bis bloco bloqueado bloqueia bloqueio boa boas
	bola bolas bom bonito bonita bons braco bracos branco brancos brilhante bruta bruto busca
	cabeca cabeceamento cabeceia cabeceou cada cai caido caiu calcanhar calma camisola camisolas campeao campeoes campeonato campo
	canto cantos capitao capitaes capitulo cara carga carrega carregou carreira carreiras carrinho carta cartao cartoes casa casas
	caso central centrais centro centra centrou centrocampista cerca certo certa chama chamado chamou chance chapeu chega chegamos
	chegar chegou cheio cheia choca choque chuta chutou chuto chuva cima classe classico claro clara clube clubes cobra cobranca
	coisa coisas colega colegas coloca colocado colocou com combina combinacao combinou combinam combinacoes comeca comecam comecar
	comecou comeco como competicao completa complicado complicada compensacao condicoes conduz confirma confirmado confirmou
	confusao conjunto conquista conquistou consegue conseguiu contra controla controlo convem corpo corre correu corta
	corte cortou costa costas creio cria criou cruza cruzado cruzamento cruzamentos cruzou cuidado curioso curto curta
	da dai dali danca dao daqui das data de debaixo decisao decisivo decorre decorrem deixa deixou dela delas dele deles demora
	dentro depois depressa derbi derby derruba derrubado derrubou desce desculpa desde desempate desenha desequilibra desmarca
	desmarcacao desmarcado desmarcou despacha desperdica desperdicada desperdicou despeja desta destaque deste desvia desviado
	desviou desvio deu devagar devia devolve dez dia dias dificil diga digo direita direito direto disparo dispara disparou disputa
	disse distancia diz dizer do dois domina domingo dominio dono dor dores dos drible duas dupla dura duro durante
	duelo e ei eis ela elas ele eles eliminatoria em emocao empata empatada empatado empatam empate empato remati remato romato arremato rumate empatou encaixa encaixou
	encontra encontro encosta encostou enche enfim enorme enquanto entao entendimento entra entrada entradas entram entrar entre
	entrega entregou entrou entusiasmo enviou envia epoca equipa equipas era eram erro erros esforca escanteio escapa escapou esforco
	espaco espacos especial espera espetacular espetaculo espetadores espectadores esquerda esquerdo essa essas esse esses esta
	estadio estado estamos estao estar estava estavam este esteve estes estica esticou estou estrada estrategia eu evita evitou
	exatamente excelente expulsa expulsao expulso extremo extremos extraordinaria extraordinario extra
	faca facil falha falhado falhou fala falamos falta faltam faltas falou fantastica fantastico favor faz fazem fazer fecha fechou
	feito feita feliz ferro ferros festa festeja fez fica ficam ficou fim final finais finaliza finalizacao finalizou finalmente
	finta fintou fixa flanco foi folego foram fora forca forte fraco frente fria frio frontal fuga fundo futebol
	ganha ganhou gesto gira girou golaco golao golo golos gol goleador goleada goleiro gosto grande grandes grandioso gritos grita
	grupo guarda halito
	ha heroi historia historico hoje homem homens hora horas houve humidade
	ia ideia igual igualdade imagem imagens imediatamente impede impediu importante impressionante inaugura incomoda incrivel
	infelizmente inicio iniciativa insiste insistiu insistencia inteligente intenso intencao interior intercecao interceta intervalo
	isola isolado isolou isso isto
	ja jamais janeiro jogada jogadas jogador jogadores jogam jogar jogo jogos jogou joga jornada jovem jovens juiz julgo junto justo
	la lado lados lance lances lanca lancado lancamento lancou largo largou lateral laterais leao legal lei leitura lembro lento leva
	levanta levantou levou lesao lesionado liberta libertou lider lideranca liga ligeiro limite lindo linda linha linhas livre livres
	longa longe longo logo lugar luta lutou luz
	madrugador magnifica magnifico maior maioria mais mal malha malhas mandou manda mantem mao maos maravilha maravilhoso marca
	marcacao marcador marcada marcado marcam marcou margem mas mata matou mau ma maxima maximo mede medico medica medicos medio medios
	meia meio melhor melhores menos merece mestre mete meteu metro metros meu mexe mexida mexidas minha mil minuto minutos mister
	momento momentos monumental morto mostra mostrado mostrou movimento mudanca muda mudou muita muitas muito muitos mundo
	na nada nao naquela naquele nas neste nesta nega negou nem nenhum nenhuma nervoso nervos nesse nessa neve ninguem no nobre
	noite nome normal nos nossa nossas nosso nossos nota nova novamente nove novo novos nulo num numa numero nunca
	o obriga obrigado obrigada obrigou obvio ocasiao ocasioes ofensiva oferece ofereceu oficial oh ola olha olhar olhe olhem olhou
	ombro onde ontem onze opcao oportunidade oportunidades ordem organiza os otima otimo ou outra outras outro outros ouve ouvem
	paciencia para parabens parada parado parece pareceu parou parte partida partiu passa passador passagem passam passe passes passou
	pe pede pediu pedem pega pegou peito pela pelas pelo pelos penalti penaltis penalidade penalidades pena pensa pensou perante
	perde perdeu perdida perfeita perfeito perigo perigosa perigoso perna pernas perto pes pesado pica picou pior placa plantel plano
	pleno pode podem podia poe pois ponta pontape pontapes ponto pontos por porque porta portanto portugues portuguesa portugueses pos
	posicao posse poste postes potente pouca pouco poucos praticamente precisa precisam prepara preparado preparou presidente
	pressao pressiona pressionou primeira primeiras primeiro primeiros principio problema problemas procura procurou profundidade
	prolongamento pronto prossegue protege protesta protestam protestos proxima proximo publico puxa puxou
	quadro qual qualidade quando quanto quantos quarta quarto quase quatro que quebra queda quem quer quero querem queixa queixas
	quinta quinto quis
	rapida rapido rapidamente raso rasteira rasteiro reage recarga recebe recebeu recebido recorde recupera recuperacao recuperou
	recua recuou rede redes reduz regressa regresso regularmente relva relvado remata remate remates rematou rende repara reparem
	repare repeticao repito reposicao resolve resolveu resposta responde respondeu resto resultado retira reviravolta risco rouba
	roubou roda rodou rola rompe rumo
	sabe sabemos saca sacou sai saem saida saidas saiu sao salta saltou salva salvou se sabado seca segue seguem segura segurou seguida
	seguinte segunda segundo segundos seguro seis selecao sem sempre senhor senhoras senhores ser sera seria seu seus sete sexta serve
	serviu servico sim simples simula simulacao sinal situacao so sob sobe sobra sobre sobretudo sobrou sofre sofreu sofrida
	solta soltou sorte sou sozinho substituicao substituicoes sua suas sul superior surge surgiu surpresa
	tabela tal talento talvez tambem tanta tantas tanto tao taca tem temos tempo tenta tentam tentativa tentou tenho ter terca terceira
	terceiro termina terminou terreno teu teve tira tirou tiro titular titulares toca tocou toda todas todo todos toma tomou toque total
	trabalho trabalha trabalhou transicao tranquilo tras trava trave travou trajetoria treinador treme tremendo tremenda tres
	trio troca trocas trocou tudo turno
	ui ultima ultimas ultimo ultimos um uma umas uns urgente
	vai valeu vale valeram vamos vantagem vao varias varios ve vem veio veja vejam velocidade vence venceu vencer ver verdade vermelho
	vermelhos vez vezes vi viram vira virou visita visitante visitantes vista vitoria viva vive vou volta voltam voltou voo volei vontade
	voz vulto
	zero zona
	fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro
	defende defendeu defesa defesas defensiva defensivo defensor defensores atua desarma desarme desarmou dribla driblou
	intervencao intervem estirada estirou voa voou encaixe recolhe recolhido ambiente tarde ouvintes telespectadores
	benvindos benvindo reportagem reporter antena radio renascenca televisao canal sport tv
	emissao estudio comentario comentador comentadores relato relatador publicidade pausa apresentado apresenta patrocinado oferta
	supertaca champions europa mundial europeu euro nacoes conferencia playoff eliminado apurado apurados eliminados
	rosto avancar avancam recuam sobem descem trocam circula circulam circulacao construcao constroi tentar conseguir conseguem
	resumo silencio festa alegria tristeza emocao drama delirio loucura espetaculo surpresas noticia noticias informacao informacoes
	estatistica estatisticas numeros duvida duvidas confusao tensao polemica justica injustica jogada jogadas combinacao desmarcacao
	desmarcacoes entrega dedicacao vontade garra raca cansaco desgaste chuva vento frio calor sol relvados intensidade velocidade
	bancos suplentes titulares convocados claque claques cantico canticos aplausos assobios vaias apupos bandeiras hino hinos minutos
	instantes segundos momento momentos altura final finais inicio meio metade quartos oitavos eliminatorias sorteio adversarios
	pressing marcacao marcacoes contragolpe contraataque contraataques reposicoes ressalto ressaltos carambola insistencia persistencia
	tarefa trabalho mudanca mudancas ajuste ajustes estreia estreias regressos ausencia ausencias baixas lesoes lesao castigo castigos
	excecional sensacional notavel soberbo soberba magistral genial irrepreensivel exemplar mau ma maus mas pessimo pessima horrivel
	feio feia forte fortes fraco fraca lento lenta longe largo larga curto curta comprido comprida fresco fresca duro dura duras duros
	claramente finalmente curiosamente felizmente infelizmente naturalmente obviamente certamente provavelmente possivelmente
	quarenta cinquenta sessenta setenta oitenta noventa cem mil duzentos trezentos boavontade aviso avisos conversa conversas
	acontece aconteceu vamos vejam veja reparem repare escutem escute oicam oica fiquem fique sigam siga imaginem imagine digam diga
	exatamente precisamente justamente efetivamente realmente sinceramente francamente evidentemente
	penetra penetrou acelera acelerou trabalhada tentado parar cartolina disciplina disciplinar admoestado advertido advertencia
	entretanto var video videoarbitro videoarbitragem monitor revisao analise protocolo
	`),
)

/** Verbs of a commentary: any form of theirs may open a sentence, with a capital that means nothing. */
const STEMS = {
	ar: new Set(
		words(
			'abandon acab aceler acert acompanh acord acredit adiant admir afast agarr aguard ajud alarg aliment alter ameac ampli analis anim anul apanh apert apit apont apost apresent aproveit arranc arranj arrisc assin assinal assust atac atir atras atrapalh aument avanc avis baix balanc bat bisc bloque busc cabece caminh carreg castig celebr cham cheg cheir chut cobr coloc comand comec coment complet complic concentr confirm consult continu control convers cort cri critic cruz cuid dedic deix demor derrot derrub desenh desmarc despach desperdic desvi dispar disput domin dribl elimin empat empurr encaix encontr encost engan ensai entr entreg envi escap esforc esgot esper estic estud evit execut explic explor falh falt fech festej fic finaliz fur ganh gast grit gui hesit igual imagin impression inaugur inici insist intercet inund isol jog julg junt lament lanc larg lembr lev levant libert lig limp livr lut mand marc melhor met mistur mont mostr mud neg not obrig observ olh organiz par pass peg pens perdo pis precis prepar pression procur protest provoc pux quebr queix reaj realiz reclam record recuper recus reforc refresc reform regress reiter remat repar repouc respeit respir result retir rod roub sac salt salv segur sent sobr solt som sust sustent tap tent termin tir toc tom torn trabalh trav trein troc ultrapass us valoriz vir vis volt',
		),
	),
	er: new Set(
		words(
			'abr acontec agradec aparec aprend assist atend bat combat comet conhec consegu conclu corr corrig cresc decid defend depend descobr dev divid ergu escolh escrev esquec exig fer foge fug garant imped insist interromp mant merec met mex ocorr oferec ouv part ped perceb perd permit pertenc prefer pretend produz promet pun reag receb reconhec recorr reduz repet resist resolv respond romp sa segu serv sofr sub sugest suced surg surpreend tem traz venc vend vest vir viv',
		),
	),
}
const ENDINGS = {
	ar: new Set(words('a am ar ou aram aria ariam ava avam ando ado ada ados adas e ei em amos asse assem aste arem')),
	er: new Set(words('e em er ir eu iu eram iram eria iria ia iam endo indo ido ida idos idas a am emos imos esse isse i')),
}

export function isVerb(word: string) {
	for (let length = 1; length <= 5 && word.length - length >= 2; length += 1) {
		const [stem, ending] = [word.slice(0, -length), word.slice(-length)]
		if (ENDINGS.er.has(ending) && STEMS.er.has(stem)) return true
		// "marca", "marque"; "liga", "ligue".
		if (ENDINGS.ar.has(ending) && (STEMS.ar.has(stem) || STEMS.ar.has(stem.replace(/qu$/, 'c').replace(/gu$/, 'g')))) return true
	}
	return false
}

/** What someone who is not playing is called; the name after it is not a player's. */
export const NOT_PLAYING = new Set(
	words(
		'arbitro arbitra juiz juiza treinador treinadora tecnico tecnica mister selecionador presidente comentador comentadora reporter jornalista professor professora locutor diretor fiscal liner videoarbitro massagista fisioterapeuta doutor doutora companheiro camarada delegado empresario realizador',
	),
)

/** Small words inside a name: "Bernardo da Silva", "Virgil van Dijk". */
export const PARTICLES = new Set(words('de da do dos das di del della van von der den ter ten el al la le bin ben'))

/** Capitalised words that are neither a player nor a team. */
export const PROPER = new Set(
	words(`
	liga taca champions league europa conference supertaca mundial euro campeonato betclic allianz nos placard uefa fifa fpf lpfp
	portugal lisboa porto coimbra algarve madeira acores minho gaia matosinhos espanha franca inglaterra italia alemanha brasil argentina
	uruguai grecia dinamarca suecia noruega holanda belgica turquia ucrania servia croacia polonia marrocos argelia angola mocambique
	janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro natal pascoa deus nossa
	antena renascenca tsf rtp sic tvi observador rr sport tv eleven dazn canal bola record jogo facebook instagram twitter youtube
	estadio arena bernabeu wembley maracana nou camp
	portugues portuguesa portugueses brasileiro brasileiros espanhol espanhois argentino argentinos grego gregos sueco suecos frances
	franceses ingles ingleses italiano italianos alemao alemaes dinamarques noruegues uruguaio uruguaios croata servio turco turcos
	ucraniano holandes belga colombiano colombianos marroquino angolano mocambicano
	norte sul leste oeste topo
	`),
)

/** Grounds that are known by one word, and the team that plays there. */
export const GROUNDS: Record<string, string> = {
	luz: 'Benfica',
	alvalade: 'Sporting',
	dragao: 'FC Porto',
	bessa: 'Boavista',
	bonfim: 'Vitória de Setúbal',
	restelo: 'Belenenses',
	fontelo: 'Académico de Viseu',
	pedreira: 'SC Braga',
}
