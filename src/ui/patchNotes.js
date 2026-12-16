// Texto da tela PATCH NOTES do menu inicial: as novidades da versão 3 no topo e o histórico anterior embaixo.
// Cada seção tem um título e uma lista de itens; a tela quebra as linhas e rola com a roda do mouse.
// A fonte desenha os acentos das minúsculas; nas maiúsculas fica só a letra (art/font.js).

export const PATCH_NOTES = [
  {
    title: 'SEIS MAPAS DA SEGUNDA GUERRA',
    items: [
      'EL ALAMEIN (longa distância): retas enormes em campo aberto. Os tanques destruídos seguram tiro, a tempestade de areia obriga a brigar de perto e a artilharia cai onde aparece o círculo vermelho.',
      'BOCAGE DA NORMANDIA (curta distância e armadilhas): estrada estreita do começo ao fim, entre cercas vivas altas que seguram tiro e escondem as curvas.',
      'REPRESA DO RUHR (equilibrado): a crista da barragem é uma reta exposta, com bombas caindo; as galerias são estreitas e escuras; e a encosta tem curvas abertas, para a média distância.',
      'PRAIA DO DIA D (média distância): a fumaça do desembarque cobre quase a volta toda e só deixa ver até uns 80 m. A areia larga dá espaço para desviar de armadilha, e a artilharia cai no círculo vermelho.',
      'STALINGRADO (curta distância e armadilhas): ruas estreitas na neve, com nevasca, fachadas que tombam e a fábrica escura. Em um trecho a rua se divide em duas, e só um lado tem turbo.',
      'ILHA DO PACIFICO (equilibrado): pista de pouso reta, em que caças metralham a faixa marcada no chão; selva fechada para brigar de perto; e encosta com chuva para a média distância.',
    ],
  },
  {
    title: 'SEU CARRO EM QUALQUER LUGAR',
    items: [
      'O servidor guarda o carro, a arma, as peças, as melhorias, o bagageiro, a oficina e os carros salvos de cada nome.',
      'Entre em outro computador com o mesmo nome e tudo volta sozinho. Se o servidor já tem dados do seu nome, eles valem no lugar dos do navegador.',
      'Com o nome padrão (Piloto) nada é guardado: escolha um nome seu.',
    ],
  },
  {
    title: 'DESMARCAR O PRONTO',
    items: [
      'No multiplayer, quem já deu PRONTO na garagem ou no pódio, ou OK na escolha de armas, pode voltar atrás: clique em DESMARCAR, no mesmo botão. O tempo da garagem continua correndo.',
    ],
  },
  {
    title: 'ZERAR CARRO',
    items: [
      'Novo botão ZERAR CARRO na garagem (fora da partida): tira as peças do carro e da arma, zera as melhorias e volta para a arma base. Pede um segundo clique para confirmar.',
      'O bagageiro e o visual do carro não mudam.',
    ],
  },
  {
    title: 'PECAS DO CARRO: NOVAS BUILDS',
    items: [
      'Saíram 26 peças que quase ninguém usava: serra, carga estática, placas de flanco e balística, carga reativa, marcador, ladrão de nitro, sanguessuga, cravejados, drift carregado, pneus de aço, impulso de drift, vidros carniceiro e retrovisor, pêndulo, contrapeso, direção hidráulica, chassi pesado, suspensão ativa, esteira, combustão viva, injeção, nitro de combate, conversor, parasita e regeneração.',
      'Quem tinha uma delas volta para a peça de fábrica.',
      'Para-choque: LAMINA DE VACUO (+15% de dano de tiro dentro do vácuo) e SUCATA (cada abate recarrega 40% do pente da reserva).',
      'Pneus: CINETICOS (derrapando recarrega 12% do nitro por segundo) e CACADA (vácuo mais longo, nitro +8% e +10% de bala na curta).',
      'Vidros: MIRA (+18% de dano acima de 80 m, -10% abaixo de 50 m) e DUELO (o contrário).',
      'Suspensão: CURSO LONGO (-12% de bala acima de 50 m) e GIROSCOPIO (+15% de dano de tiro derrapando).',
      'Escapamento: DESCARGA DE PENTE (fechar o nitro recarrega 30% do pente da reserva) e SOBREALIMENTACAO (nitro gasta 20% menos).',
      'Para-choque: ESPELHO DE CACADA (+20% de dano de tiro em quem está atrás de você a menos de 40 m).',
      'Pneus: ARRANCADA (ao sair de um drift, velocidade de nitro sem gastar, pelo tempo do drift, até 1,2 s).',
      'Vidro: ALVO MARCADO (carro que cai numa armadilha sua fica marcado por 6 s: +25% de dano de tiro nele).',
      'Suspensão: FREIO DE EMBOSCADA (quem te ultrapassa a menos de 40 m fica marcado por 4 s: +25% de dano de tiro nele; nitro -8%).',
      'Escapamento: BOTE (primeiros 1,5 s de nitro com +40% de aceleração; o nitro gasta 25% mais).',
      'Núcleos: ARMADILHEIRO (cada armadilha solta recarrega 1 tiro da reserva) e CORPO A CORPO (com rival a menos de 30 m: -15% de bala recebida e +12% de dano; sem ninguém perto: -10% de dano).',
      'Núcleo: EMBOSCADOR (carro que cai numa armadilha sua dá 12% de nitro e 6 de vida, no máximo a cada 4 s) e CARRASCO (+15% de dano de tiro em quem tem menos de 25% de vida, -8% de dano nos demais).',
    ],
  },
  {
    title: 'ARSENAL DA SEGUNDA GUERRA',
    items: [
      'As 11 armas antigas saíram e entraram 15 da Segunda Guerra, três por classe. Cada uma tem desenho, mecanismo e recarga próprios.',
      'ESCOPETAS: Winchester M1897, Lupara e Browning Auto-5. RAJADA: PPSh-41, Thompson M1A1 e MG42. PESADAS: Colt M1911, Webley Mk VI e Luger P08.',
      'FUZIS: StG 44, M1 Garand e M1 Carbine. Custam mais de propósito. PRECISÃO: Kar98k, Mosin-Nagant e Gewehr 43 (a Kar98k e a Gewehr têm luneta).',
      'Escopetas: dano cheio até 50 m; depois cai para 75%, 50% e 25% a cada 10 m, e some a partir de 80 m.',
      'Quem tinha uma arma antiga equipada ou salva recebe a mais parecida. As peças e as cores das armas antigas não passam para as novas.',
      'Todo carro tem 470 de vida. A melhoria de VIDA saiu da garagem e o orçamento caiu de R$ 1495 para R$ 1115.',
      'O tiro no capô não causa mais dano extra.',
      'Peças de arma novas: LUVA TERMICA (escopetas: o fogo em você dura metade), INCENDIARIA (pesadas: o alvo queima por 1,5 s), TIRO CALMO (precisão: +15% depois de 2 s sem atirar) e PLACA DE RECARGA (precisão: -25% de dano recebido enquanto recarrega).',
      'Saíram ALCA DE COMBATE, MARCADORA, BIPE e BIPE BLINDADO. A CAIXA BLINDADA não serve na MG42.',
      'Peças mais fracas: CORROSIVA +2% por acerto (era 4%), GATILHO AQUECIDO até -10% (era 15%), SERRADO DE MAO +12% (era 20%) e CARGA PESADA +10% (era 15%). PUNHO DE FOCO mais forte: +10% por segundo (era 5%).',
      'Luneta (Kar98k e Gewehr 43): a mira balança cerca de 30% menos e o coice do tiro mexe 35% menos nela.',
      'A distância LONGA agora começa em 80 m (era 105 m), para as peças de arma e de carro.',
    ],
  },
  {
    title: 'PRECOS DOS ITENS',
    items: [
      'Itens pouco usados ficaram mais baratos: tinta 40 > 10, fumaça 50 > 30, barreira 60 > 40, arpão 60 > 45, lança-redes 95 > 75, mina 135 > 100, camuflagem 120 > 90 e escudo 90 > 75.',
      'Espinhos, óleo, dinamite e EMP continuam com o mesmo preço.',
    ],
  },
  {
    title: 'ABATES QUALIFICADOS',
    items: [
      'Nova linha na aba COMBATE: abates qualificados. Abater quem está bem colocado na season vale mais do que abater quem está no fim.',
      'Cada abate pesa de 0,5 (nota 0) a 1,5 (nota 100) pela nota da vítima na season, no momento em que a corrida é gravada. A nota média pesa 1.',
      'A nota da vítima só conta depois de 10 partidas dela na season; antes disso o abate vale 1. Só entram partidas rankeadas.',
    ],
  },
  {
    title: 'MODO COLISEU',
    items: [
      'Novo modo de combate no multiplayer: na hora de criar a sala, escolha CORRIDA NORMAL ou ARENA COLISEU.',
      'A arena é um círculo de areia cercado pelo Coliseu. Todos usam o carro de fábrica, sem peças, itens nem melhorias: só a arma.',
      'O admin ajusta as vidas de cada um, os abates para vencer, a munição por vida e o tempo do combate.',
      'Quem fica sem vidas assiste até o fim. O Coliseu não conta para o ranking.',
    ],
  },
  {
    title: 'MAIS DINHEIRO NA GARAGEM',
    items: [
      'O orçamento subiu de R$ 1350 para R$ 1495. Os preços não mudaram.',
    ],
  },
  {
    title: 'O MELHOR DE CADA MAPA',
    items: [
      'Na largada aparece quem tem mais vitórias naquele mapa e quem tem a maior % de vitória nele (a partir de 3 corridas no mapa). Empatados aparecem juntos.',
    ],
  },
  {
    title: 'TÍTULOS E LIVRO DOS RECORDES',
    items: [
      'Sete títulos por season, cada um com um único dono: The Chosen One, MVP, Serial Killer, Die Hard, Hitman, Jigsaw, Indestructible e Sniper. Aparecem na sala, no TAB durante a corrida, no pódio e nas estatísticas.',
      'O MVP é o melhor jogador geral da season, a partir de 30 corridas: corrida pesa 40% (desempenho e vitórias) e o resto é combate e jogo de apoio (abates qualificados, abates por morte, mira, armadilhas, liderança e defesa).',
      'Quem tem mais de um escolhe qual mostrar: nas suas estatísticas, clique no título.',
      'O seletor de período (season, geral e, no RANKING, semana) agora fica na barra de baixo de todas as abas do ranking: histórico, estatísticas, campeões e títulos seguem a season escolhida.',
      'Sete recordes novos, já calculados com o histórico das seasons: desempenho de MVP, abates, abates por morte, mira, vitórias e tempo na frente numa season (as taxas a partir de 30 corridas) e vitórias numa só partida.',
      'Quando alguém quebra um recorde numa partida rankeada, aparece um aviso para toda a sala no fim da corrida: o recorde, quem bateu, a marca nova e o dono antigo com a marca dele.',
      'Nova aba RECORDES no ranking: os donos dos títulos e os recordes do jogo, como o drift mais longo, o maior voo e a vitória por um fio.',
    ],
  },
  {
    title: 'ITENS DE CAMPEÃO',
    items: [
      'Quem vence uma season ganha a coroa comemorativa e a faixa lateral dela. Cada season tem as suas. Ficam na aba CAMPEÃO da garagem, que só aparece para campeões.',
      'A coroa do líder da season agora é automática. Enquanto você lidera, ela cobre a comemorativa. A aura saiu do jogo.',
    ],
  },
  {
    title: 'PARQUE DE DIVERSOES REFORMADO',
    items: [
      'Agora são quatro rodas-gigantes atravessando a pista, cada uma girando num ritmo.',
      'Montanha-russa: um trecho longo de curvas em que o chão é o trilho, subindo e descendo sem parar, sem beirada e com carrinhos andando nele. Quem cai volta ao começo do pedaço em que estava.',
      'Labirinto de cerca viva: a pista se divide em duas faixas por uma sebe alta, que também segura tiro. Só uma das faixas tem turbo.',
      'Palhaços na pista: uns atravessam gingando, outros ficam parados fazendo malabares.',
      'Mais parque em volta da pista: quiosques de comida, bilheterias, vendedores de balão, bancos, pavilhões de bate-bate, escorregadores em espiral, chapéus mexicanos e barcos vikings.',
    ],
  },
  {
    title: 'CTI RACERS 3: VISUAL NOVO',
    items: [
      'Menus de cara nova, no estilo grid de largada: preto, amarelo-limão e vermelho.',
      'Menu inicial com capa, título e logo novos. O seu carro gira no centro da capa.',
      'O botão SAIR saiu do menu inicial.',
    ],
  },
  {
    title: 'GARAGEM REFEITA',
    items: [
      'Uma categoria por vez, nas abas de baixo: CARRO, VISUAL, PEÇAS, CABINE, ARMA e ITENS. As partes ficam à esquerda e o nome do que está escolhido fica sempre à vista.',
      'À direita ficam o saldo, os atalhos (MEUS CARROS, FICHA DO CARRO, OFICINA e MENU) e barras de VIDA, NITRO, DANO e CADÊNCIA.',
      'Os AJUSTES entre as corridas usam a mesma tela, só com PEÇAS, ARMA e ITENS.',
    ],
  },
  {
    title: '12 CARROS DE CINEMA E DESENHO',
    items: [
      'Carrocerias novas: Mach 5, Batmóvel 89, Batmóvel 66, Interceptor, Fusca 53, DeLorean, DB5, 308 GTS, Hot Rod 32, Testarossa, Supra e McQueen.',
      'Cada um vem de fábrica como o original, e depois dá para trocar qualquer peça. Ao voltar para uma carroceria comum, o seu visual anterior volta junto.',
      'Mach 5 e Batmóvel 66 não têm teto: por dentro a cabine também é aberta, sem colunas nem janelas.',
    ],
  },
  {
    title: 'MAIS PEÇAS DE VISUAL',
    items: [
      'Três partes novas: FRENTE (turbina ou rosto de desenho), LATERAL (escapes) e PERSIANA no vidro de trás.',
      'Mais pinturas, acabamentos, adesivos, números, frisos, aerofólios, capôs e enfeites de teto.',
      'Os bots trocam de carro a cada corrida.',
    ],
  },
  {
    title: 'CABINE',
    items: [
      'Interior redesenhado, com volante maior.',
      'Os dois mostradores ficam juntos atrás do volante, com os km/h num visor no meio.',
      'Olhar para trás: tecla Q (no celular, o botão ATRAS) ou levando o mouse todo para a esquerda, que põe a cabeça para fora da janela.',
    ],
  },
  {
    title: 'VOTAÇÃO E PÓDIO',
    items: [
      'A votação virou um mapa de percurso em papel: as corridas já feitas ficam para trás, as estradas azuis são as opções de agora e as próximas aparecem fechadas.',
      'Pódio novo: os três primeiros com os carros em cima dos degraus, e do 4º ao 8º em cartões com a miniatura de cada carro.',
    ],
  },
  {
    title: 'MINA DE CARVÃO',
    items: ['As paredes dos dois túneis da bifurcação agora seguram o carro: não dá mais para atravessar a rocha nem cair no poço por dentro dela.'],
  },
  {
    title: 'ITENS',
    items: [
      'BARREIRA INFLÁVEL bem maior: agora fecha metade da pista.',
      'FUMAÇA mais larga: a nuvem passou de 13 para 20 metros, atravessa a pista e fica 12 segundos (antes 9).',
    ],
  },
  {
    title: 'ABATES DÃO ITENS',
    items: [
      'Além de munição, nitro e extintor, cada abate agora dá um item do bagageiro, mesmo que você não o tenha levado.',
      'Os pontos do abate decidem a força do item (sequência, pancada, no ar, às cegas e armadilha somam) e a distância até o líder decide o tipo.',
      'Na frente vêm itens para atrapalhar quem está atrás; lá atrás, itens que acertam quem está na frente ou protegem você.',
      'Sem ninguém atrás não vem item de largar na pista. Com o Pacto de Sangue não vem item de defesa, e item no limite não se repete.',
    ],
  },
  {
    title: 'ANTES DA VERSÃO 3',
    items: [],
  },
  {
    title: 'NOVO MAPA: ALPES',
    items: [
      'Corrida lá no alto: a estrada de terra vai pelas cristas, bem acima de um mar de nuvens, com o chão despencando dos dois lados e picos nevados gigantes em volta. Nada de asfalto nem faixa pintada.',
      'A volta tem uma subida longa até o cume, e no cume um salto sobre o precipício entre dois picos. Venha embalado: a placa de turbo antes da rampa ajuda.',
      'Logo depois vem a serpentina: curvas de 180 graus uma atras da outra, descendo a encosta. Freie antes de cada uma.',
      'Túneis atravessam picos por dentro, e no desfiladeiro há paredão de um lado e abismo do outro, sem muro.',
      'Pedras rolam das encostas (na serpentina, do lado de cima) e bodes descem a montanha e cruzam a estrada.',
    ],
  },
  {
    title: 'NOVO MAPA: MINA DE CARVAO',
    items: [
      'Uma corrida inteira dentro de uma caverna escura, com lampadas de mina penduradas no teto e trilhos no meio da pista.',
      'Perigos: vagonetas nos trilhos (paradas ou andando), montes de carvao na estrada e pedras que se soltam do teto. O salto cruza uma ravina dentro da caverna e a pista volta por um buraco numa parede de pedra.',
      'No meio do mapa a pista se bifurca em dois tuneis estreitos e sem luz: escolha uma faixa, o espaco entre elas e um poco.',
    ],
  },
  {
    title: 'QUEDA DEVOLVENDO NO LUGAR ERRADO',
    items: [
      'Corrigido: cair no mar ou num abismo podia devolver o carro bem à frente, num trecho por onde ele já tinha passado na volta anterior, e saltar para o primeiro lugar. Agora a queda sempre devolve ao começo do trecho onde ela aconteceu.',
    ],
  },
  {
    title: 'RESULTADOS EM DUAS TELAS',
    items: [
      'No fim da corrida aparece primeiro a chegada, com o carro do vencedor em destaque e o rei dos abates. A classificação geral vem em seguida, sozinha na tela.',
    ],
  },
  {
    title: 'BOTS QUE JOGAM COMO O RANKING',
    items: [
      'Cada bot agora imita um jogador do ranking: usa as armas que ele usa e copia a pontaria, o ritmo de tiro, a frequência de armadilhas e o quanto desvia das dos outros.',
      'Os bots também põem a cabeça para fora da janela e atiram em quem vem atrás, como os jogadores fazem. Na sala com ATIRAR PARA TRÁS desligado, eles também não atiram.',
      'Os bots ganharam nicks de jogo online em inglês.',
    ],
  },
  {
    title: 'SINGLEPLAYER IGUAL AO MULTIPLAYER',
    items: [
      'No campeonato, o mapa de cada corrida sai de uma votação entre três, como online. Da segunda corrida em diante dá para excluir um mapa.',
      'A tela de nova partida ganhou TIRO TRÁS (nos dois modos) e SORTEIO (no campeonato). No sorteio do single os bots também disputam as armas.',
    ],
  },
  {
    title: 'VOLTA DA DESTRUIÇÃO',
    items: [
      'Quem é destruído volta sem o escudo de 5 segundos. Em troca, fica 3,2 segundos sem levar dano nenhum (antes eram 2,5).',
    ],
  },
  {
    title: 'PNEU FURADO',
    items: [
      'Passar por cima dos espinhos agora se sente na cabine: enquanto o pneu está furado, a vista sobe e desce no ritmo da roda murcha, mais forte quanto mais rápido o carro anda.',
    ],
  },
  {
    title: 'EXTINTOR NO PAINEL',
    items: [
      'O extintor saiu do bagageiro e virou um tanque fixo ao lado do cilindro de nitro. Segure F para usar: o fogo apaga na hora e a vida volta enquanto o jato sai. Com a vida cheia e sem fogo ele não abre.',
      'A mão do piloto vai até o gatilho do tanque e aperta enquanto o jato sai, como no registro do nitro.',
      'O tanque é personalizável no painel CABINE da garagem: cinco modelos (Clássico, Industrial, Tático, Cromado e Gelo) e qualquer cor.',
      'O tanque larga cheio. O NPC da beira da pista e os abates (para quem está muito atrás) recarregam.',
      'Nova melhoria EXTINTOR na garagem: tanque maior, jato mais longo e mais cura.',
      'Todas as melhorias agora têm 5 níveis, com os mesmos valores máximos de antes.',
    ],
  },
  {
    title: 'SÍMBOLOS DAS PEÇAS',
    items: [
      'Os avisos das peças do carro, como o vidro de impacto pronto, agora são símbolos no alto da tela. O número no canto é o tempo que resta, a carga ou a contagem.',
    ],
  },
  {
    title: 'MENOS QUEDA DE FPS',
    items: [
      'O texto da tela ficou muito mais leve de desenhar, principalmente quando as mensagens grandes de um abate aparecem.',
    ],
  },
  {
    title: 'DANO SOMADO',
    items: [
      'O número de dano em cima do carro atingido agora soma os acertos seguidos. Depois de 2 segundos sem acertar, a conta recomeça.',
    ],
  },
  {
    title: 'JOGO NO CELULAR',
    items: [
      'Dá para jogar no celular, deitado, pela mesma rede: o carro acelera sozinho, o analógico esquerdo dirige (para baixo freia) e o direito mira e atira. O drift fica do lado do tiro. O chat e os nomes abrem o teclado do aparelho.',
      'No toque há uma ajuda de mira: perto de um carro visível a mira é puxada de leve e o arrasto fica mais lento. Quem joga com mouse e teclado não muda em nada.',
    ],
  },
  {
    title: 'PONTUAÇÃO DA PARTIDA',
    items: [
      'Os seis primeiros de cada corrida agora pontuam: 10, 6, 4, 3, 2 e 1. Antes só o pódio somava (3, 1,5 e 1). O ranking das seasons não mudou.',
    ],
  },
  {
    title: 'SEASONS',
    items: [
      'O ranking agora é dividido em seasons de 7 dias jogados (dias com corrida rankeada). A season 1 foi encerrada e a 2 começou, com ranking e estatísticas zerados. O histórico continua completo.',
      'Nova aba CAMPEÕES no ranking: o campeão de cada season e o último carro que ele usou nela. Clique numa season para ver o pódio.',
      'O filtro do ranking mostra a season atual, as anteriores, o GERAL (todas somadas) ou uma semana. As estatísticas seguem a season ou o GERAL escolhido.',
    ],
  },
  {
    title: 'TRÊS MAPAS NOVOS',
    items: [
      'Saíram SELVA, FLORESTA e SALAR DO RECORDE. No lugar entraram três mapas com traçado, cenário e obstáculos próprios.',
      'VALE DOS DINOSSAUROS: vale aberto com encostas que dão para subir. Raptores e tricerátopos cruzam a estrada, cai lava do céu e o poço de piche quase não segura.',
      'VILA ASSOMBRADA: corrida à noite, de farol aceso. Tem uma cripta no breu, um trecho de névoa, fantasmas e abóboras atravessando a rua.',
      'MUNDO DOS DOCES: as placas de turbo agora ficam aqui. Tem chão de gelatina que ondula, ponte de chocolate sem mureta e salto sobre o rio de chocolate.',
    ],
  },
  {
    title: 'PEÇAS NOVAS: BUILDS',
    items: [
      'Todas as peças antigas de carro e de arma saíram. No lugar entraram peças que mudam o jeito de jogar: sangue (curar causando dano), contato (bater forte), fogo, drift e defesa. Elas se combinam entre si.',
      'Distâncias de combate: CURTA até 50 m, MÉDIA de 50 a 105 m e LONGA acima de 105 m. Várias peças dão dano a mais numa faixa e a menos em outra.',
      'Slot novo no carro: o NÚCLEO, uma regra que muda o carro inteiro (Último Suspiro, Pacto de Sangue, Predador, Bastião, Sede de Sangue, Rancor, Parasita, Mártir, Carapaça e Regeneração). Ele aparece numa caixa na traseira.',
      'Com o Pacto de Sangue toda cura vale o dobro, mas nenhuma defesa funciona: a garagem não deixa equipar peças de defesa nem comprar itens de defesa.',
      'As armas foram divididas em 5 classes (escopetas, rajada, pesadas, fuzis e precisão), cada uma com peças próprias.',
      'Nova tecla B (MODO DE TIRO): com o carregador Seletor, os fuzis alternam entre automático e rajada de 3.',
      'Não existe mais dano de queda.',
      'Mais defesa: vidro laminado, vidro de impacto, suspensão ativa, blindagem inferior, descarga de reação (escapamento) e grade reforçada (para-choque).',
      'O acerto no capô agora causa 1,25x o dano (antes 1,5x).',
      'Escopetas: +10 de dano (Nova 90, MAG-7 110) e o dano cai na metade do ritmo: a Nova chega ao mínimo em 70 m e a MAG-7 em 58 m.',
      'Câmbio de verdade: cada marcha puxa menos que a anterior e a troca corta o motor por um instante. De 0 a 120 km/h agora leva uns 5 s (antes menos de 3). O nitro não corta na troca e ficou um pouco mais fraco.',
      'Pulso EMP: o bloqueio de nitro, tiro e itens dura 5 s (antes 8).',
    ],
  },
  {
    title: 'GARAGEM: ORÇAMENTO',
    items: [
      'O orçamento subiu de R$ 1250 para R$ 1350. Os preços não mudaram.',
    ],
  },
  {
    title: 'RANKING: ORDENAÇÃO E ABATE MAIS LONGO',
    items: [
      'Clique no título de uma coluna do ranking para ordenar por ela: desempenho, corridas, vitórias, pódios, posição média, abates ou partidas.',
      'Nova estatística de abate mais longo, em metros, em ESTATÍSTICAS > COMBATE. Só vale abate a tiro direto, e conta a partir das próximas corridas rankeadas.',
    ],
  },
  {
    title: 'ARSENAL NOVO',
    items: [
      'As armas foram trocadas por 11 novas: CZ75-AUTO, DESERT EAGLE, R8 REVOLVER, NOVA, MAG-7, M249, P90, AK-47, M4A4, AUG e AWP.',
      'A AWP e a AUG têm luneta no botão direito (a da AUG aproxima menos).',
      'As balas não atravessam mais o chão, morros, muros, túneis, rampas e as outras estruturas do mapa. Os bots também esperam ter a linha livre para atirar.',
      'Quem tinha uma arma antiga equipada ou salva num carro recebe a parecida: revólver vira R8, revólver pesado vira Desert Eagle, submetralhadora vira P90, metralhadora vira M249, escopeta e lança-granadas viram Nova, escopeta automática vira MAG-7, rifle vira AK-47, sniper e besta viram AWP.',
    ],
  },
  {
    title: 'MULTIPLAYER: SORTEIO DAS ARMAS',
    items: [
      'O admin liga ou desliga na sala, no botão SORTEIO DE ARMAS (vem desligado). Desligado, cada um escolhe a arma na garagem, como antes.',
      'A ordem é: escolha do mapa, escolha das armas e garagem. A mesa só aparece depois que todos os jogadores derem OK.',
      'Na mesa há uma arma para cada jogador. Cada um vê a mão de todos, com o nome, andando junto com o mouse do dono. Clique na arma que você quer (ou use as teclas 1 a 8) para a sua mão parar nela.',
      'Quem aponta sozinho leva a arma. Se dois ou mais quiserem a mesma, decidem num mata-mata de pedra, papel e tesoura (com número ímpar, passa direto primeiro o líder da última corrida e depois o líder de abates), e quem perde escolhe de novo entre as que sobraram. Ninguém recebe arma sem escolher e não há tempo limite (depois de um tempo o admin pode tirar quem não escolhe).',
      'As armas mudam a cada corrida: uma arma só volta à mesa depois que todas já apareceram.',
      'Na garagem a arma sorteada fica travada. Se ela não couber no saldo, a garagem tira itens do bagageiro (os mais caros primeiro) até caber. No fim da partida, a sua arma de sempre volta.',
    ],
  },
  {
    title: 'ONLINE: MENOS VANTAGEM DO ADMIN',
    items: [
      'Chegada: cada jogador mede o próprio tempo desde a sua largada. O atraso da rede não conta mais contra quem não é o admin.',
      'Raios: todos são mirados com a mesma frequência. Em partidas com bots, o admin não recebe mais menos raios que os outros.',
    ],
  },
  {
    title: 'GARAGEM: FICHA DO CARRO',
    items: [
      'Novo botão FICHA DO CARRO na garagem: mostra vida, defesas, dano físico, nitro e os principais números da arma, já com as melhorias e peças compradas.',
    ],
  },
  {
    title: 'RANKEADA: ABANDONO',
    items: [
      'Sair no meio de uma corrida rankeada agora conta: quem sai fica em último naquela corrida. Se vários saírem, o primeiro a sair fica atrás.',
      'Vale também para quem fecha o jogo ou está desconectado quando a corrida termina, e para quem sai depois de cruzar a linha, antes de a corrida encerrar. Quem é expulso pelo admin não é punido.',
    ],
  },
  {
    title: 'MIRA PERSONALIZADA',
    items: [
      'Nova aba MIRA na OFICINA, ao lado de ARMA: a mira vale para todas as armas e cada ajuste tem miniaturas, como as peças.',
      '11 modelos: cruz, cruz com ponto, ponto, T, X, seta, aro com ponto, aro, aro com cruz, quadrado e cantos.',
      'Cor livre na mesma barra de cor das peças, mais tamanho, espessura, centro e contorno preto.',
      'MIRA DINÂMICA: a mira abre junto com a rajada das armas automáticas e mostra até onde as balas podem ir. Dá para desligar.',
      'A mira continua piscando em vermelho no acerto (em branco, se a mira for vermelha). O padrão é igual à mira de antes.',
    ],
  },
  {
    title: 'ARMAS: RECUO E RAJADA',
    items: [
      'A mira não volta mais sozinha por inteiro: 60% do salto volta, e o resto você corrige com o mouse.',
      'Cada arma tem um recuo de acordo com o que ela é. Os maiores coices: ESCOPETA, REVÓLVER PESADO e SNIPER (que sobe quase reto). A BESTA quase não tem recuo, e a METRALHADORA treme para os lados mais do que sobe.',
      'A abertura da rajada da SUBMETRALHADORA, da ESCOPETA AUTO e da METRALHADORA voltou a funcionar: cresce enquanto você atira e fecha quando solta o gatilho. Rajadas curtas acertam mais.',
    ],
  },
  {
    title: 'ARMAS: PEÇAS PARA TODAS',
    items: [
      'Toda arma tem agora pelo menos uma opção de CANO, EMPUNHADURA, CARREGADOR e MUNIÇÃO.',
      'EMPUNHADURA APOIO (R$ 40) para RIFLE, REVÓLVER PESADO, SNIPER, BESTA e LANÇA-GRANADAS: firma a arma, atira 10% mais rápido, recarga 12% mais lenta.',
      'CANO CALIBRE MAIOR (R$ 40) no LANÇA-GRANADAS: granada maior, com explosão 35% maior; atira 25% mais devagar e leva 25% menos granadas.',
      'CANO PESADO (agora R$ 60): dano +12% e atira 20% mais devagar. Não tira mais reserva.',
      'PONTA OCA no RIFLE: o bônus de dano caiu de +15% para +8% (nas outras armas continua +15%).',
      'CANO CURTO (agora R$ 50): mais leve, atira 15% mais rápido, mas a bala sai mais fraca (dano -8%) e o recuo sobe 35%.',
      'FLECHA DE PICHE (R$ 50) na BESTA: o fogo dura 50% mais, dano do impacto -25%.',
      'A munição de IMPACTO agora vale no LANÇA-GRANADAS, e a explosão balança todos os carros que ela pega.',
    ],
  },
  {
    title: 'LOJA: PREÇOS DAS ARMAS E PEÇAS',
    items: [
      'Armas que subiram: RIFLE R$ 360 (antes 320) e SUBMETRALHADORA R$ 280 (antes 240).',
      'Armas que baixaram: SNIPER R$ 280 (antes 340), ESCOPETA AUTO R$ 290 (antes 320), BESTA R$ 250 (antes 300), LANÇA-GRANADAS R$ 300 (antes 380) e METRALHADORA R$ 230 (antes 260).',
      'A munição PONTA OCA subiu para R$ 100 (antes 60). As outras peças de armas ficaram mais baratas ou iguais: de R$ 30 a R$ 60.',
      'O orçamento subiu de R$ 1000 para R$ 1250. Os preços dos itens, das peças do carro e das melhorias não mudaram.',
    ],
  },
  {
    title: 'FLORESTA MAIS LEVE',
    items: [
      'O mapa da floresta ficou mais leve para a placa de vídeo, com praticamente o mesmo visual.',
      'Na qualidade ALTA, as folhas de longe usam um desenho mais simples. A mudança vale também para árvores e moitas parecidas dos outros mapas.',
    ],
  },
  {
    title: 'RANKING: FILTRO POR SEMANA',
    items: [
      'As setas no topo do ranking mostram a classificação de cada semana (segunda a domingo); clicar nas datas volta para o GERAL.',
      'Na semana valem as mesmas regras, inclusive o mínimo de 5 corridas para ter posição. Os abates aparecem só no GERAL.',
    ],
  },
  {
    title: 'CARROS MAIS RESISTENTES',
    items: [
      'Todos os carros aguentam 15% mais: sem melhoria, a vida vai de 250 para 287,5. Vale contra tudo (tiro, batida, obstáculo, raio, mina e fogo) e para os bots também.',
      'O escudo continua absorvendo o mesmo tanto de dano de antes.',
    ],
  },
  {
    title: 'ARMAS: AS PEÇAS APARECEM NA ARMA',
    items: [
      'As peças de combate mudam o desenho da arma, na mão do piloto e na oficina: compensador com janelas (o fogo sai por cima), cano pesado com estrias, cano curto, choke na boca da escopeta.',
      'Empunhadura firme deixa o cabo de borracha; a leve deixa o cabo vazado.',
      'Carregador: o pente estendido fica maior (a caixa da metralhadora cresce), o rápido ganha uma fita laranja de puxar e o cinto prende munição na arma (balas, cartuchos, granadas ou flechas).',
      'A munição especial ganha uma etiqueta colorida: preta na perfurante, cobre na ponta oca e azul na de impacto. No cinto, a ponta da bala tem a mesma cor.',
    ],
  },
  {
    title: 'ARMAS: RECUO',
    items: [
      'As armas agora têm recuo de verdade: cada tiro levanta a mira. O tiro vai para onde a mira foi.',
      'Nas automáticas o recuo se acumula: segurando o gatilho, puxe o mouse para baixo.',
      'Os bots também sofrem o recuo: atirando sem parar, eles erram mais.',
    ],
  },
  {
    title: 'ARMAS: PEÇAS DE COMBATE',
    items: [
      'Novo painel COMBATE na OFICINA: CANO, EMPUNHADURA, CARREGADOR e MUNIÇÃO. Cada peça troca uma vantagem por uma desvantagem e sai do saldo da garagem.',
      'As peças ficam guardadas por arma; só as da arma equipada entram na conta. A FICHA mostra em destaque o que as peças mudaram.',
      'Compensador, cano curto e as empunhaduras só existem nas armas em que o recuo pesa (revólver, escopetas, submetralhadora e metralhadora).',
      'MUNIÇÃO: a perfurante atravessa metade do escudo e da blindagem; a ponta oca bate mais forte, mas perde muito contra escudo e blindagem; a de impacto balança o carro atingido.',
      'Alguns bots já correm com uma peça que combina com o estilo deles.',
    ],
  },
  {
    title: 'LOJA',
    items: [
      'O PULSO EMP agora custa R$ 100 (antes, R$ 80).',
    ],
  },
  {
    title: 'ESTATÍSTICAS: POSIÇÕES',
    items: [
      'Nova página POSIÇÕES nas estatísticas: quantas vezes o jogador chegou em cada posição e a % das corridas dele em cada uma.',
    ],
  },
  {
    title: 'RANKING: HISTÓRICO',
    items: [
      'O histórico mostra todas as corridas rankeadas, não só as mais recentes: role a lista com a roda do mouse.',
      'As setas no topo filtram por jogador; clicar no nome volta para TODOS.',
    ],
  },
  {
    title: 'ESTATÍSTICAS',
    items: [
      'GERAL: os pódios aparecem só em %, e o verde vai para a maior %. A quantidade de partidas e os photo finishes saíram.',
      'COMBATE: nova ARMA FAVORITA, a que você usou em mais corridas (só conta corrida em que atirou). Vale a partir das próximas corridas rankeadas.',
      'Nas estatísticas, o número fica vermelho quando o jogador é o pior de todos naquele item (se todos empatam, ninguém fica).',
      'Nas estatísticas, o número fica verde quando aquele jogador é o melhor de todos naquele item (nas mortes, quedas em armadilha e lideranças perdidas, o melhor é o menor).',
      'Nova estatística no COMBATE: maior sequência de abates numa corrida, sem morrer no meio. Conta a partir das próximas corridas rankeadas.',
    ],
  },
  {
    title: 'CORREÇÕES',
    items: [
      'Em alguns pontos da Floresta, Praia, Pântano Elétrico, Estrada do Rei e Porto dos Piratas o cenário inteiro sumia e só sobrava a mão. Corrigido.',
      'As muralhas do castelo da Estrada do Rei não deixam mais ver através delas por dentro do pátio.',
      'Em algumas pistas da Estrada do Rei a ponte levadiça era impossível: o começo do pátio virava uma parede e todo mundo caía no fosso. Corrigido.',
    ],
  },
  {
    title: 'RANKING: ESTATÍSTICAS',
    items: [
      'Nova aba ESTATÍSTICAS no lugar do RANKING ANTIGO, com duas páginas: GERAL e COMBATE (botões à direita do nome do jogador).',
      'As setas trocam o jogador; clicar no nome volta para as suas. Clicar num jogador da tabela do ranking abre as estatísticas dele.',
      'GERAL: desempenho, vitórias, pódios, abates por partida, maiores sequências de vitórias e de pódios, distância média para o vencedor e photo finishes (chegadas a menos de 0,5 s de alguém). Vale para todas as corridas rankeadas já jogadas.',
      'GERAL também mostra o melhor mapa, o pior e o mais jogado, e o confronto direto contra cada adversário: quantas corridas juntos e quem chegou na frente mais vezes.',
      'COMBATE: abates, mortes, abates por morte, % de mira, armadilhas soltas e quantas pegaram alguém, vezes que caiu em armadilha, vítimas favoritas, carrascos e forma do abate (tiro, pancada, fogo, explosão).',
      'COMBATE também mostra a liderança: % do tempo na frente, tempo médio na frente por corrida e quantas vezes perdeu a ponta. Quem mede é o admin, então todos veem o mesmo número.',
      'A mira conta os disparos que machucaram algum carro; a explosão de granada que pega alguém também vale. Toda destruição conta como morte, até queda e obstáculo.',
      'Os números de COMBATE só contam a partir desta versão e só em partidas rankeadas. Todos da sala precisam estar com o jogo atualizado.',
      'A aba RANKING não fica mais presa em CARREGANDO... quando aberta logo depois de abrir o jogo.',
    ],
  },
  {
    title: 'ITENS NOVOS: CAMUFLAGEM E BARREIRA INFLÁVEL',
    items: [
      'CAMUFLAGEM (defesa): o carro some da frente para trás em 0,8 s e fica invisível por 6 s. Só a lataria some: fogo, tinta, rede, escudo e mina grudada continuam à vista, e o motor continua roncando. A fumaça do dano some junto.',
      'Camuflado, ninguém trava a mira em você: os bots não atiram e mina, rede e arpão não o escolhem como alvo (a mina já em voo perde o rastro). Bala perdida e batida ainda pegam. Destruído, a camuflagem acaba.',
      'BARREIRA INFLÁVEL (controle): cai atrás do carro, com a largura de um carro, e enche em 1 s (só bloqueia depois de cheia). Quem bate estoura a barreira e perde muita velocidade. Aguenta uns 3 tiros de revólver e murcha sozinha depois de 25 s.',
      'Dino agora leva a barreira no lugar da fumaça, e Ruiva a camuflagem no lugar do escudo.',
    ],
  },
  {
    title: 'MAPA NOVO: PORTO DOS PIRATAS',
    items: [
      'A pista inteira é um píer de tábuas sobre palafitas, com mar dos dois lados, ao entardecer. Navios piratas ficam atracados colados no píer e ancorados pelo mar, com botes, gaivotas e faróis em ilhotas de pedra.',
      'Duas travessias por cima de navios: uma prancha sobe até o convés, que é bem mais estreito que a pista e não tem mureta, e outra prancha desce. Quem sai pela beirada cai no mar.',
      'Pista dividida: num trecho o meio do píer abre para o mar e sobram duas faixas, uma de cada lado. A boia vermelha marca a ponta; quem segue pelo meio cai.',
      'Navios atracados bem perto da pista atiram com os canhões: uma mira vermelha pisca no chão onde a bala vai cair, o canhão estoura no costado e a bala chega em arco. Saia de cima da mira.',
      'Barris escapam dos atracadouros de carga e atravessam a pista rolando. Uma ponte de corda sem mureta e a maré alta, que alaga o píer e deixa as tábuas escorregando.',
    ],
  },
  {
    title: 'DESFILADEIRO: BEIRA DO PENHASCO',
    items: [
      'Em dois ou três trechos a estrada corre na beira do penhasco: um dos lados não tem muro, e depois da zebra é o abismo até o rio lá embaixo. O lado aberto muda de um trecho para o outro.',
      'Quem passa da beira cai e volta no começo do trecho, como quem cai da ponte. As rajadas de vento sopram nesses trechos, e as pedras caem do paredão do outro lado.',
    ],
  },
  {
    title: 'MAPA NOVO: ESTRADA DO REI',
    items: [
      'Estrada de pedra entre campos de grama, aldeias com telhado de palha, moinhos e cercas de madeira.',
      'Mata fechada longa (uns 800 m) de curvas bem onduladas e pista estreita, cercada de moitas e árvores coladas na estrada. Cervos e javalis (bem mais rápidos) atravessam a pista, e há bichos pastando entre as árvores.',
      'Carruagens andam devagar pela estrada (umas 7 ou 8 por pista, uma delas parada logo antes da ponte). Elas não quebram: quem bate quica e perde velocidade, e tiro não as derruba.',
      'Ponte levadiça: ela é a rampa sobre o fosso e joga o carro pelo portão do castelo. O portão é baixo: quem sai do bico entre ~75 e ~105 km/h passa. Mais rápido que isso o carro bate na muralha e cai no fosso, então tire o pé antes da ponte. Devagar demais, não alcança a outra margem.',
      'Dentro do castelo a pista é um carro mais estreita, com piso de mármore e tapete do rei, e faz quatro curvas fechadas de 90° em volta do pátio da torre de menagem.',
    ],
  },
  {
    title: 'VOTAÇÃO DE MAPA',
    items: [
      'A partir da segunda corrida da partida, quem venceu a corrida anterior pode excluir um dos mapas da votação: é o botão X no canto do mapa. O mapa fica riscado e quem tinha votado nele escolhe outro. Se um bot venceu, o direito vai para o humano mais bem colocado.',
      'Quem mais abateu na corrida anterior tem o voto dobrado (aparecem dois quadradinhos). Empate em abates não dá o voto dobrado a ninguém.',
      'Quando alguém pode excluir um mapa, a votação dura 4 segundos a mais. Na primeira corrida nada disso vale. Todos da sala precisam estar com o jogo atualizado.',
    ],
  },
  {
    title: 'MAPAS MAIS NATURAIS',
    items: [
      'FLORESTA, PRAIA e PÂNTANO ELÉTRICO não têm mais muro: depois do acostamento vem o próprio cenário (moitas e mata na FLORESTA, capim de duna, pedras e coqueiros na PRAIA, juncal no PÂNTANO).',
      'Nesses três mapas o acostamento ficou com o dobro da largura, plano e no nível da pista. Fora da pista o carro continua freando.',
      'Vegetação nova: coqueiros de tronco curvo com folhas caídas e cocos, árvores com galhos e copa cheia, pinheiros, moitas, capim de duna, taboas e ciprestes com barba-de-velho.',
      'Piso novo: trilha de terra coberta de folhas na FLORESTA, areia dura com marcas de pneu na PRAIA e lama sem faixas pintadas no PÂNTANO.',
      'PRAIA sem quiosques, torres de salva-vidas, guarda-sóis, pranchas e bandeirolas na beira, e com acostamento de areia molhada no lugar do calçadão. No PÂNTANO os lampiões viraram cogumelos que brilham.',
      'PÂNTANO ELÉTRICO: os raios caem um pouco menos.',
    ],
  },
  {
    title: 'ABATES',
    items: ['Abater um rival agora também devolve vida: 10% da vida total, ou 15% se você estiver atrás.'],
  },
  {
    title: 'AJUDA DE BEIRA DE ESTRADA',
    items: [
      'A ajuda mira deixar você a 90 a 110 metros do líder, distância em que ainda dá para se enxergar. Quanto mais longe do líder, maior a ajuda; mais perto que 90 metros ela diminui até sumir aos 30.',
      'Os dois NPCs da estrada sempre trazem uma oferta, e um deles sempre oferece NITRO. O outro traz o que mais falta a você: munição, armadilha ou extintor.',
      'O nitro do NPC pode ir de 15% até o tanque cheio, conforme a distância do líder. Acabou o intervalo de 30 segundos sem nitro entre uma oferta e outra.',
      'O NITRO AZUL aparece uma vez por volta, a partir da metade dela, para todos menos o líder. A mais de 250 metros do líder ele vem completo; quanto mais perto, menor a quantidade.',
      'Os suprimentos de cada volta e a recompensa por abater um rival seguem a mesma medida de distância.',
    ],
  },
  {
    title: 'DENTRO DA CORRIDA',
    items: [
      'Olhar para trás pela janela não deixa mais o carro mais lento.',
    ],
  },
  {
    title: 'GARAGEM: APARÊNCIA',
    items: [
      'Nova peça ACABAMENTO: Brilhante, Fosco, Metálico (com purpurina), Perolado e Cromado.',
      'Nova peça TETO: Bagageiro, Antena com bandeira, Barbatana, Entrada de ar e Giroflex que pisca. Aceita qualquer cor.',
      'Nova peça NEON embaixo do carro: Embaixo, Nas rodas, Pulsante e Arco-íris. Os outros jogadores também veem.',
      'Novas pinturas: Camuflada, Tigrada, Faixas de corrida, Fibra de carbono e Degradê.',
      'Novos adesivos (Coração, Coroa, Alvo e Asas), frisos (Tracejado, Zigue-zague e Faixa degradê), faróis (Bravo e Faixa de LED), aros (Raios duplos e Calota) e números (00, 3, 11 e 77).',
      'Botão SORTEAR na aba APARÊNCIA: sorteia peças e cores que combinam entre si, sem mexer nas peças de desempenho compradas.',
      'Paleta com 20 cores prontas abaixo do seletor de cor.',
      'Peças com muitas opções mostram as miniaturas em duas linhas, sem ficarem espremidas.',
      'O seletor de cor não passa mais por cima do painel da direita.',
    ],
  },
  {
    title: 'DESEMPENHO',
    items: [
      'Nova opção QUALIDADE GRÁFICA em CONFIGURAÇÕES: BAIXA, MÉDIA e ALTA. Na BAIXA o mundo é desenhado em resolução menor (a cabine continua nítida), a vista alcança menos, o retrovisor desliga e há menos partículas de clima.',
      'O retrovisor redesenha a cada poucos quadros e enxerga até 150 metros, em vez de redesenhar a pista inteira a cada quadro.',
      'A câmera para de desenhar logo depois do fim da neblina, onde nada mais aparece.',
      'Árvores, prédios e outros enfeites fora da tela deixam de ser desenhados.',
      'Os efeitos sonoros viraram MP3: o download ficou cerca de 10 MB menor.',
    ],
  },
  {
    title: 'SALAS E CONEXÃO',
    items: [
      'O menu inicial mostra no canto de cima, à direita, quantos jogadores estão conectados ao servidor agora (contando você).',
      'Chat GLOBAL: todos os jogadores conectados leem todas as mensagens, em sala, corrida, menu ou garagem. Mensagem nova mostra um ícone de envelope no canto inferior esquerdo; ENTER ou um clique nele abre a caixa, e a mensagem é digitada ali. ENTER com texto envia e a caixa continua aberta; ENTER sem digitar nada, clicar fora ou ESC fecha. Mensagem nova toca um som de notificação.',
      'O jogo conecta ao servidor já na abertura, para o chat funcionar também fora das salas; o seu nome vale no chat mesmo sem estar numa sala.',
      'Reconexão: quem cai da sala guarda a vaga por alguns segundos e retoma de onde parou.',
      'ESC na garagem da sala volta ao menu principal.',
      'Espectando, o atalho para ir à garagem (online) ou ver os resultados passou de ENTER para ESPAÇO, porque o ENTER agora abre o chat.',
      'A sala pode proibir tiro para trás: com o olhar virado além de 90 graus nada dispara.',
      'Se o ADMIN sair, a sala não fecha mais: o jogador mais antigo da sala vira o novo admin e passa a controlar a partida e os bots. A sala só some quando fica vazia.',
    ],
  },
  {
    title: 'RANKING E HISTÓRICO',
    items: [
      'Ranking novo do servidor, com desempenho, corridas, vitórias, pódios, posição média, abates e partidas.',
      'Abas RANKING, HISTÓRICO e ESTATÍSTICAS (o ranking local foi substituído).',
      'Histórico das corridas online: detalhe de cada corrida, filtro por jogador e resumo da partida com pontos.',
    ],
  },
  {
    title: 'DENTRO DA CORRIDA ONLINE',
    items: [
      'O clima dinâmico (chuva, nevasca e neblina) sai da semente da corrida: todos da sala veem a mesma coisa ao mesmo tempo.',
      'Os bots do seu navegador aprendem a arma dos carros remotos e passam a levar em conta o que cada jogador usa.',
      'A rede do lança-redes fica visível em todos os navegadores por cima do carro preso, e o aviso chega a quem simula o alvo.',
      'A mina grudada que passa de um carro para outro numa batida avisa a rede de novo a cada troca.',
      'As peças do carro (como a suspensão que muda o vácuo) funcionam entre jogadores: cada um só manda o id da peça.',
    ],
  },
];
