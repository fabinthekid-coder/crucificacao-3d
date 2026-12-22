// Conteúdo das etapas. "p. N" remete à página do artigo.
// hl: expressões que destacam estruturas (nome em inglês do atlas) · lab: rótulos · cam: enquadramento
const mm = (x) => x.toFixed(x < 10 ? 1 : 0).replace('.', ',') + ' mm';
const n1 = (x, d = 1) => x.toFixed(d).replace('.', ',');
const ETAPAS = [
  {
    id: 'geral',
    nome: 'Visão geral',
    t: 1,
    r: 0,
    cross: 1,
    half: 1,
    on: 'pele osso mus art vei ner org lig pano',
    skin: 0.32,
    hl: null,
    cam: { at: [0, 1.75, 0], dir: [0.42, 0.06, 1], h: 1.95, w: 1.75 },
    lab: [
      ['Right median nerve', 'Nervo mediano', 'Rhand'],
      ['Left deltoid', 'Deltoide', null, 'Acromial part of left deltoid'],
      ['', 'Peitoral maior', null, 'Sternocostal part of left pectoralis major'],
      ['Right rectus femoris', 'Fêmur', null, 'Right femur'],
      ['Left gastro', 'Gastrocnêmio', null, 'Medial head of left gastrocnemius'],
    ],
    html: () => `<h2>A morte não teve uma causa única</h2>
  <p>O artigo conclui por uma morte multifatorial: vários mecanismos agindo ao mesmo tempo (p. 11 e 16). Toque em um deles para ver onde acontece no corpo.</p>
  <ul class="rows">${[
    ['flag', 'Choque hipovolêmico', 'Hemorragia por flagelação e fixação'],
    ['resp', 'Acidose metabólica', 'Ácido lático das contrações tetânicas'],
    ['punho', 'Dor e estresse agudo', 'Descarga de adrenalina e noradrenalina'],
    ['lanca', 'Lesão torácica penetrante', 'Perfuração do pericárdio e/ou do pulmão'],
    ['lanca', 'Arritmia ou ruptura cardíaca', 'Sobrecarga simpática e hipóxia'],
  ]
    .map(
      (x) =>
        `<li><button data-go="${x[0]}"><span><b>${x[1]}</b></span><span>ver</span><span class="w">${x[2]}</span></button></li>`,
    )
    .join('')}</ul>
  <span class="src">Artigo, Tabela 2, p. 11</span>
  <p class="note">Toque em qualquer parte do corpo para saber o nome. O lado direito mostra ossos e nervos; o esquerdo, a musculatura.</p>
  <h3>De onde vem cada coisa</h3>
  <p>A anatomia é o atlas BodyParts3D, um homem adulto de referência. A pose segue o artigo: cruz em T, punhos pregados, joelhos semifletidos, pés sobrepostos. É um corpo genérico, não um retrato.</p>`,
  },

  {
    id: 'suor',
    nome: 'Getsêmani',
    t: 0,
    r: 0,
    cross: 0,
    half: 0,
    on: 'pele osso art vei',
    skin: 1,
    hl: /^Skin$/,
    nodim: 1,
    sweat: 1,
    cam: { at: [0, 1.6, 0], dir: [0.38, 0.05, 1], h: 0.42, w: 0.36 },
    lab: [],
    html: () => `<h2>Hematidrose: sangue no suor</h2>
  <p>É o primeiro sinal clínico que o artigo aponta, a partir de Lucas 22,44 (p. 5). Sob estresse extremo, capilares em torno das glândulas sudoríparas se rompem e o sangue sai pelos ductos (p. 12).</p>
  <h3>A sequência descrita</h3>
  <ul class="rows">${[
    ['Estresse extremo', 'Ativa o eixo hipotálamo-hipófise-adrenal'],
    ['Catecolaminas', 'Liberação maciça de adrenalina e noradrenalina'],
    ['Capilares', 'Ruptura ao redor das glândulas sudoríparas'],
    ['Pele', 'Fica edemaciada e dolorida, mais vulnerável à flagelação'],
  ]
    .map((x) => `<li class="r"><span><b>${x[0]}</b></span><span></span><span class="w">${x[1]}</span></li>`)
    .join('')}</ul>
  <span class="src">Artigo, p. 12</span>
  <p class="note">Os pontos na face são esquemáticos. O artigo não diz quais áreas da pele sangraram. O artigo a trata como condição rara, mas documentada (p. 12).</p>`,
  },

  {
    id: 'coroa',
    nome: 'Coroa',
    t: 0,
    r: 0,
    cross: 0,
    half: 0,
    on: 'pele osso ner',
    skin: 0.3,
    crown: 1,
    hl: /supra-orbital|supratrochlear|zygomaticotemporal|auriculotemporal|occipital nerve/,
    cam: { at: [0, 1.62, -0.01], dir: [-0.95, 0.12, 0.8], h: 0.4, w: 0.36 },
    lab: [
      ['Right supra-orbital nerve', 'Supraorbital'],
      ['Right supratrochlear nerve', 'Supratroclear'],
      ['Right zygomaticotemporal nerve', 'Zigomaticotemporal'],
      ['Right auriculotemporal nerve', 'Auriculotemporal'],
      ['Right greater occipital nerve', 'Occipital maior (C2)'],
      ['Right lesser occipital nerve', 'Occipital menor (C2, C3)'],
    ],
    html: () => `<h2>Os espinhos atingem duas redes de nervos</h2>
  <p>As lesões no couro cabeludo irritariam ramos do trigêmeo, na fronte e na têmpora, e ramos cervicais C2 e C3, na nuca (p. 5 e 6).</p>
  <h3>Ramos do trigêmeo</h3>
  ${lista([
    ['supra-orbital', 'Supraorbital'],
    ['supratrochlear', 'Supratroclear'],
    ['zygomaticotemporal', 'Zigomaticotemporal'],
    ['auriculotemporal', 'Auriculotemporal'],
  ])}
  <h3>Ramos cervicais</h3>
  ${lista([
    ['greater occipital', 'Occipital maior, de C2'],
    ['lesser occipital', 'Occipital menor, de C2 e C3'],
  ])}
  <p class="note">Supraorbital e supratroclear vêm do atlas. Os outros quatro não existem nele: o percurso foi traçado a partir dos ossos e da pele. O artigo cita só “C2 e C3”; os nomes occipital maior e menor são a leitura anatômica usual. O formato da coroa é suposição.</p>`,
  },

  {
    id: 'flag',
    nome: 'Flagelação',
    t: 0,
    r: 0,
    cross: 0,
    half: 0,
    on: 'mus osso lig',
    skin: 0.1,
    hl: /trapezius|latissimus|iliocostalis|longissimus|spinalis/,
    cam: { at: [0, 1.24, -0.05], dir: [-0.45, 0.1, -1], h: 1.06, w: 0.75 },
    lab: [
      ['', 'Trapézio', null, 'Descending part of left trapezius'],
      ['', 'Latíssimo do dorso', null, 'Left latissimus dorsi'],
      ['', 'Eretores da espinha', null, 'Right longissimus thoracis'],
    ],
    html: () => `<h2>Até 30% do sangue perdido antes da cruz</h2>
  <div class="big"><div><b>750 a 1.500</b>mL de sangue perdidos</div><div><b>15 a 30%</b>do volume de 5 L</div></div>
  <div class="rows"><div class="r"><i style="height:22px;position:relative"><i class="t" style="position:absolute;inset:0 auto 0 0;width:15%"></i><i class="t" style="position:absolute;inset:0 auto 0 15%;width:15%;opacity:.5"></i></i><span class="w">Volume circulante: perda mínima e máxima do choque classe II</span></div></div>
  <div class="big"><div><b>100 a 120</b>batimentos por minuto</div><div><b>20 a 30</b>respirações por minuto</div></div>
  <span class="src">Artigo, p. 12, com base no ATLS (2018)</span>
  <p>As lacerações chegariam às fáscias e a músculos profundos do dorso (p. 6). Toque para isolar cada grupo:</p>
  ${lista([
    ['trapezius', 'Trapézio'],
    ['latissimus', 'Latíssimo do dorso'],
    ['iliocostalis|longissimus|spinalis', 'Eretores da espinha'],
  ])}
  <span class="src">O latíssimo do dorso não existe no atlas. O músculo foi reconstruído a partir das suas inserções.</span>
  <h3>Consequências por estrutura</h3>
  <ul class="rows">${[
    ['Epiderme', 'Perda de proteção, infecção, desidratação'],
    ['Músculos dorsais', 'Dor intensa, espasmo, imobilidade'],
    ['Plexos lombar e torácico', 'Dor irradiada, parestesia, perda parcial de função'],
    ['Vasos subcutâneos', 'Hipovolemia progressiva'],
    ['Terminações nervosas', 'Hiperalgesia e dor neurogênica'],
  ]
    .map((x) => `<li class="r"><span><b>${x[0]}</b></span><span></span><span class="w">${x[1]}</span></li>`)
    .join('')}</ul>
  <span class="src">Artigo, Tabela 1, p. 7</span>`,
  },

  {
    id: 'cruz',
    nome: 'A cruz',
    t: 1,
    r: 0,
    cross: 1,
    half: 0,
    on: 'pele osso pano',
    skin: 0.5,
    dims: 1,
    hl: null,
    cam: { at: [0, 1.36, -0.1], dir: [0.5, 0.08, 1], h: 2.95, w: 2.3 },
    lab: [],
    html: (c) => `<h2>Uma cruz em T, com a trave no topo</h2>
  <p>O artigo adota a <i>crux commissa</i>: o condenado carregava só a trave, e o poste já estava fincado (p. 7).</p>
  <div class="big"><div><b>1,5 a 1,8 m</b>trave (patibulum)</div><div><b>34 a 57 kg</b>peso da trave</div><div><b>1,8 a 2,4 m</b>poste (stipes)</div></div>
  <span class="src">Artigo, Figura 2, p. 8, adaptada de Edwards et al. (1986)</span>
  <h3>Comparar formas</h3>
  <div class="seg"><button data-set="immissa:0">Em T (texto do artigo)</button><button data-set="immissa:1">Latina (Figura 4)</button></div>
  <div class="seg"><button data-set="sedile:0">Sem assento</button><button data-set="sedile:1">Com sedile</button></div>
  <p>O sedile era um apoio facultativo, que prolongava o suplício ao sustentar parte do peso (p. 7).</p>
  <p class="note">O modelo usa as medidas máximas: 1,8 m e 2,4 m. A seção da madeira (19 × 15 cm) é estimativa deste projeto: com densidade de 700 kg/m³, a trave pesa cerca de 36 kg, dentro da faixa do artigo.</p>`,
  },

  {
    id: 'punho',
    nome: 'Punhos',
    t: 1,
    r: 0,
    cross: 1,
    half: 0,
    on: 'pele osso art ner lig',
    skin: 0.26,
    nails: 1,
    hl: /^Right (median|ulnar|radial) nerve|^Right (radial|ulnar) artery/,
    cam: { seg: 'Rhand', dir: [-0.22, 0.12, 1], h: 0.3, w: 0.3 },
    lab: [
      ['Right median nerve', 'Nervo mediano', 'med'],
      ['', 'Artéria radial', null, 'Right radial artery'],
      ['', 'Artéria ulnar', null, 'Right ulnar artery'],
      ['', 'Escafoide', null, 'Right scaphoid'],
      ['', 'Semilunar', null, 'Right lunate'],
      ['', 'Capitato', null, 'Right capitate'],
      ['', 'Hamato', null, 'Right hamate'],
    ],
    html: (c) => {
      const M = c.data.med.punho[c.st.prego],
        it = [
          ['median nerve', 'Nervo mediano*'],
          ['ulnar nerve', 'Nervo ulnar*'],
          ['ulnar artery', 'Artéria ulnar'],
          ['radial artery', 'Artéria radial'],
          ['flexor pollicis longus', 'Tendão do flexor longo do polegar'],
          ['flexor digitorum superficialis', 'Flexor superficial dos dedos'],
          ['flexor digitorum profundus', 'Flexor profundo dos dedos'],
          ['lunate', 'Osso semilunar'],
          ['scaphoid', 'Osso escafoide'],
        ]
          .map((x) => [...x, Math.max(0, M[x[0]] - 4)])
          .sort((a, b) => a[2] - b[2]),
        X = {
          fossa: [
            'Na fossa do escafoide, o modelo reproduz o que o artigo descreve',
            'Do lado do polegar, onde o escafoide se apoia no rádio. É o local que o artigo descreve na p. 9, embora também o chame de “fossa de Destot”.',
            '<b>Coincide com o artigo.</b> Aqui o prego encosta no nervo mediano e no tendão do flexor longo do polegar, e deixa a artéria radial a cerca de 1 cm. O tendão vem do atlas; o percurso do nervo foi traçado para este modelo.',
          ],
          radio: [
            'Entre escafoide e semilunar, o prego passa rente ao nervo mediano',
            'Na linha entre o rádio e a primeira fileira do carpo, no meio do punho.',
            '<b>Coincide em parte.</b> A artéria radial fica preservada. O nervo mediano escapa por poucos milímetros, e o tendão do polegar fica fora do trajeto.',
          ],
          destot: [
            'No espaço de Destot, o prego passa longe do nervo mediano',
            'Entre capitato, hamato, semilunar e piramidal, do lado do dedo mínimo. É o ponto que a literatura chama de Destot.',
            '<b>Não coincide.</b> Neste ponto o risco maior é do nervo e da artéria ulnares. O nervo mediano e o tendão do polegar ficam fora do trajeto.',
          ],
        }[c.st.prego];
      return `<h2>${X[0]}</h2>
  <div class="seg"><button data-set="prego:fossa">Fossa do escafoide</button><button data-set="prego:radio">Escafoide e semilunar</button><button data-set="prego:destot">Espaço de Destot</button></div>
  <p>${X[1]}</p>
  <h3>Distância da borda do prego</h3>
  <ul class="rows">${it.map((x) => `<li><button data-hl="^Right ${x[0]}$"><span>${x[1]}</span><span>${x[2] <= 0 ? 'atingido' : mm(x[2])}</span><i><i class="${x[2] <= 0 ? 't' : ''}" style="width:${x[2] <= 0 ? 100 : Math.min(100, (x[2] / 28) * 100)}%"></i></i></button></li>`).join('')}</ul>
  <span class="src">Medido no modelo, punho direito, haste de 8 mm de lado (medida suposta). *Nervos traçados para este modelo; margem de alguns milímetros.</span>
  <label class="sl" for="comp"><span>Comprimento do prego</span><span id="compv"></span><input id="comp" type="range" min="13" max="18" step="0.5" value="${c.st.comp}"></label>
  <p id="compt"></p><span class="src">13 a 18 cm: artigo, p. 8</span>
  <h3>O que o artigo afirma</h3>
  <p>Lesão do nervo mediano, com dor irradiada aos três primeiros dedos; artéria radial em geral preservada; e tendão do flexor longo do polegar transfixado (p. 9).</p>
  <p class="note">${X[2]}</p>`;
    },
  },

  {
    id: 'pes',
    nome: 'Pés',
    t: 1,
    r: 0,
    cross: 1,
    half: 0,
    on: 'pele osso art ner lig',
    skin: 0.26,
    nails: 1,
    hl: /(second|third) metatarsal|calcaneus/,
    cam: { foot: 1, dir: [0.75, 0.18, 1], h: 0.46, w: 0.4 },
    lab: [
      ['', '2.º metatarso', null, 'Right second metatarsal bone'],
      ['', '3.º metatarso', null, 'Right third metatarsal bone'],
      ['', 'Calcâneo direito', null, 'Right calcaneus'],
      ['', 'Calcâneo esquerdo', null, 'Left calcaneus'],
    ],
    html: (c) => {
      const P = c.data.med.pe,
        e = (P.R + P.L) / 10,
        Y = c.st.pe === 'yeho';
      return `<h2>${Y ? 'No achado de Yehohanan, o prego atravessou o calcanhar de lado' : 'Um prego só atravessa os dois pés'}</h2>
  <div class="seg"><button data-set="pe:artigo">Artigo: frontal</button><button data-set="pe:yeho">Yehohanan: lateral</button></div>
  ${
    Y
      ? `<p>Em Giv’at ha-Mivtar, um prego de 11,5 cm entrou pela lateral do calcâneo direito, com restos de madeira presos (p. 14). Isso sugere pés fixados nas laterais do poste.</p>
  <div class="big"><div><b>11,5 cm</b>comprimento do prego</div><div><b>${n1(c.data.med.calc)} cm</b>largura do calcanhar no modelo</div></div>
  <p class="note">Aqui só o prego muda. O corpo continua na pose do artigo, para você comparar o ponto de entrada: osso denso do calcanhar, em vez do vão entre metatarsos.</p>`
      : `<p>O artigo situa o prego entre o 2.º e o 3.º metatarso, com os pés sobrepostos e os joelhos semifletidos (p. 9).</p>
  <div class="big"><div><b>${n1(e)} cm</b>espessura dos dois pés no trajeto</div><div><b>${n1(13 - e)} a ${n1(18 - e)} cm</b>que sobram para a madeira</div></div>
  <span class="src">Medido no modelo, com pregos de 13 a 18 cm (p. 8)</span>
  <p>O vão entre os metatarsos é estreito: no pé direito, os ossos ficam a ${mm(P.Rnear['Right third metatarsal bone'])} e ${mm(P.Rnear['Right second metatarsal bone'])} do eixo do prego. Uma haste de 8 mm já os afastaria ou lascaria.</p>
  <p class="note">Apoiar-se nesse prego é o que permitiria erguer o corpo. O artigo associa a posição a contrações tetânicas de gastrocnêmios, tibiais e flexores plantares (p. 9).</p>`
  }`;
    },
  },

  {
    id: 'resp',
    nome: 'Respiração',
    t: 1,
    r: null,
    cross: 1,
    half: 0,
    only: /intercostal|Diaphragm/,
    on: 'pele osso mus ner pano',
    skin: 0.2,
    sim: 1,
    nails: 1,
    hl: /intercostal|Diaphragm|brachial plexus/,
    cam: { at: [0, 1.79, 0], dir: [0.3, 0.04, 1], h: 1.95, w: 1.6 },
    lab: [
      ['', 'Diafragma', null, 'Diaphragm'],
      ['', 'Plexo braquial C5–T1', null, 'Right brachial plexus'],
    ],
    html: (c) => `<h2>Quanto menos apoio nos pés, mais peso nos punhos</h2>
  <label class="sl" for="apoio"><span>Peso apoiado nos pés</span><span id="apoiov"></span><input id="apoio" type="range" min="0" max="90" value="${c.st.apoio}"></label>
  <label class="sl" for="massa"><span>Massa do corpo</span><span id="massav"></span><input id="massa" type="range" min="50" max="95" value="${c.st.massa}"></label>
  <button id="play" class="b" style="width:100%;margin-top:10px">Animar subida e descida</button>
  <div class="big"><div><b id="oT"></b>força em cada punho</div><div><b id="oF"></b>força no prego dos pés</div><div><b id="oA"></b>braços acima da horizontal</div></div>
  <p id="oX"></p>
  <span class="src">Cálculo deste projeto, não do artigo: T = m(1 − f) ÷ (2 sen α), em quilogramas-força. A ligação entre apoio e altura do corpo é uma simplificação.</span>
  <h3>O que o artigo descreve</h3>
  <p>A tração dos braços favorece subluxação do ombro, estira as raízes C5 a T1 e limita os intercostais. O diafragma assume quase todo o trabalho (p. 10).</p>
  <h3>Por que a asfixia sozinha é contestada</h3>
  <p>O próprio artigo registra que voluntários suspensos mantiveram a ventilação por até 20 minutos, mesmo sem apoio nos pés (p. 11). McGovern também sustenta que voluntários presos a cruzes não conseguem estender as pernas para se erguer (<a href="https://www.ncregister.com/blog/another-doctor-at-calvary">National Catholic Register</a>).</p>
  <p class="note">Leia a animação como a hipótese clássica posta em movimento, não como fato demonstrado.</p>`,
  },

  {
    id: 'lanca',
    nome: 'Lança',
    t: 1,
    r: 0,
    cross: 1,
    half: 0,
    on: 'pele osso org',
    skin: 0.26,
    spear: 1,
    hl: /^Wall of|^Cavity of right|Pericardial|Right lung surface|^Right (fifth|sixth) rib$|coronary/,
    cam: { seg: 'thorax', off: [-0.03, 0.16, 0.05], dir: [-0.75, 0.12, 1], h: 0.52, w: 0.5 },
    lab: [
      ['', '5.ª costela', null, 'Right fifth rib'],
      ['', '6.ª costela', null, 'Right sixth rib'],
      ['', 'Pericárdio', null, 'Pericardial sac'],
      ['', 'Pulmão direito', null, 'Right lung surface'],
    ],
    html: (c) => {
      const N = {
          'Right external oblique': 'Oblíquo externo',
          'Abdominal part of right pectoralis major': 'Peitoral maior',
          'internal intercostal muscle': 'Intercostal interno',
          'innermost intercostal muscle': 'Intercostal íntimo',
          Diaphragm: 'Cúpula do diafragma',
          'Right lung surface': 'Pulmão direito*',
          'Pericardial sac': 'Pericárdio*',
          'Wall of ventricle': 'Parede do ventrículo direito',
          'Cavity of right ventricle': 'Interior do ventrículo direito',
        },
        H = c.data.med.lanca.hits.filter((h) => N[h[1]]),
        mx = H[H.length - 1][0];
      return `<h2>A lâmina precisa entrar ${Math.round(mx / 10)} cm para chegar ao coração</h2>
  <p>O artigo propõe entrada pelo quinto espaço intercostal direito, atingindo pericárdio e ventrículo direito (p. 14). O modelo traça esse caminho no atlas e mede o que ele cruza:</p>
  <ul class="rows">${H.map((h) => `<li><button data-hl="^${h[1]}$"><span>${N[h[1]]}</span><span>${n1(h[0] / 10)} cm</span><i><i class="${/ventr|Peric|lung/.test(h[1]) ? 't' : ''}" style="width:${(h[0] / mx) * 100}%"></i></i></button></li>`).join('')}</ul>
  <span class="src">Profundidade a partir da pele, medida no modelo. O ângulo é o da linha reta até o centro do ventrículo direito. *Reconstruídos para este modelo.</span>
  <h3>Sangue e água</h3>
  <p>Para o artigo, o relato de João 19,34 é compatível com hemopericárdio somado a derrame pleural (p. 14).</p>
  <p class="note">A ordem das camadas explica a hipótese do artigo: antes do coração, a lâmina passa pelo tórax direito, onde estaria o derrame pleural. O corpo do atlas está em expiração. Com o pulmão mais cheio ou outro ângulo, as profundidades mudam.</p>`;
    },
  },

  {
    id: 'critica',
    nome: 'Pontos a revisar',
    t: 1,
    r: 0,
    cross: 1,
    half: 1,
    on: 'pele osso mus art ner org lig pano',
    skin: 0.3,
    hl: null,
    cam: { at: [0, 1.75, 0], dir: [-0.5, 0.05, 1], h: 1.95, w: 1.75 },
    lab: [],
    html: () => `<h2>Seis pontos do artigo pedem cuidado</h2>
  <p>Apareceram ao transformar o texto em geometria. Vale conferir antes de citar.</p>
  <ul class="crit">
  <li><b>Destot não é a fossa do escafoide</b>O artigo iguala as duas (p. 9). A literatura situa o espaço de Destot do lado do dedo mínimo, onde o nervo mediano não passa (<a href="https://library.biblicalarchaeology.org/article/two-questions-about-crucifixion/">Biblical Archaeology Society</a>; <a href="https://shroud.com/zugibe.htm">Zugibe</a>). No modelo, as lesões descritas só aparecem juntas na fossa do escafoide: a anatomia se sustenta, o nome não. <button class="b q" data-go="punho">Ver no punho</button></li>
  <li><b>Yehohanan não prova pregos nos punhos</b>A introdução diz que o achado mostra pregos em punhos e tornozelos (p. 3), mas a p. 14 descreve só o calcâneo. Zias e Sekeles não viram marca convincente no antebraço e propuseram braços amarrados (<a href="https://en.wikipedia.org/wiki/Jehohanan">resumo</a>). <button class="b q" data-go="pes">Ver no pé</button></li>
  <li><b>Erguer-se serve para expirar ou inspirar?</b>A p. 10 diz que o movimento possibilita a expiração. A p. 13 diz que era necessário “para cada inspiração”. A hipótese clássica fala em expiração.</li>
  <li><b>McGovern et al. é uma revisão</b>A metodologia a chama de “estudo revisional” (p. 4), mas a p. 11 cita “experimentos” dos autores. O <a href="https://doi.org/10.1177/00243639221116217">título</a> é “An Appraisal of the Evidence”.</li>
  <li><b>Resumo e discussão divergem sobre a hipóxia</b>O resumo diz que modelos de suspensão confirmam hipóxia (p. 1). A p. 11 relata ventilação mantida por até 20 minutos.</li>
  <li><b>A Figura 4 mostra outra cruz</b>O texto defende a cruz em T (p. 7), mas a ilustração da p. 10 traz o poste acima da trave. <button class="b q" data-go="cruz">Comparar</button></li>
  </ul>
  <h3>Limites deste modelo</h3>
  <p>Um só corpo de referência, sem deslocamento de tecidos quando o prego entra. Nervos periféricos, superfície dos pulmões, pericárdio, reto do abdome, latíssimo do dorso e pano foram reconstruídos para este modelo. Serve para estudo e ensino, não como laudo.</p>
  <h3>Créditos</h3>
  <p>Anatomia: BodyParts3D, © The Database Center for Life Science, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, nas versões de Human Atlas, Dagno e Open Anatomy 3D. Malhas simplificadas, repostas em pose e completadas para este trabalho. Artigo: DOI <a href="https://doi.org/10.21472/bjbs.v12n27-014">10.21472/bjbs.v12n27-014</a>.</p>`,
  },
];
function lista(a) {
  return `<ul class="rows">${a.map((x) => `<li><button data-hl="${x[0]}"><span>${x[1]}</span><span>isolar</span></button></li>`).join('')}</ul>`;
}
