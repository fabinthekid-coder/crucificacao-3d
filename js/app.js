{
  const $ = (i) => document.getElementById(i),
    { V, Q, CROSS } = RIG,
    stage = $('stage'),
    rm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const st = {
    e: 0,
    t: 1,
    r: 0,
    t1: 1,
    r1: 0,
    prego: 'fossa',
    pe: 'artigo',
    comp: 15,
    apoio: 0,
    massa: 70,
    immissa: 0,
    sedile: 0,
    play: false,
    half: 1,
    lab: 1,
    skin: 0.3,
    skin1: 0.3,
    on: {},
    hl: null,
    hide: new Set(),
    iso: null,
    sel: -1,
  };
  const LAY = [
    ['pele', 'Pele', '#d9c9e6'],
    ['mus', 'Músculos', '#b5433f'],
    ['osso', 'Ossos', '#ece2cb'],
    ['art', 'Artérias', '#e0322f'],
    ['vei', 'Veias', '#5b86c9'],
    ['ner', 'Nervos', '#ffd23f'],
    ['org', 'Órgãos', '#c98383'],
    ['lig', 'Ligamentos', '#cfd3c0'],
  ];
  let data,
    D,
    rig,
    PS,
    scene,
    cam,
    ren,
    ctl,
    ptex,
    pdat,
    dirty = 2,
    meshes = {},
    U,
    props = {},
    pick,
    need = true,
    fly = null,
    lastR = -1,
    lastT = -1;

  async function load() {
    const [m, b] = await Promise.all([
      fetch('dados/anatomia.json').then(ok),
      fetch('dados/malha.json').then(ok),
    ]);
    data = await m.json();
    const TOT = 3515086,
      rd = b.body.getReader(),
      ch = [];
    let n = 0;
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      ch.push(value);
      n += value.length;
      $('lbar').style.width = Math.min(100, (n / TOT) * 100) + '%';
      $('ltxt').textContent = `Carregando o modelo anatômico: ${(n / 1e6).toFixed(1).replace('.', ',')} MB`;
    }
    // malha.json: gzip em base64, um trecho por linha
    const parts = JSON.parse(await new Blob(ch).text()).map((t) =>
      Uint8Array.from(atob(t), (c) => c.charCodeAt(0)),
    );
    const blob = await new Response(
      new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip')),
    ).blob();
    D = RIG.decode(new Uint8Array(await blob.arrayBuffer()), data);
    rig = RIG.Rig(data);
    data.med.calc = Math.abs(data.nail.Rcalc[0] - data.nail.RcalcIn[0]) * 100;
  }
  const ok = (r) => {
    if (!r.ok) throw new Error(r.status);
    return r;
  };

  // ---------- shaders: pele por quatérnio dual, cor por estrutura
  const VS = `precision highp float;precision highp int;
in vec4 bi;in vec4 bw;in float pid;uniform vec4 uDQ[98];uniform float uB;uniform sampler2D uP;
out vec3 vN;out vec3 vV;out vec3 vR;flat out vec4 vC;flat out float vI;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){ivec4 b=ivec4(bi+.5);vec4 q0=uDQ[b.x*2],r=vec4(0),d=vec4(0);float th=0.;
for(int k=0;k<4;k++){float w=bw[k];vec4 q=uDQ[b[k]*2];if(b[k]==2)th+=w;w*=dot(q,q0)<0.?-1.:1.;r+=q*w;d+=uDQ[b[k]*2+1]*w;}
float l=length(r);r/=l;d/=l;vec3 p=position;p+=uB*th*vec3(p.x*.035,0.,(p.z+.05)*.06);
vec3 T=2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));vec4 mv=modelViewMatrix*vec4(rot(r,p)+T,1.);
vN=normalMatrix*rot(r,normal);vV=-mv.xyz;vR=position;vI=pid;vC=texelFetch(uP,ivec2(int(pid+.5),0),0);gl_Position=projectionMatrix*mv;if(vC.a<.1)gl_Position=vec4(2.,2.,2.,1.);}`;
  const FS = `precision highp float;in vec3 vN;in vec3 vV;in vec3 vR;flat in vec4 vC;flat in float vI;uniform float uDim,uHalf,uSkin,uMode;uniform vec3 uBg;out vec4 o;
void main(){if(uHalf>.5&&vR.x<-.002)discard;vec3 n=normalize(vN),v=normalize(vV);float f=dot(n,v);if(uMode<1.5&&f<0.){n=-n;f=-f;}
if(uMode>2.5){float i=floor(vI+.5)+1.;o=vec4(mod(i,256.)/255.,floor(i/256.)/255.,0.,1.);return;}
vec3 L=normalize(vec3(-.45,.75,.65)),L2=normalize(vec3(.8,.1,.35));float a=max(dot(n,L),0.),b=max(dot(n,L2),0.);bool hi=vC.a>.9;
if(uMode>1.5){float e=pow(1.-clamp(f,0.,1.),1.4);vec3 k=vC.rgb*(.45+.5*a+.2*b);o=vec4(k,(hi?.62:.30)+.5*e);return;}
if(uMode>.5){float e=pow(1.-clamp(f,0.,1.),1.6);float al=mix(uSkin*(.22+1.5*e),1.,smoothstep(.7,1.,uSkin));vec3 c=mix(vec3(.93,.84,.95),vec3(.83,.66,.58),smoothstep(.45,.9,uSkin));o=vec4(c*(.5+.5*a+.2*b)+e*.10,min(al,1.));return;}
vec3 c=vC.rgb;vec3 h=normalize(L+v);float s=pow(max(dot(n,h),0.),28.)*.16;vec3 k=c*(.30+.78*a+.22*b*vec3(.8,.75,1.))+s;k*=.52+.48*smoothstep(0.,.55,f);
if(hi)k=k*1.12+c*.10;else if(uDim>.01){float g=dot(k,vec3(.3,.59,.11));k=mix(k,mix(vec3(g)*vec3(1.02,.97,1.06),k,.28)*.80,uDim);}
o=vec4(k,1.);}`;
  const col = (h) => {
    const c = new THREE.Color(h);
    return [c.r * 255, c.g * 255, c.b * 255];
  };
  const BASE = {
    pele: '#d8c6dd',
    mus: '#a94440',
    lig: '#d5d3bd',
    osso: '#e8ddc3',
    art: '#d8302c',
    vei: '#4f7cc0',
    ner: '#ffd23f',
    org: '#b96a63',
    pul: '#e7a9ad',
    pano: '#d8d0c2',
  };
  const ORG = [
    [/lung/i, '#d7a3a6'],
    [/Liver/, '#7f3c36'],
    [/Wall of|Cavity/, '#b23a3c'],
    [/Cavity/, '#7a1520'],
    [/Pericard/, '#d9b7a0'],
    [/kidney/, '#8c4a42'],
    [/Spleen/, '#6d3450'],
    [/Trachea|bronch/, '#cfd6d8'],
    [/Diaphragm/, '#c25a4c'],
  ];
  function initGL() {
    ren = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
    ren.setPixelRatio(Math.min(devicePixelRatio, 2));
    ren.setClearColor('#1c1326');
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(28, 1, 0.05, 30);
    ctl = new THREE.OrbitControls(cam, $('gl'));
    ctl.enableDamping = !rm;
    ctl.dampingFactor = 0.12;
    ctl.minDistance = 0.25;
    ctl.maxDistance = 12;
    ctl.zoomSpeed = 0.8;
    ctl.addEventListener('change', () => (need = true));
    ctl.addEventListener('start', () => (fly = null));
    const a = new THREE.BufferAttribute(D.pos, 3),
      at = {
        position: a,
        normal: new THREE.BufferAttribute(D.nor, 4, true),
        bi: new THREE.BufferAttribute(D.bi, 4),
        bw: new THREE.BufferAttribute(D.bw, 4, true),
        pid: new THREE.BufferAttribute(D.pid, 1),
      },
      ix = new THREE.BufferAttribute(D.idx, 1);
    // normal é lido como vec3
    pdat = new Uint8Array(1024 * 4);
    ptex = new THREE.DataTexture(pdat, 1024, 1, THREE.RGBAFormat);
    ptex.magFilter = ptex.minFilter = THREE.NearestFilter;
    U = {
      uDQ: { value: new Float32Array(98 * 4) },
      uB: { value: 0 },
      uP: { value: ptex },
      uSkin: { value: 0.3 },
      uDim: { value: 0 },
      uBg: { value: new THREE.Color('#1c1326') },
    };
    const mat = (mode, half, o) =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: VS,
        fragmentShader: FS,
        uniforms: { ...U, uMode: { value: mode }, uHalf: half },
        side: THREE.DoubleSide,
        ...o,
      });
    const H0 = { value: 0 },
      H1 = (props.half = { value: 1 });
    data.layers.forEach((l, i) => {
      const ps = D.parts.filter((p) => p.layer === l);
      if (!ps.length) return;
      const g = new THREE.BufferGeometry();
      for (const k in at) g.setAttribute(k, at[k]);
      g.setIndex(ix);
      const e = ps[ps.length - 1];
      g.setDrawRange(ps[0].f0 * 3, (e.f0 + e.nf - ps[0].f0) * 3);
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0), 5);
      const add = (m, o) => {
        const x = new THREE.Mesh(g, m);
        x.renderOrder = o;
        x.frustumCulled = false;
        scene.add(x);
        (meshes[l] = meshes[l] || []).push(x);
      };
      if (l === 'pul') {
        add(mat(2, H0, { transparent: true, side: THREE.FrontSide }), 6);
      } else if (l === 'pele') {
        add(mat(0, H0, { colorWrite: false, transparent: true, side: THREE.FrontSide }), 8);
        add(mat(1, H0, { transparent: true, depthWrite: false, side: THREE.FrontSide }), 9);
      } else add(mat(0, l === 'mus' ? H1 : H0), 1);
      const pm = new THREE.Mesh(g, mat(3, l === 'mus' ? H1 : H0, {}));
      pm.frustumCulled = false;
      pm.userData.l = l;
      (props.pick = props.pick || new THREE.Scene()).add(pm);
    });
    pick = new THREE.WebGLRenderTarget(1, 1);
    scene.add(new THREE.HemisphereLight('#efe6ff', '#3a2a3c', 0.75));
    const k = new THREE.DirectionalLight('#fff4e4', 1.05);
    k.position.set(-1.5, 3.5, 3);
    scene.add(k);
    const k2 = new THREE.DirectionalLight('#c9b6ff', 0.35);
    k2.position.set(3, 1, 1);
    scene.add(k2);
    build();
    paint();
    new ResizeObserver(size).observe(stage);
    size();
  }
  function size() {
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    ren.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    need = true;
    if (!ctl.userMoved) frame(true);
  }

  // ---------- objetos
  function wood(w, h, d) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#7a5840';
    g.fillRect(0, 0, 256, 1024);
    let s = 7;
    const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 230; i++) {
      const x = R() * 256,
        dk = R() > 0.42;
      g.strokeStyle = dk ? `rgba(45,27,20,${0.1 + R() * 0.3})` : `rgba(190,150,115,${0.05 + R() * 0.16})`;
      g.lineWidth = 0.6 + R() * 2.6;
      g.beginPath();
      g.moveTo(x, 0);
      for (let y = 0; y <= 1024; y += 64) g.lineTo(x + Math.sin(y / 130 + i) * 4 + R() * 3, y);
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const x = 30 + R() * 200,
        y = R() * 1024;
      for (let k = 9; k > 0; k--) {
        g.strokeStyle = `rgba(40,22,16,${0.1 + (9 - k) * 0.05})`;
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x, y, k * 2.2, k * 5, 0, 0, 7);
        g.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ map: t, transparent: true }),
    );
    return m;
  }
  const iron = new THREE.MeshPhongMaterial({ color: '#777a86', specular: '#ffffff', shininess: 60 });
  function nail(len, s = 0.008) {
    // ponta em -z, cabeça em z=0
    const g = new THREE.Group(),
      sh = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.7071, s * 0.7071 * 0.55, len * 0.82, 4, 1), iron),
      tip = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.7071 * 0.55, 0.0004, len * 0.18, 4), iron),
      hd = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.95, s * 1.15, 0.005, 8), iron);
    for (const [m, y] of [
      [sh, -len * 0.41],
      [tip, -len * 0.91],
      [hd, 0.003],
    ]) {
      m.position.y = y;
      m.rotation.y = Math.PI / 4;
      g.add(m);
    }
    const o = new THREE.Group();
    g.rotation.x = Math.PI / 2;
    o.add(g);
    return o;
  }
  function build() {
    const C = CROSS,
      z = C.front - C.sd / 2,
      X = (props.cross = new THREE.Group());
    scene.add(X);
    const s = wood(C.sw, C.H, C.sd);
    s.position.set(0, C.H / 2, z);
    const p = wood(C.ph, C.W, C.pd);
    p.rotation.z = Math.PI / 2;
    p.position.set(0, C.H + C.ph / 2, C.front - C.pd / 2);
    X.add(s, p);
    const im = (props.imm = wood(C.sw, 0.5, C.sd));
    im.position.set(0, C.H + C.ph + 0.25, z);
    X.add(im);
    const se = (props.sed = wood(0.1, 0.34, 0.15));
    se.rotation.set(0, 0, Math.PI / 2);
    X.add(se);
    const gr = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 64),
      new THREE.MeshBasicMaterial({ color: '#2b1e39' }),
    );
    gr.rotation.x = -Math.PI / 2;
    gr.position.y = -0.002;
    props.ground = gr;
    scene.add(gr);
    for (const k of ['Rn', 'Ln', 'Fn', 'Yn']) {
      props[k] = new THREE.Group();
      scene.add(props[k]);
    }
    // coroa
    const K = (props.crown = new THREE.Group()),
      tw = new THREE.MeshLambertMaterial({ color: '#8a6a45' }),
      ring = data.coroa.map((a) => new THREE.Vector3(...a));
    let sd = 3;
    const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 4; k++) {
      const pts = ring.map((v, i) => {
        const a = (i / ring.length) * Math.PI * 2 * 5 + k * 1.57,
          out = new THREE.Vector3(v.x, 0, v.z + 0.02).normalize();
        return v
          .clone()
          .addScaledVector(out, 0.006 + Math.cos(a) * 0.006)
          .add(new THREE.Vector3(0, Math.sin(a) * 0.01, 0));
      });
      K.add(
        new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 220, 0.0028, 6, true),
          tw,
        ),
      );
    }
    const cg = new THREE.ConeGeometry(0.0017, 0.024, 6);
    cg.translate(0, 0.012, 0);
    for (let i = 0; i < 78; i++) {
      const v = ring[i % ring.length],
        out = new THREE.Vector3(v.x, 0, v.z + 0.02).normalize(),
        inn = R() < 0.5,
        d = out
          .clone()
          .multiplyScalar(inn ? -0.55 : 1)
          .add(new THREE.Vector3((R() - 0.5) * 1.2, (R() - 0.5) * 1.7, (R() - 0.5) * 1.2))
          .normalize(),
        m = new THREE.Mesh(cg, tw);
      m.position.copy(v).addScaledVector(out, 0.007);
      m.position.y += (R() - 0.5) * 0.018;
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      K.add(m);
    }
    scene.add(K);
    const sg = new THREE.SphereGeometry(0.0016, 8, 6),
      sm = new THREE.MeshPhongMaterial({ color: '#c4232b', shininess: 80 }),
      I = (props.sweat = new THREE.InstancedMesh(sg, sm, data.suor.length)),
      mx = new THREE.Matrix4();
    data.suor.forEach((a, i) => {
      const k = 0.6 + ((i * 37) % 10) / 14;
      mx.makeScale(k, k * 1.25, k).setPosition(...a);
      I.setMatrixAt(i, mx);
    });
    scene.add(I);
    I.frustumCulled = false;
    I.renderOrder = 10;
    // lança
    const S = (props.spear = new THREE.Group()),
      L = data.med.lanca,
      dir = new THREE.Vector3(...L.dir),
      tipd = L.hits[L.hits.length - 1][0] / 1000 + 0.012;
    const sp = new THREE.Group();
    const bl = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.2, 4), iron);
    bl.scale.set(1, 1, 0.28);
    bl.position.y = -0.1;
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.1, 12), iron);
    sock.position.y = -0.24;
    const shf = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.012, 0.75, 12),
      new THREE.MeshLambertMaterial({ color: '#6e5038' }),
    );
    shf.position.y = -0.65;
    sp.add(bl, sock, shf);
    sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    sp.position.set(...L.entry).addScaledVector(dir, tipd);
    S.add(sp);
    scene.add(S);
    // cotas
    const dl = (props.dims = new THREE.Group()),
      lm = new THREE.LineBasicMaterial({ color: '#ffd23f' }),
      ln = (...a) => {
        dl.add(
          new THREE.LineSegments(
            new THREE.BufferGeometry().setFromPoints(a.map((b) => new THREE.Vector3(...b))),
            lm,
          ),
        );
      };
    const ty = C.H + C.ph + 0.1,
      w = C.W / 2,
      zx = C.front;
    ln(
      [-w, ty, zx],
      [w, ty, zx],
      [-w, ty - 0.04, zx],
      [-w, ty + 0.04, zx],
      [w, ty - 0.04, zx],
      [w, ty + 0.04, zx],
    );
    ln([0.34, 0, zx], [0.34, C.H, zx], [0.3, 0, zx], [0.38, 0, zx], [0.3, C.H, zx], [0.38, C.H, zx]);
    scene.add(dl);
    nails();
  }
  function clear(g) {
    while (g.children.length) g.remove(g.children[0]);
  }
  function nails() {
    for (const k of ['R', 'L']) {
      const g = props[k + 'n'],
        N = data.nail,
        o = N[k + st.prego + 'F'];
      clear(g);
      const n = nail(st.comp / 100);
      n.position.set(o[0], o[1], o[2] + 0.004);
      g.add(n);
    }
    clear(props.Fn);
    const n = nail(st.comp / 100);
    n.position.set(0, rig.anchor.nailY, rig.anchor.footTop + 0.004);
    props.Fn.add(n);
    clear(props.Yn);
    const c = data.nail.Rcalc,
      y = nail(0.115);
    y.position.set(c[0] - 0.006, c[1], c[2]);
    y.rotation.y = -Math.PI / 2;
    props.Yn.add(y);
    need = true;
  }
  function attach(g, seg) {
    const q = PS.G[seg],
      p = PS.P[seg];
    g.quaternion.set(...q);
    g.position.set(...V.sub(p, Q.rot(q, rig.J[seg])));
  }

  // ---------- estado visual
  const re = (s) => (s instanceof RegExp ? s : new RegExp(s, 'i'));
  function paint() {
    const E = ETAPAS[st.e],
      hl = st.hl ? re(st.hl) : E.hl,
      iso = st.iso;
    let any = false;
    for (const p of D.parts) {
      let c = BASE[p.layer];
      if (p.layer === 'org' || /Diaphragm/.test(p.en)) for (const [r, k] of ORG) if (r.test(p.en)) c = k;
      let [r, g, b] = col(c);
      const j = ((p.i * 7919) % 97) / 97 - 0.5,
        k = 1 + j * (p.layer === 'mus' ? 0.26 : p.layer === 'osso' ? 0.06 : 0.1);
      r *= k;
      g *= k;
      b *= k;
      let h = hl && hl.test(p.en),
        vis = !st.hide.has(p.i) && (iso === null || iso === p.i || p.layer === 'pele');
      if (p.i === st.sel) h = true;
      if (h) {
        any = true;
        if (st.hl || p.i === st.sel || (p.layer === 'osso' && E.id === 'pes')) {
          if (p.layer !== 'pele' && (st.hl || p.i === st.sel)) [r, g, b] = col('#ffd23f');
        }
      }
      if (p.en === 'Pericardial sac' && E.id !== 'lanca' && !h) vis = false;
      if (E.id === 'lanca' && p.en === 'Pericardial sac' && st.hl && !h) vis = false;
      if (E.id === 'lanca' && /^Left lung surface$|bronch|Stomach|kidney|Spleen/.test(p.en) && !h)
        vis = false;
      const o = p.i * 4;
      pdat[o] = Math.min(255, r);
      pdat[o + 1] = Math.min(255, g);
      pdat[o + 2] = Math.min(255, b);
      pdat[o + 3] = vis ? (h ? 255 : 150) : 0;
    }
    U.uDim.value = any && !(E.nodim && !st.hl) ? 0.55 : 0;
    ptex.needsUpdate = true;
    for (const l in meshes)
      meshes[l].forEach((m, i) => {
        m.visible =
          l === 'pano'
            ? !!st.on.pano
            : l === 'pul'
              ? !!st.on.org
              : l === 'pele'
                ? !!st.on.pele && st.skin > 0.01 && (i || st.skin > 0.001)
                : !!st.on[l];
      });
    // músculos destacados continuam visíveis mesmo com a camada desligada
    if (st.hl || st.sel >= 0)
      D.parts.forEach((p) => {
        const h = p.i === st.sel || (st.hl && re(st.hl).test(p.en));
        if (h && meshes[p.layer] && !st.on[p.layer]) {
          meshes[p.layer].forEach((m) => (m.visible = true));
          D.parts.forEach((q) => {
            if (q.layer === p.layer && !(q.i === st.sel || (st.hl && re(st.hl).test(q.en))))
              pdat[q.i * 4 + 3] = 0;
          });
        }
      });
    if (E.id === 'lanca' && meshes.mus && !st.on.mus && !st.hl && st.sel < 0) {
      meshes.mus.forEach((m) => (m.visible = true));
      D.parts.forEach((q) => {
        if (q.layer === 'mus') pdat[q.i * 4 + 3] = /Diaphragm/.test(q.en) ? 150 : 0;
      });
    }
    if (st.hl && st.on.mus && D.parts.some((p) => p.layer === 'mus' && hl.test(p.en)))
      D.parts.forEach((q) => {
        if (q.layer === 'mus' && !hl.test(q.en)) pdat[q.i * 4 + 3] = 0;
      });
    if (E.only)
      D.parts.forEach((q) => {
        if (q.layer === 'mus' && !E.only.test(q.en) && !st.on.todos) pdat[q.i * 4 + 3] = 0;
      });
    props.half.value = st.half;
    document
      .querySelectorAll('#bar [data-l]')
      .forEach((b) => b.setAttribute('aria-pressed', !!st.on[b.dataset.l]));
    $('half').setAttribute('aria-pressed', !!st.half);
    $('lab').setAttribute('aria-pressed', !!st.lab);
    need = true;
  }
  function show() {
    const E = ETAPAS[st.e],
      c = st.t > 0.6 && E.cross;
    props.cross.visible = c;
    props.ground.visible = true;
    props.imm.visible = !!st.immissa && E.id === 'cruz';
    props.sed.visible = !!st.sedile && E.id === 'cruz';
    const on = c && st.t > 0.97;
    props.Rn.visible = props.Ln.visible = on;
    props.Fn.visible = on && !(E.id === 'pes' && st.pe === 'yeho');
    props.Yn.visible = on && E.id === 'pes' && st.pe === 'yeho';
    props.crown.visible = !!E.crown;
    props.sweat.visible = !!E.sweat;
    props.spear.visible = !!E.spear && on;
    props.dims.visible = !!E.dims && on;
  }
  function pose() {
    PS = rig.pose(st.t, st.r);
    U.uDQ.value.set(PS.dq);
    attach(props.Rn, 'Rhand');
    attach(props.Ln, 'Lhand');
    attach(props.crown, 'head');
    attach(props.sweat, 'head');
    attach(props.spear, 'thorax');
    attach(props.Yn, 'Rfoot');
    const b = PS.P.pelvis;
    props.sed.position.set(0, b[1] - 0.185, CROSS.front + 0.06);
    cache.clear();
    need = true;
  }

  // ---------- câmera
  function view(E) {
    const c = E.cam,
      F = rig.pose(E.t, E.r === null ? st.r1 : E.r);
    let at = c.at
      ? c.at.slice()
      : c.foot
        ? [0, rig.anchor.nailY + 0.05, -0.03]
        : V.add(F.P[c.seg], c.off || [0, 0, 0]);
    if (c.seg === 'Rhand') at = V.add(at, [-0.02, 0.0, 0.01]);
    const f = Math.tan((cam.fov * Math.PI) / 360),
      nar = stage.clientWidth < 620,
      d = Math.max(c.h / 2 / f / (nar ? 0.68 : 0.84), c.w / 2 / f / cam.aspect) * 1.04;
    const H = stage.clientHeight,
      sh = ((nar ? -24 : 22) / H) * 2 * f * d;
    at = V.sub(at, [0, sh, 0]);
    return { at, eye: V.add(at, V.mul(V.norm(c.dir), d)) };
  }
  function frame(now) {
    const v = view(ETAPAS[st.e]),
      a = [ctl.target.x, ctl.target.y, ctl.target.z],
      e = [cam.position.x, cam.position.y, cam.position.z];
    ctl.userMoved = false;
    if (now || rm) {
      ctl.target.set(...v.at);
      cam.position.set(...v.eye);
      ctl.update();
      need = true;
    } else fly = { a, e, v, t: 0 };
  }
  function stepFly(dt) {
    if (!fly) return;
    fly.t = Math.min(1, fly.t + dt / 1.1);
    const k = fly.t * fly.t * (3 - 2 * fly.t),
      at = V.mix(fly.a, fly.v.at, k),
      o0 = V.sub(fly.e, fly.a),
      o1 = V.sub(fly.v.eye, fly.v.at),
      r = V.len(o0) + (V.len(o1) - V.len(o0)) * k;
    const s0 = [Math.atan2(o0[0], o0[2]), Math.asin(o0[1] / V.len(o0))],
      s1 = [Math.atan2(o1[0], o1[2]), Math.asin(o1[1] / V.len(o1))];
    let dA = s1[0] - s0[0];
    dA -= Math.round(dA / 6.2832) * 6.2832;
    const A = s0[0] + dA * k,
      B = s0[1] + (s1[1] - s0[1]) * k;
    ctl.target.set(...at);
    cam.position.set(
      at[0] + r * Math.cos(B) * Math.sin(A),
      at[1] + r * Math.sin(B),
      at[2] + r * Math.cos(B) * Math.cos(A),
    );
    if (fly.t >= 1) fly = null;
    need = true;
  }

  // ---------- rótulos
  const cache = new Map();
  function anchorOf(name, seg) {
    const k = name + '|' + seg;
    if (cache.has(k)) return cache.get(k);
    let p = D.parts.find((q) => q.en === name);
    if (!p) return null;
    let best = null;
    if (seg === 'med') {
      p = D.parts.find((q) => q.en === 'Right median nerve');
      const c = rig.J.Rhand;
      let bd = 9;
      for (let i = p.v0; i < p.v0 + p.nv; i++) {
        const d = Math.hypot(D.pos[i * 3] - c[0], D.pos[i * 3 + 1] - c[1] - 0.055, D.pos[i * 3 + 2] - c[2]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    } else if (seg) {
      const c = rig.J[seg];
      let bd = 9;
      for (let i = p.v0; i < p.v0 + p.nv; i++) {
        const d = Math.hypot(D.pos[i * 3] - c[0], D.pos[i * 3 + 1] - c[1], D.pos[i * 3 + 2] - c[2]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    } else {
      const c = [0, 0, 0];
      for (let i = p.v0; i < p.v0 + p.nv; i++) for (let j = 0; j < 3; j++) c[j] += D.pos[i * 3 + j] / p.nv;
      let bd = 9;
      for (let i = p.v0; i < p.v0 + p.nv; i++) {
        const d = Math.hypot(D.pos[i * 3] - c[0], D.pos[i * 3 + 1] - c[1], D.pos[i * 3 + 2] - c[2]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    }
    const i = best,
      w = [...D.bw.subarray(i * 4, i * 4 + 4)].map((x) => x / 255),
      r = rig.skin(PS.dq, [...D.pos.subarray(i * 3, i * 3 + 3)], D.bi.subarray(i * 4, i * 4 + 4), w);
    cache.set(k, r);
    return r;
  }
  const v3 = () => new THREE.Vector3();
  const tv = v3();
  function labels() {
    const E = ETAPAS[st.e],
      box = $('labels'),
      W = stage.clientWidth,
      H = stage.clientHeight,
      L = [];
    if (st.lab && !fly && Math.abs(st.t - E.t) < 0.02) {
      for (const l of E.lab) {
        const nm = l[3] || l[0],
          pt = D.parts.find((q) => q.en === nm),
          a = pt && pdat[pt.i * 4 + 3] ? anchorOf(nm, l[2]) : null;
        if (a) L.push([l[1], a]);
      }
      if (E.dims)
        L.push(
          ['<b>1,5 a 1,8 m</b>', [0, CROSS.H + CROSS.ph + 0.1, CROSS.front], 1],
          ['<b>1,8 a 2,4 m</b>', [0.34, 0.55, CROSS.front], 1],
        );
      if (E.sim) {
        const F = forces();
        L.push(
          [`<b>${Math.round(F.T)} kgf</b>`, PS.P.Rhand],
          [`<b>${Math.round(F.T)} kgf</b>`, PS.P.Lhand],
          [`<b>${Math.round(F.F)} kgf</b>`, [0, rig.anchor.nailY, 0]],
        );
      }
    }
    const P = [];
    for (const [t, a, near] of L) {
      tv.set(...a).project(cam);
      if (tv.z > 1 || Math.abs(tv.x) > 1.02 || Math.abs(tv.y) > 1.02) continue;
      P.push({ t, x: ((tv.x + 1) / 2) * W, y: ((1 - tv.y) / 2) * H, near });
    }
    box.innerHTML = P.map((p) => `<span>${p.t}</span>`).join('');
    const el = [...box.children];
    let s = '';
    const mid = P.reduce((a, p) => a + p.x, 0) / (P.length || 1),
      pad = 16,
      top = W < 560 ? 122 : 72,
      bot = H - 74;
    P.forEach((p, i) => {
      p.w = el[i].offsetWidth;
      p.h = el[i].offsetHeight;
      p.side = p.near ? 0 : p.x < Math.min(Math.max(mid, W * 0.35), W * 0.65) ? -1 : 1;
    });
    for (const sd of [-1, 1]) {
      const q = P.filter((p) => p.side === sd).sort((a, b) => a.y - b.y),
        ex = sd < 0 ? Math.min(...q.map((p) => p.x)) : Math.max(...q.map((p) => p.x));
      let y = top;
      q.forEach((p, i) => {
        p.ly = Math.max(y, Math.min(p.y - p.h / 2, bot - q.slice(i).reduce((a, r) => a + r.h + 9, 0)));
        y = p.ly + p.h + 9;
        const g = Math.min(W * 0.16, 110);
        p.lx = sd < 0 ? Math.max(pad, ex - g - p.w) : Math.min(W - pad - p.w, ex + g);
      });
    }
    P.forEach((p, i) => {
      if (p.near) {
        p.lx = p.x + 10;
        p.ly = p.y - p.h - 6;
      }
      el[i].style.transform = `translate(${p.lx | 0}px,${p.ly | 0}px)`;
      if (!p.near) {
        const ex = p.side < 0 ? p.lx + p.w + 5 : p.lx - 5,
          ey = p.ly + p.h / 2;
        s += `<path d="M${ex} ${ey}L${p.x} ${p.y}" stroke="#1c1326" stroke-width="4" opacity=".55"/><path d="M${ex} ${ey}L${p.x} ${p.y}" stroke="#ffd23f" stroke-width="1.3"/><circle cx="${p.x}" cy="${p.y}" r="3" fill="#ffd23f"/>`;
      }
    });
    $('lines').innerHTML = s;
  }

  // ---------- mecânica
  function forces() {
    const f = st.r * 0.9,
      a = (PS.info.Rang + PS.info.Lang) / 2;
    return { f, a, T: (st.massa * (1 - f)) / (2 * Math.sin((a * Math.PI) / 180)), F: st.massa * f };
  }
  function readout() {
    if (!$('oT')) return;
    const F = forces();
    $('oT').textContent = Math.round(F.T) + ' kgf';
    $('oF').textContent = Math.round(F.F) + ' kgf';
    $('oA').textContent = Math.round(F.a) + '°';
    $('apoiov').textContent = Math.round(F.f * 100) + '%';
    $('massav').textContent = st.massa + ' kg';
    const k = (F.T * 2) / st.massa;
    $('oX').textContent =
      `Somados, os punhos seguram ${Math.round(F.T * 2)} kgf, ${k > 1.02 ? n1(k) + ' vezes o peso do corpo, porque os braços puxam de lado' : 'menos que o peso do corpo'}. Joelhos fletidos a cerca de ${Math.round(PS.info.Rknee)}°.`;
    if (st.play) $('apoio').value = F.f * 100;
  }
  function nailText() {
    if (!$('comp')) return;
    const M = data.med.punho[st.prego],
      e = (M.espR + M.espL) / 20;
    $('compv').textContent = n1(st.comp) + ' cm';
    $('compt').textContent =
      `O punho tem ${n1(e)} cm de espessura nesse ponto. Sobram ${n1(st.comp - e)} cm para a madeira.`;
  }

  // ---------- interface
  function render() {
    const E = ETAPAS[st.e];
    $('nav')
      .querySelectorAll('button')
      .forEach((b, i) =>
        i === st.e ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'),
      );
    $('body').innerHTML = E.html({ data, st });
    $('prev').disabled = !st.e;
    $('prev').style.opacity = st.e ? 1 : 0.4;
    $('next').textContent =
      st.e === ETAPAS.length - 1
        ? 'Voltar ao início'
        : 'Próxima: ' + ETAPAS[st.e + 1].nome.toLowerCase().replace('getsêmani', 'Getsêmani');
    $('body')
      .querySelectorAll('[data-set]')
      .forEach((b) => {
        const [k, v] = b.dataset.set.split(':');
        b.setAttribute('aria-pressed', String(st[k]) === v);
      });
    readout();
    nailText();
  }
  function go(i, first) {
    const n = ETAPAS.length;
    st.e = (i + n) % n;
    const E = ETAPAS[st.e];
    Object.assign(st, { t1: E.t, half: E.half, hl: null, sel: -1, iso: null, skin1: E.skin, play: false });
    st.hide.clear();
    st.on = {};
    E.on.split(' ').forEach((l) => (st.on[l] = 1));
    st.r1 = E.r === null ? st.apoio / 90 : E.r;
    if (first || rm) {
      st.t = st.t1;
      st.r = st.r1;
      st.skin = st.skin1;
      pose();
    }
    $('op').value = st.skin1 * 100;
    $('info').style.display = 'none';
    paint();
    show();
    render();
    frame(first);
    const b = $('nav').children[st.e];
    $('nav').scrollTo({
      left: b.offsetLeft - ($('nav').clientWidth - b.offsetWidth) / 2,
      behavior: rm || first ? 'auto' : 'smooth',
    });
    if (!first) {
      if (innerWidth <= 860) {
        const y = $('nav').getBoundingClientRect().top + scrollY - stage.offsetHeight;
        if (scrollY > y) scrollTo({ top: Math.max(0, $('head').offsetHeight) });
      } else $('panel').scrollTop = Math.min($('panel').scrollTop, $('head').offsetHeight);
      try {
        history.replaceState(null, '', '#' + E.id);
      } catch (e) {}
    }
  }
  function select(i) {
    st.sel = i;
    const p = D.parts[i];
    if (!p) {
      st.iso = null;
      $('info').style.display = 'none';
      paint();
      return;
    }
    $('iN').textContent = p.pt;
    $('iE').textContent = p.en + (p.recon ? ' · reconstruído para este modelo' : '');
    $('info').style.display = 'block';
    $('iIso').textContent = st.iso === null ? 'Isolar' : 'Mostrar tudo';
    paint();
  }
  function pickAt(x, y) {
    const r = $('gl').getBoundingClientRect();
    props.pick.children.forEach((m) => {
      m.visible = meshes[m.userData.l][0].visible && (m.userData.l !== 'pele' || st.skin > 0.6);
    });
    cam.setViewOffset(r.width, r.height, x - r.left, y - r.top, 1, 1);
    const cc = ren.getClearColor(new THREE.Color()).clone();
    ren.setClearColor(0, 1);
    ren.setRenderTarget(pick);
    ren.clear();
    ren.render(props.pick, cam);
    const b = new Uint8Array(4);
    ren.readRenderTargetPixels(pick, 0, 0, 1, 1, b);
    ren.setRenderTarget(null);
    ren.setClearColor(cc, 1);
    cam.clearViewOffset();
    need = true;
    return b[0] + b[1] * 256 - 1;
  }
  function ui() {
    $('nav').innerHTML = ETAPAS.map((e, i) => `<button data-i="${i}">${e.nome}</button>`).join('');
    $('nav').onclick = (e) => {
      const b = e.target.closest('[data-i]');
      if (b) go(+b.dataset.i);
    };
    $('bar').innerHTML =
      LAY.map((l) => `<button class="dk" data-l="${l[0]}" style="--c:${l[2]}">${l[1]}</button>`).join('') +
      '<label>Opacidade da pele<input id="op" type="range" min="0" max="100"></label>';
    $('bar').onclick = (e) => {
      const b = e.target.closest('[data-l]');
      if (b) {
        const l = b.dataset.l;
        st.on[l] = st.on[l] ? 0 : 1;
        if (l === 'mus') st.on.todos = 1;
        paint();
      }
    };
    $('op').oninput = (e) => {
      st.skin1 = st.skin = e.target.value / 100;
      if (st.skin > 0.01) st.on.pele = 1;
      paint();
    };
    $('prev').onclick = () => st.e && go(st.e - 1);
    $('next').onclick = () => go(st.e + 1);
    $('half').onclick = () => {
      st.half = st.half ? 0 : 1;
      if (st.half) st.on.mus = 1;
      paint();
    };
    $('lab').onclick = () => {
      st.lab = st.lab ? 0 : 1;
      paint();
    };
    $('cam').onclick = () => frame();
    $('body').onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go) return go(ETAPAS.findIndex((x) => x.id === b.dataset.go));
      if (b.dataset.hl) {
        st.hl = st.hl === b.dataset.hl ? null : b.dataset.hl;
        st.sel = -1;
        $('info').style.display = 'none';
        paint();
        return;
      }
      if (b.dataset.set) {
        const [k, v] = b.dataset.set.split(':');
        st[k] = /^\d+$/.test(v) ? +v : v;
        st.hl = null;
        nails();
        show();
        paint();
        render();
        return;
      }
      if (b.id === 'play') {
        st.play = !st.play;
        b.textContent = st.play ? 'Parar animação' : 'Animar subida e descida';
        ph = Math.acos(1 - 2 * Math.min(1, st.r));
        if (!st.play) st.r1 = st.r;
      }
    };
    $('body').oninput = (e) => {
      const k = e.target.id,
        v = +e.target.value;
      if (k === 'apoio') {
        st.apoio = v;
        st.r1 = st.r = v / 90;
        if (st.play) {
          st.play = false;
          $('play').textContent = 'Animar subida e descida';
        }
        pose();
        readout();
      }
      if (k === 'massa') {
        st.massa = v;
        readout();
        need = true;
      }
      if (k === 'comp') {
        st.comp = v;
        nails();
        nailText();
      }
    };
    const nm = {};
    D.parts.forEach((p) => {
      if (p.pt && !(p.pt in nm)) nm[p.pt] = p.i;
    });
    const dl = $('qs');
    Object.keys(nm)
      .sort((a, b) => a.localeCompare(b, 'pt'))
      .forEach((k) => {
        const o = document.createElement('option');
        o.value = k;
        dl.append(o);
      });
    const nz = (s) =>
      s
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    $('q').onchange = $('q').onsearch = () => {
      const q = nz($('q').value);
      if (!q) return;
      const k = Object.keys(nm).find((x) => nz(x) === q) || Object.keys(nm).find((x) => nz(x).includes(q));
      if (k) {
        const p = D.parts[nm[k]];
        if (st.half && p.layer === 'mus') st.half = 0;
        select(p.i);
        const a = anchorOf(p.en, null);
        if (a) {
          const d = V.sub(
            [cam.position.x, cam.position.y, cam.position.z],
            [ctl.target.x, ctl.target.y, ctl.target.z],
          );
          fly = {
            a: [ctl.target.x, ctl.target.y, ctl.target.z],
            e: [cam.position.x, cam.position.y, cam.position.z],
            v: { at: a, eye: V.add(a, V.mul(V.norm(d), 0.95)) },
            t: 0,
          };
        }
      } else {
        $('iN').textContent = 'Nada encontrado';
        $('iE').textContent = 'Tente outro nome, como “fêmur” ou “mediano”.';
        $('info').style.display = 'block';
      }
    };
    let dn = null;
    const gl = $('gl');
    gl.addEventListener('pointerdown', (e) => (dn = [e.clientX, e.clientY, Date.now()]));
    gl.addEventListener('pointerup', (e) => {
      if (dn && Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) < 6 && Date.now() - dn[2] < 500) {
        const i = pickAt(e.clientX, e.clientY);
        select(i);
      } else ctl.userMoved = true;
      dn = null;
    });
    gl.addEventListener('wheel', () => (ctl.userMoved = true), { passive: true });
    $('iX').onclick = () => {
      st.iso = null;
      select(-1);
    };
    $('iHide').onclick = () => {
      if (st.sel >= 0) {
        st.hide.add(st.sel);
        select(-1);
      }
    };
    $('iIso').onclick = () => {
      if (st.sel < 0) return;
      st.iso = st.iso === null ? st.sel : null;
      select(st.sel);
    };
    addEventListener('keydown', (e) => {
      if (/INPUT|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') go(st.e + 1);
      if (e.key === 'ArrowLeft' && st.e) go(st.e - 1);
      if (e.key === 'Escape') {
        st.hl = null;
        st.iso = null;
        select(-1);
      }
    });
    addEventListener('hashchange', () => {
      const i = ETAPAS.findIndex((x) => '#' + x.id === location.hash);
      if (i >= 0 && i !== st.e) go(i);
    });
  }
  let last = 0,
    ph = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    let mv = false;
    const ap = (k, sp) => {
      const d = st[k + '1'] - st[k];
      if (Math.abs(d) < 0.0005) {
        if (d) {
          st[k] = st[k + '1'];
          mv = true;
        }
        return;
      }
      st[k] += Math.sign(d) * Math.min(Math.abs(d), dt * sp);
      mv = true;
    };
    if (st.play) {
      ph += dt * 1.15;
      st.r = (1 - Math.cos(ph)) / 2;
      mv = true;
    } else ap('r', 1.4);
    ap('t', 0.95);
    if (Math.abs(st.skin1 - st.skin) > 0.003) {
      st.skin += (st.skin1 - st.skin) * Math.min(1, dt * 6);
      need = true;
    }
    U.uSkin.value = st.skin;
    if (st.play) U.uB.value = 0.5 + 0.5 * Math.sin(ph * 1);
    else U.uB.value = 0;
    if (mv) {
      pose();
      show();
      if (ETAPAS[st.e].sim) readout();
    }
    stepFly(dt);
    if (ctl.update()) need = true;
    if (need) {
      need = false;
      ren.render(scene, cam);
      labels();
    }
  }
  load()
    .then(() => {
      ui();
      initGL();
      const i = ETAPAS.findIndex((x) => '#' + x.id === location.hash);
      const K = ['prego', 'pe', 'comp', 'apoio', 'massa', 'immissa', 'sedile'],
        h = self.claude?.hot,
        start = (d) => {
          if (d && d.v)
            K.forEach((k) => {
              if (k in d.v) st[k] = d.v[k];
            });
          nails();
          go(d && d.e >= 0 ? d.e : Math.max(0, i), true);
        };
      h?.snapshot?.(() => ({ e: st.e, v: Object.fromEntries(K.map((k) => [k, st[k]])) }));
      start(h?.data);
      h?.ready?.((d) => {
        if (d && d !== h.data) start(d);
      });
      $('load').remove();
      self.__app = { st, go, select, pickAt, D, rig };
      requestAnimationFrame(tick);
    })
    .catch((e) => {
      console.error(e);
      $('ltxt').textContent = self.THREE
        ? 'Não foi possível carregar o modelo. Recarregue a página.'
        : 'A biblioteca 3D não carregou. Verifique a conexão e recarregue.';
    });
}
