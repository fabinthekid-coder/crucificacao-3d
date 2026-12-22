# Créditos e licenças

O **código** deste repositório está sob a [licença MIT](LICENSE).

Os **dados anatômicos** (`dados/`) e as **imagens** (`docs/`) são obras adaptadas e seguem a licença [Creative Commons Atribuição 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Quem reutilizar precisa manter este crédito:

> Anatomia: BodyParts3D, © The Database Center for Life Science (CC BY 4.0), nas versões de @dagno/anatomy-model (Human Atlas), open-anatomy-3d e abussola-med-models. Malhas simplificadas, repostas em pose e completadas por este projeto.

## Fontes

| Fonte | O que foi usado | Licença |
|---|---|---|
| [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/) | Origem das malhas | CC BY 4.0 |
| [@dagno/anatomy-model](https://github.com/dagno-labs/anatomy-model) 0.1.2 | Ossos, músculos, vasos, nervos, órgãos e pele | CC BY 4.0 |
| [open-anatomy-3d](https://github.com/MervinR07/open-anatomy-3d) 0.1.0 | Árvore brônquica e fígado | MIT e CC BY 4.0 |
| [abussola-med-models](https://www.abussoladraw.com.br/med.html) 1.2.0 | Nomes em português | CC BY 4.0 |
| [three.js](https://threejs.org) r147 | Renderização, carregado do CDN | MIT |

## O que foi alterado

- As malhas foram selecionadas, simplificadas e reunidas em um único arquivo comprimido.
- Cada vértice recebeu pesos de 49 segmentos, para o corpo poder mudar de pose.
- Estruturas ausentes no atlas foram **reconstruídas por aproximação**: nervos mediano, ulnar e radial, plexo braquial, nervos auriculotemporal, zigomaticotemporal, occipitais, fibular profundo e plantares, superfície dos pulmões, pericárdio, reto do abdome e latíssimo do dorso. O pano de cintura também foi modelado. No modelo, elas aparecem com o aviso "reconstruído".

## Artigo de base

Santos, E. F. dos; Fernandez, R. da S.; Silva, M. D. Anatomofisiologia da Crucificação de Jesus: Revisão Crítica sob a Perspectiva Médico-Científica. *Brazilian Journal of Biological Sciences*, v. 12, n. 27, p. 1-18, 2025. DOI [10.21472/bjbs.v12n27-014](https://doi.org/10.21472/bjbs.v12n27-014).

O artigo não está incluído neste repositório. Este projeto é independente e não tem vínculo com os autores.
