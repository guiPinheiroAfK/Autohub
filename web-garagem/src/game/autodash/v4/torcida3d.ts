// AutoDash V4 — a torcida (dono, 15/12: "a gnt podia deixar as pessoas na arquibancada mais
// reais né?"; "precisamos garantir desempenho máximo").
//
// Antes a arquibancada era uma textura de pontinhos. Agora é gente: sentada nos degraus, cada
// uma com a sua camiseta, de frente para a pista. Quando um carro passa perto, quem está ali
// levanta e ergue os braços (cada um no seu tempo, uns mais animados que outros), e senta de
// novo depois que ele passa. Uns poucos torcedores não sentam nunca e ficam agitando os braços.
// Depois da bandeirada a arquibancada inteira levanta para comemorar.
//
// Desempenho: a torcida inteira (todas as arquibancadas da pista e a gente em pé na grade) é
// uma InstancedMesh, uma chamada de desenho. Ninguém é mexido pelo processador: a pose sai do
// shader, com o `s` de cada um na pista contra o `s` dos carros (um punhado de números por
// quadro). Cada pessoa tem 4 caixas (96 vértices).
import {
  BoxGeometry, BufferAttribute, Color, ConeGeometry, InstancedBufferAttribute, InstancedMesh, MeshLambertMaterial, Object3D, type Scene, Vector3,
} from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"
import type { Clima } from "./clima"
import { type Pista, projetar } from "./pista"

/** Quem anda: `comp` m de caminho em linha reta para o -z dele (o giro), a `vel` m/s; `sinal` = atravessa a rua só quando o sinal abre (vai, espera, volta); `vaiVolta` = passeia no chão aberto, indo e voltando sem sumir; senão anda em volta pela calçada (some nas pontas, nas lojas). */
export interface Andar { comp: number; vel: number; sinal?: boolean; vaiVolta?: boolean }

/**
 * Um lugar na torcida, em coordenadas do Three: o assento (ou o chão, em pé) e o giro em y (o -z
 * local olha para a pista). Quem `anda` começa ali e vai para o -z dele (o giro aponta o caminho).
 */
export interface Assento { x: number; h: number; z: number; giro: number; pe?: boolean; anda?: Andar }

export const TORCIDA = {
  /** Carros que a torcida acompanha (o jogador e os mais perto). */
  carros: 8,
  /** m entre um lugar e o outro no degrau, e a fração de lugares ocupados. */
  passo: 0.68, ocupa: 0.62,
  /** m do carro em que a torcida está toda de pé, e a partir do qual ninguém liga. */
  perto: 18, longe: 75,
  /** Fração dos que ficam de pé agitando o tempo todo. */
  agitados: 0.05,
  cores: [0xd11a2a, 0xfacc15, 0x1d5fd6, 0xf8fafc, 0x16a34a, 0xf97316, 0x7c3aed, 0x111827, 0x0ea5e9, 0xe11d48, 0x6b7280],
  /** No frio (inverno e neve): casacos, mais escuros e fechados, com um ou outro gorro vivo. */
  coresFrio: [0x1f2a44, 0x111827, 0x7f1d1d, 0x374151, 0x14532d, 0x4b5563, 0x9a3412, 0x1e3a8a, 0xb91c1c, 0x52525b],
  /** Na chuva: capas de chuva (amarela, azul, a transparente que fica branca) e as camisetas de sempre. */
  coresChuva: [0xfacc15, 0xfde047, 0x38bdf8, 0xe5e7eb, 0xf8fafc, 0xd11a2a, 0x1d5fd6, 0x16a34a, 0x111827, 0xf97316],
  /** Os guarda-chuvas: preto, azul-marinho, vermelho, xadrez de cores. */
  coresGuarda: [0x111827, 0x1e3a8a, 0xb91c1c, 0x0f766e, 0x7c3aed, 0xf59e0b, 0x334155],
  /** Na chuva vem menos gente (fração dos sentados que fica) e parte abre o guarda-chuva. */
  ficaNaChuva: 0.7, guardaChuva: 0.42,
  /** O sinal de pedestre (Shibuya): s do ciclo (abre no começo de cada um) e o atraso máximo de cada pessoa para sair. */
  sinal: { ciclo: 45, atraso: 2.5 },
}

/**
 * A torcida no clima: as cores que ela veste, quanta gente fica sentada e quem abre o
 * guarda-chuva (dono, 19/12: as estações têm de ornar com o resto).
 */
export function torcidaNoClima(c?: Clima): { cores: readonly number[]; fica: number; guarda: number } {
  if (c?.tempo === "chuva") return { cores: TORCIDA.coresChuva, fica: TORCIDA.ficaNaChuva, guarda: TORCIDA.guardaChuva }
  if (c?.tempo === "neve" || c?.estacao === "inverno") return { cores: TORCIDA.coresFrio, fica: 1, guarda: 0 }
  return { cores: TORCIDA.cores, fica: 1, guarda: 0 }
}

/**
 * Os lugares de um degrau de `comp` m, no espaço do degrau (x ao longo, `topo` m de altura, `z`
 * do meio do degrau; +z para longe da pista). `sorte` sorteia quem ocupa.
 */
export function lugaresNoDegrau(comp: number, topo: number, z: number, sorte: () => number): Vector3[] {
  const out: Vector3[] = []
  for (let x = -comp / 2 + 0.5; x < comp / 2 - 0.3; x += TORCIDA.passo) {
    if (sorte() > TORCIDA.ocupa) continue
    // um pouco para a frente do meio do degrau: as pernas caem por cima da beira
    out.push(new Vector3(x + (sorte() - 0.5) * 0.15, topo, z + 0.2))
  }
  return out
}

/** Leva os lugares do espaço de `o` (já posto na cena) para a cena: os assentos. */
export function assentosDe(o: Object3D, locais: readonly Vector3[], pe = false): Assento[] {
  const frente = new Vector3(0, 0, 1).transformDirection(o.matrixWorld)
  const giro = Math.atan2(frente.x, frente.z)
  return locais.map((v) => { const w = v.clone().applyMatrix4(o.matrixWorld); return { x: w.x, h: w.y, z: w.z, giro, pe } })
}

/**
 * Uma pessoa em 4 caixas, o quadril na origem, de frente para -z: tronco com a cabeça, os dois
 * braços (pendurados do ombro) e as pernas (em pé, para baixo). `parte` diz ao shader o que é
 * cada vértice: 0 o corpo, 1 e 2 os braços, 3 as pernas e 4 o guarda-chuva (só na chuva: a
 * lona sobre a cabeça e o cabo; quem não abriu tem ele encolhido num ponto, no shader).
 */
function pessoa(comGuarda = false) {
  const partes = [
    mergeGeometries([new BoxGeometry(0.4, 0.56, 0.24).translate(0, 0.3, 0), new BoxGeometry(0.22, 0.24, 0.22).translate(0, 0.72, 0)])!,
    new BoxGeometry(0.1, 0.46, 0.1).translate(-0.25, 0.29, 0),
    new BoxGeometry(0.1, 0.46, 0.1).translate(0.25, 0.29, 0),
    // duas pernas separadas (dono, 26/12: a caixa única, torcida em tesoura pelo sign(x), virava
    // um vestido de trapézio): cada uma gira inteira para o seu lado
    mergeGeometries([new BoxGeometry(0.15, 0.82, 0.16).translate(-0.095, -0.41, 0), new BoxGeometry(0.15, 0.82, 0.16).translate(0.095, -0.41, 0)])!,
    ...(comGuarda ? [mergeGeometries([
      new ConeGeometry(0.62, 0.26, 8, 1, true).translate(0.05, 1.3, 0),
      new BoxGeometry(0.03, 0.5, 0.03).translate(0.05, 1.0, 0),
    ])!] : []),
  ].map((g, k) => {
    const ng = g.toNonIndexed()
    ng.deleteAttribute("uv")
    ng.setAttribute("parte", new BufferAttribute(new Float32Array(ng.attributes.position.count).fill(k), 1))
    return ng
  })
  return mergeGeometries(partes)!
}

const VERTICE = /* glsl */ `
  attribute float parte;
  attribute float aS;
  attribute float aFase;
  attribute float aPe;
  attribute float aGuarda;
  attribute vec3 aAnda;
  uniform float uCarros[${TORCIDA.carros}];
  uniform int uN;
  uniform float uL;
  uniform float uT;
  uniform float uFesta;
`
const POSE = /* glsl */ `
  // quanto esta pessoa está animada: o carro mais perto, cada um no seu tempo
  float e = 0.0;
  for (int k = 0; k < ${TORCIDA.carros}; k++) {
    if (k >= uN) break;
    float d = abs(mod(aS - uCarros[k] + 0.5 * uL, uL) - 0.5 * uL);
    e = max(e, 1.0 - smoothstep(${TORCIDA.perto.toFixed(1)}, ${TORCIDA.longe.toFixed(1)}, d));
  }
  float jeito = fract(aFase * 7.13);
  e = clamp(e * (0.55 + 0.7 * jeito), 0.0, 1.0);
  e = max(e, uFesta * (0.75 + 0.25 * jeito));
  float agitado = step(${(1 - TORCIDA.agitados).toFixed(3)}, fract(aFase * 13.7));
  e = max(e, agitado);
  // quem anda (Shibuya): onde está no caminho (prog), se aparece (vis), se está andando (mexe)
  // e se está voltando; não torce: nunca senta nem ergue os braços
  float prog = 0.0, vis = 1.0, mexe = 0.0, volta = 0.0;
  if (aAnda.x > 0.0) {
    e = 0.0;
    if (aAnda.z > 1.5) {
      // o calçadão: vai até a ponta, dá meia-volta e volta (no chão aberto não há porta onde sumir)
      float q = fract(uT * aAnda.y / (2.0 * aAnda.x) + aFase);
      volta = step(0.5, q);
      prog = volta > 0.5 ? 2.0 - 2.0 * q : 2.0 * q;
      mexe = 1.0;
    } else if (aAnda.z > 0.5) {
      // o sinal: abre no começo do ciclo, cada um sai no seu tempo; ida nos pares, volta nos ímpares
      float n = floor(uT / ${TORCIDA.sinal.ciclo.toFixed(1)});
      float loc = uT - n * ${TORCIDA.sinal.ciclo.toFixed(1)};
      float atraso = fract(aFase * 3.7) * ${TORCIDA.sinal.atraso.toFixed(2)};
      float q = clamp((loc - atraso) / (aAnda.x / max(aAnda.y, 0.01)), 0.0, 1.0);
      mexe = step(0.0001, q) * (1.0 - step(0.9999, q));
      volta = mod(n, 2.0);
      prog = volta > 0.5 ? 1.0 - q : q;
    } else {
      // a calçada: anda sempre; some e aparece nas pontas (entra e sai das lojas) em vez de pipocar
      prog = fract(uT * aAnda.y / aAnda.x + aFase);
      mexe = 1.0;
      vis = smoothstep(0.0, 0.06, prog) * (1.0 - smoothstep(0.94, 1.0, prog));
    }
  }
  float passo = uT * aAnda.y * 4.2 + aFase * 6.28;
  float sentado = (1.0 - aPe) * (1.0 - smoothstep(0.35, 0.8, e));
  vec3 transformed = vec3(position);
  // o guarda-chuva: aberto só para quem tem; de pé ele sobe junto (logo abaixo)
  if (parte > 3.5) transformed *= aGuarda;
  // pernas: sentado, as coxas vão para a frente (-z)
  if (parte > 2.5 && parte < 3.5) {
    // andando, as pernas vão em tesoura (uma para a frente, a outra para trás)
    float a = sentado * 1.45 + mexe * 0.38 * sin(passo) * sign(position.x), c = cos(a), s = sin(a);
    transformed.yz = vec2(transformed.y * c - transformed.z * s, transformed.y * s + transformed.z * c);
  }
  // braços: de pendurados a erguidos, passando pela frente, balançando quando animados
  if (parte > 0.5 && parte < 2.5) {
    float lado = parte < 1.5 ? 0.0 : 3.14;
    float a = smoothstep(0.45, 1.0, e) * (2.55 + 0.35 * sin(uT * 7.0 + aFase * 6.28 + lado)) + mexe * 0.5 * sin(passo + lado);
    float c = cos(a), s = sin(a);
    vec2 yz = vec2(transformed.y - 0.52, transformed.z);
    transformed.yz = vec2(yz.x * c - yz.y * s + 0.52, yz.x * s + yz.y * c);
  }
  // de pé: o quadril sobe a altura das pernas; os mais animados pulam
  transformed.y += 0.82 * (1.0 - sentado) + 0.07 * e * e * max(0.0, sin(uT * 8.0 + aFase * 6.28));
  // quem anda: o balanço do passo, o tamanho (os pés na origem agora), a meia-volta e o caminho
  // (dividido pela escala da instância: o caminho na cena tem os comp m certinhos)
  transformed.y += mexe * 0.03 * abs(sin(passo));
  transformed *= vis;
  if (volta > 0.5) transformed.xz = -transformed.xz;
  transformed.z -= prog * aAnda.x / length(instanceMatrix[0].xyz);
`

/** A torcida montada: a malha e o que muda a cada quadro. */
const AMOSTRA = 10

export class Torcida {
  readonly malha: InstancedMesh
  /** Um lugar a cada `AMOSTRA` (x, z do Three e o `s` na pista): onde a plateia se ouve (plateia.ts). */
  readonly amostra: { x: number; z: number; s: number }[] = []
  private u: { uCarros: { value: number[] }; uN: { value: number }; uL: { value: number }; uT: { value: number }; uFesta: { value: number } }

  constructor(todos: readonly Assento[], p: Pista, semente = 31, clima?: Clima) {
    let k0 = semente
    const sorte = () => ((k0 = (k0 * 16807) % 2147483647) / 2147483647)
    const tc = torcidaNoClima(clima)
    // na chuva parte dos sentados foi embora (quem fica em pé na grade fica)
    const assentos = tc.fica < 1 ? todos.filter((a) => a.pe || a.anda || sorte() < tc.fica) : todos
    const n = assentos.length, geo = pessoa(tc.guarda > 0)
    const aS = new Float32Array(n), aFase = new Float32Array(n), aPe = new Float32Array(n), aGuarda = new Float32Array(n), aAnda = new Float32Array(n * 3)
    const mat = new MeshLambertMaterial()
    this.u = { uCarros: { value: new Array(TORCIDA.carros).fill(0) }, uN: { value: 0 }, uL: { value: p.comprimento }, uT: { value: 0 }, uFesta: { value: 0 } }
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u)
      sh.vertexShader = VERTICE + sh.vertexShader.replace("#include <begin_vertex>", POSE)
    }
    mat.customProgramCacheKey = () => "torcida-v4c"
    this.malha = new InstancedMesh(geo, mat, Math.max(1, n))
    this.malha.count = n
    const o = new Object3D(), cor = new Color()
    let dica = -1
    assentos.forEach((a, k) => {
      // quem anda não ganha o giro torto: o caminho tem de seguir reto pela calçada (mas o sorteio
      // acontece igual, para a sequência dos outros não mudar)
      const torto = (sorte() - 0.5) * 0.35
      o.position.set(a.x, a.h, a.z); o.rotation.set(0, a.giro + (a.anda ? 0 : torto), 0); o.scale.setScalar(0.92 + sorte() * 0.16); o.updateMatrix()
      this.malha.setMatrixAt(k, o.matrix)
      const guarda = tc.guarda > 0 && sorte() < tc.guarda
      const paleta = guarda ? TORCIDA.coresGuarda : tc.cores
      this.malha.setColorAt(k, cor.setHex(paleta[Math.floor(sorte() * paleta.length)]))
      const pr = projetar(p, a.x, -a.z, dica); dica = pr.i
      aS[k] = pr.s; aFase[k] = sorte(); aPe[k] = a.pe || a.anda ? 1 : 0; aGuarda[k] = guarda ? 1 : 0
      if (a.anda) { aAnda[k * 3] = a.anda.comp; aAnda[k * 3 + 1] = a.anda.vel; aAnda[k * 3 + 2] = a.anda.vaiVolta ? 2 : a.anda.sinal ? 1 : 0 }
      if (k % AMOSTRA === 0) this.amostra.push({ x: a.x, z: a.z, s: pr.s })
    })
    geo.setAttribute("aS", new InstancedBufferAttribute(aS, 1))
    geo.setAttribute("aFase", new InstancedBufferAttribute(aFase, 1))
    geo.setAttribute("aPe", new InstancedBufferAttribute(aPe, 1))
    geo.setAttribute("aGuarda", new InstancedBufferAttribute(aGuarda, 1))
    geo.setAttribute("aAnda", new InstancedBufferAttribute(aAnda, 3))
    // espalhada pela pista toda: nunca sai inteira da tela
    this.malha.frustumCulled = false
  }

  /** Quantas pessoas. */
  get total() { return this.malha.count }

  /** O quadro: `carros` são os `s` (m) dos carros na pista, o jogador primeiro; `festa` 0..1. */
  animar(carros: readonly number[], dt: number, festa: number) {
    const u = this.u, n = Math.min(carros.length, TORCIDA.carros)
    for (let k = 0; k < n; k++) u.uCarros.value[k] = carros[k]
    u.uN.value = n
    u.uT.value += dt
    u.uFesta.value += (festa - u.uFesta.value) * Math.min(1, dt * 1.5)
  }
}

/**
 * Junta os lugares que os cenários deixaram em `userData.lugares` (Vector3 no espaço do objeto;
 * `userData.emPe` para quem fica em pé, `userData.giros` para quem não olha todo para o mesmo
 * lado, `userData.andam` para quem anda, no mesmo índice): as arquibancadas, a gente na
 * grade e quem passa na calçada.
 */
export function assentosDaCena(s: Scene): Assento[] {
  const out: Assento[] = []
  s.updateMatrixWorld(true)
  s.traverse((o) => {
    const l = o.userData.lugares as Vector3[] | undefined
    if (!l) return
    const a = assentosDe(o, l, !!o.userData.emPe), giros = o.userData.giros as number[] | undefined
    if (giros) a.forEach((x, k) => { x.giro = giros[k] })
    const andam = o.userData.andam as (Andar | null | undefined)[] | undefined
    if (andam) a.forEach((x, k) => { const an = andam[k]; if (an) x.anda = an })
    out.push(...a)
  })
  return out
}
