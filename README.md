[![Modelo 3D do corpo na cruz: ossos e nervos de um lado, musculatura do outro](docs/geral.jpg)](https://fabinthekid-coder.github.io/crucificacao-3d/)

# Anatomia da crucificação em 3D

Um modelo anatômico interativo que transforma um artigo científico em geometria e confere, por medição, o que ele afirma.

**[Abrir o modelo no navegador](https://fabinthekid-coder.github.io/crucificacao-3d/)**, no computador ou no celular, sem instalar nada.

[![Validação](https://github.com/fabinthekid-coder/crucificacao-3d/actions/workflows/validar.yml/badge.svg)](https://github.com/fabinthekid-coder/crucificacao-3d/actions/workflows/validar.yml)

[Resultados](#o-que-o-modelo-mostrou) · [Como rodar](#como-rodar) · [Como funciona](#como-funciona) · [Testes](#testes) · [Limites](#limites) · [English](README.en.md)

O ponto de partida é a revisão *Anatomofisiologia da Crucificação de Jesus*, de Santos, Fernandez e Silva ([Braz. J. Biol. Sci., 2025](https://doi.org/10.21472/bjbs.v12n27-014)). O modelo reúne 820 estruturas do corpo humano, com nomes em português, e percorre dez telas: do Getsêmani à lança, mais uma lista de pontos do artigo que pedem revisão. Cada dado traz a página de origem.

## O que o modelo mostrou

| Pergunta | Resposta medida no modelo |
|---|---|
| Onde o prego do punho causa as lesões descritas? | Só na fossa do escafoide: atinge o nervo mediano e o tendão do flexor longo do polegar e deixa a artéria radial a cerca de 1 cm. No espaço de Destot, que o artigo trata como sinônimo, isso não acontece. |
| Quanto a lança precisa entrar? | Cerca de 12 cm da pele ao ventrículo direito, pelo quinto espaço intercostal, cruzando o pulmão direito. |
| Um prego atravessa os dois pés? | Sim. Os pés somam 9,5 cm no trajeto. Pregos de 13 a 18 cm deixam de 3,5 a 8,5 cm para a madeira. |
| Quanto peso vai para os punhos? | Sem apoio nos pés, cerca de 83 kgf em cada um, para um corpo de 70 kg com os braços a 25° acima da horizontal. |

O último valor é um cálculo deste projeto, `T = m(1 − f) ÷ (2 sen α)`, e não um dado do artigo.

| | |
|---|---|
| ![Prego na fossa do escafoide](docs/punho.jpg) | ![Trajeto da lança](docs/lanca.jpg) |
| ![Simulador de apoio nos pés](docs/resp.jpg) | ![Musculatura do dorso](docs/flag.jpg) |

## O que dá para fazer

- Girar e aproximar o corpo, tocar em uma estrutura para saber o nome, isolar ou ocultar.
- Ligar e desligar pele, músculos, ossos, artérias, veias, nervos, órgãos e ligamentos.
- Comparar três posições do prego no punho e ver as distâncias.
- Simular o apoio nos pés e acompanhar a força nos punhos.
- Seguir o trajeto da lança, camada por camada.

## Como rodar

Para usar, basta [abrir a página](https://fabinthekid-coder.github.io/crucificacao-3d/). Para rodar uma cópia local, o site é estático e não precisa de compilação.

```bash
git clone https://github.com/fabinthekid-coder/crucificacao-3d.git
```

```bash
cd crucificacao-3d && npm start
```

Depois abra `http://localhost:8080`. O three.js e as fontes vêm da internet.

## Como funciona

**Dados.** O `pipeline/` lê os atlas originais, seleciona e simplifica as malhas, reconstrói o que falta e calcula a que segmento do corpo cada vértice pertence. O resultado tem 247.775 vértices e 491.393 triângulos em 3,5 MB.

**Pose.** O corpo sai da posição em pé e vai para a cruz em tempo real. Punhos e pés ficam presos aos pregos, e a cinemática inversa resolve cotovelos e joelhos. A deformação usa quatérnios duais na placa de vídeo, para as articulações não achatarem.

**Medidas.** Distâncias e profundidades são calculadas sobre as superfícies do atlas, e não estimadas a olho.

| Pasta | Conteúdo |
|---|---|
| `index.html`, `js/` | Página, cinemática (`rig.js`), textos das telas (`etapas.js`) e visualizador (`app.js`) |
| `dados/` | Catálogo das estruturas, medidas e malha comprimida |
| `pipeline/` | Geração dos dados a partir dos atlas |
| `testes/` | Testes de dados, pose, medidas e navegador |

Para gerar os dados de novo, com Node 20+ e Python 3.12+:

```bash
pip install -r pipeline/requirements.txt
```

```bash
./pipeline/executar.sh
```

## Testes

```bash
npm install && npm test
```

Conferem se a malha bate com o catálogo, se punhos e pés não saem dos pregos durante o movimento, se nenhuma malha se rasga na pose e se as medidas anatômicas da tabela acima continuam valendo. O comando abaixo abre a página no Chromium, percorre as dez telas e usa os controles:

```bash
npx playwright install chromium && npm run test:navegador
```

## Limites

- É material de estudo e ensino, não um laudo. O corpo é um atlas genérico, não um retrato.
- O atlas não tem todas as estruturas. Os nervos dos braços, a superfície dos pulmões, o pericárdio e o latíssimo do dorso, entre outros, foram reconstruídos e aparecem com esse aviso. A posição do nervo mediano tem margem de alguns milímetros.
- Os tecidos não se deslocam quando o prego entra.
- A relação entre apoio nos pés e altura do corpo é uma simplificação. A hipótese de que a vítima se erguia para respirar é contestada, e a página explica por quê.

## Créditos

Projeto de Fábio Ferreira Filho, desenvolvido com o Claude Code.

Anatomia: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Código sob licença [MIT](LICENSE); dados e imagens sob CC BY 4.0. Fontes e alterações em [CREDITOS.md](CREDITOS.md).
