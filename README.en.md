[![3D model of the body on the cross: bones and nerves on one side, muscles on the other](docs/geral.jpg)](https://fabinthekid-coder.github.io/crucificacao-3d/)

# Anatomy of the crucifixion in 3D

An interactive anatomical model that turns a scientific article into geometry and checks its claims by measurement. The interface is in Portuguese.

**[Open the model in your browser](https://fabinthekid-coder.github.io/crucificacao-3d/)**, on desktop or mobile, with nothing to install.

[Português](README.md)

It starts from the review *Anatomofisiologia da Crucificação de Jesus* by Santos, Fernandez and Silva ([Braz. J. Biol. Sci., 2025](https://doi.org/10.21472/bjbs.v12n27-014)). The model holds 820 named structures across ten screens, and each fact cites its page in the article.

## Findings

- **Wrist:** the injuries the article describes occur together only at the scaphoid fossa. The nail meets the median nerve and the flexor pollicis longus tendon and clears the radial artery by about 1 cm. This does not happen at Destot's space, which the article treats as the same place.
- **Lance:** about 12 cm from skin to right ventricle through the fifth intercostal space, crossing the right lung.
- **Feet:** 9.5 cm of tissue along the nail path, which leaves 3.5 to 8.5 cm of a 13 to 18 cm nail for the wood.
- **Load:** about 83 kgf per wrist with no foot support, for a 70 kg body with the arms 25° above horizontal. This is the project's own calculation, not a figure from the article.

## How it works

- **Data pipeline** (Python, NumPy, SciPy, Node): selects and simplifies atlas meshes, reconstructs missing structures, computes skinning weights and measures distances. Output: 491,393 triangles in 3.5 MB.
- **Kinematics** (JavaScript): inverse kinematics keeps wrists and feet on the nails while the body moves.
- **Rendering** (three.js, GLSL): dual-quaternion skinning on the GPU and picking by structure.
- **Tests:** mesh integrity, pose, published measurements and a browser run.

```bash
npm start
```

```bash
npm install && npm test
```

## Limits

This is teaching material, not a forensic report. The body is a generic atlas. Several structures, including the arm nerves, lung surface, pericardium and latissimus dorsi, were reconstructed and are labelled as such.

## Credits

A project by Fábio Ferreira Filho, developed with Claude Code. Anatomy: BodyParts3D, © The Database Center for Life Science, CC BY 4.0. Code under [MIT](LICENSE); data and images under CC BY 4.0. Sources and changes are in [CREDITOS.md](CREDITOS.md).
