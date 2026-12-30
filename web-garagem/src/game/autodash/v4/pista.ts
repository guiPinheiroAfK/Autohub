// AutoDash V4 — pista como geometria (ADR 0016). Tudo em metros e radianos.
//
// A pista é uma linha central em planta escrita como retas e arcos de raio real.
// Duas retas têm comprimento livre: `montarPista` calcula os dois para a volta
// fechar exatamente, então quem desenha o traçado só cuida das curvas.
// A linha é amostrada a cada PASSO metros; física, cronômetro e desenho leem as amostras.
import type { TempoNaPista } from "./clima"
import { type Pit, pitDa } from "./pit"

export const PASSO = 1 // m entre amostras
const BRITA_ANTES = 25, BRITA_DEPOIS = 45 // m de caixa de brita antes e depois da curva
/**
 * Área de escape asfaltada por fora das curvas sem brita (dono, 17/12: "comparando com F1, o que
 * faz falta"): da freada até depois da saída, nas curvas de raio até `raio`. É asfalto (segura
 * como a pista), pintado em faixas; o limite da pista continua valendo (só o atalho invalida).
 */
export const ESCAPE = { antes: 15, depois: 35, raio: 220 }
/**
 * Relevo: as alturas marcadas nas peças viram uma rampa reta entre as marcas, alisada
 * por três médias móveis de RELEVO_LISO m (uma curva de sino de ~40 m de cada lado). Uma
 * troca de 10% de inclinação vira uma crista ou um vale de ~1000 m de raio vertical:
 * a 170 km/h, ~0,2 g a menos ou a mais de peso.
 */
const RELEVO_LISO = 80

/** `alt`: altura (m) no fim da peça; entre as peças marcadas a altura vai em rampa. */
export type Peca =
  | { tipo: "reta"; m: number; livre?: boolean; nome?: string; alt?: number }
  | { tipo: "arco"; raio: number; graus: number; nome?: string; alt?: number } // graus > 0 vira à esquerda

export interface PistaDef {
  id: string
  nome: string
  /** Onde a pista passa no alto a borda some e o carro pode cair (beirada.ts). */
  beirada?: boolean
  largura: number      // m de asfalto
  grama: number        // m de grama de cada lado até o muro
  /** Pit lane na reta dos boxes (pit.ts): só nos autódromos com boxes e grama larga. */
  pit?: boolean
  pecas: Peca[]
  /** Curvas com caixa de brita por fora (onde quem erra a freada vai parar). */
  britas?: string[]
  /** Área de escape asfaltada nas outras curvas (ESCAPE). */
  escapes?: boolean
  /** Clima e cenário (`cenario.ts`); sem ele, o dia claro do Autódromo de Teste. */
  ambiente?: NomeAmbiente
}

/** Os ambientes que existem (o desenho de cada um fica em `cenario.ts`, AMBIENTES). */
export type NomeAmbiente = "dia" | "serra" | "porto" | "litoral" | "rodovia" | "sertao" | "cidade" | "quarto" | "subsolo" | "toquio"
/**
 * Os ambientes de lugar fechado (estudo 19): sem céu, então sem chuva, estação, névoa nem hora. Aqui
 * (e não só no `interior` de ambiente.ts) para o lobby saber sem carregar os cenários.
 */
export const INTERIORES: ReadonlySet<NomeAmbiente> = new Set<NomeAmbiente>(["quarto", "subsolo"])
/** Os de hora fixa (`horaFixa` em ambiente.ts): o lobby não deixa escolher a hora. */
export const HORA_FIXA: ReadonlySet<NomeAmbiente> = new Set<NomeAmbiente>(["porto", "cidade", "quarto", "subsolo", "toquio"])

export interface Curva { nome: string; ini: number; fim: number; raio: number; lado: 1 | -1 }
export interface Trecho { nome: string; ini: number; fim: number } // reta com nome, em amostras

export interface Pista {
  def: PistaDef
  n: number            // amostras
  comprimento: number  // m
  x: Float64Array; y: Float64Array
  rumo: Float64Array   // direção da linha central (rad)
  k: Float64Array      // curvatura com sinal (1/m, > 0 à esquerda)
  curvas: Curva[]      // em ordem, com o índice da amostra de entrada e de saída
  retas: Trecho[]      // as retas com nome (o cenário usa)
  brita: Int8Array     // lado da caixa de brita em cada amostra (+1 esquerda, -1 direita, 0 sem)
  escape: Int8Array    // lado da área de escape asfaltada (+1, -1 ou 0), nunca onde há brita
  meia: number         // meia-largura do asfalto
  muro: number         // distância lateral do muro
  /** Relevo da linha central: altura (m), inclinação (dh/ds, > 0 subindo) e curva vertical (d²h/ds², > 0 no vale). */
  z: Float64Array; inclina: Float64Array; kv: Float64Array
  /** Sem relevo (todas as alturas zero): a física fica a do plano. */
  plana: boolean
  /** Chuva ou neve nesta pista (clima.ts): o chão de `superficie` sai daqui. Sem: seco. */
  tempo?: TempoNaPista | null
  /** Pit lane na reta dos boxes (pit.ts), ou null. */
  pit: Pit | null
}

/** O traçado do protótipo: seis curvas de tipos diferentes, cerca de 2 km. */
export const PISTA_TESTE: PistaDef = {
  id: "proto-1",
  escapes: true,
  nome: "Autódromo de Teste",
  largura: 12,
  grama: 9,
  pit: true,
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta dos Boxes" },
    { tipo: "arco", raio: 20, graus: 180, nome: "Grampo" },
    { tipo: "reta", m: 230 },
    { tipo: "arco", raio: 160, graus: -45, nome: "Curvão" },
    { tipo: "reta", m: 110 },
    { tipo: "arco", raio: 32, graus: 55, nome: "Chicane" },
    { tipo: "reta", m: 14 },
    { tipo: "arco", raio: 32, graus: -55 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta Oposta" },
    { tipo: "arco", raio: 95, graus: 60, nome: "Caracol" },   // raio que fecha:
    { tipo: "arco", raio: 42, graus: 60 },                    // entra rápido, aperta no fim
    { tipo: "reta", m: 160 },
    { tipo: "arco", raio: 55, graus: 90, nome: "Curva do Lago" },
    { tipo: "reta", m: 120 },
    { tipo: "arco", raio: 320, graus: 15, nome: "Tangente" },  // de pé no fundo, se fizer a linha
  ],
}

/**
 * A segunda pista: rápida, de reta longa. A Reta Principal (~600 m) acaba num gancho
 * fechado (freada do máximo ao mínimo), a diagonal tem uma chicane no meio, a Curvona é
 * de pé embaixo se a linha for boa, e os esses e a dupla pedem ritmo para voltar.
 *
 * Depois das voltas do dono (05/12): a chicane era dois arcos de 30 m a 45°, e com a
 * largura da pista dava para passar quase reto (127–155 km/h). Agora são dois arcos de
 * 18 m a 65°: nem usando a pista toda, até a grama, passa de ~90 km/h. A Curva da Ponte
 * (60 → 90 m) e a Dupla (70 → 95 m) ficaram mais abertas: curvas longas para andar lado
 * a lado e se sentir no controle, e a Dupla solta o carro mais rápido na Reta Principal
 * (vácuo até o Gancho).
 */
export const PISTA_SERRA: PistaDef = {
  // id novo com o traçado de 3,5 km (05/12): fantasma, telemetria e recordes da Serra de
  // 2 km ficam nas chaves antigas e não se misturam com os do traçado novo
  id: "serra-longa",
  escapes: true,
  nome: "Circuito da Serra",
  largura: 12,
  grama: 9,
  pit: true,
  britas: ["Gancho", "Chicane do Mirante", "Curva da Ponte"],
  ambiente: "serra",
  // relevo (05/12, "faltou subida e descida"): a largada fica no alto, e a Reta Principal
  // desce a um vale, sobe a Lombada e despenca para o Gancho no fundo (freada morro
  // abaixo, o Gancho aparece lá embaixo); sobe em dois degraus para a chicane na crista do
  // Mirante, desce pela Curvona para um vale na Esquina, a Reta do Vale ondula, a Ponte
  // sobe, os Esses têm uma crista no meio do S, a Reta do Rio fica embaixo e a Dupla sobe
  // forte de volta.
  // Mais longa (05/12, "só falta ser mais longe", "não consegui passar de 250"): de 2,0
  // para 3,5 km. A Reta Principal ganhou 500 m (uns 1,1 km da linha ao Gancho, dá para
  // passar de 250), a subida para a chicane 200 m, e a Esquina abre a Reta do Vale (560 m)
  pecas: [
    { tipo: "reta", m: 180, nome: "Reta Principal", alt: 25 },
    { tipo: "reta", m: 240, alt: 14 },
    { tipo: "reta", m: 260, nome: "Lombada", alt: 30 },
    { tipo: "reta", m: 0, livre: true, alt: 3 },
    { tipo: "arco", raio: 18, graus: 120, nome: "Gancho", alt: 0 },
    { tipo: "reta", m: 200, alt: 5 },
    { tipo: "reta", m: 170, alt: 13 },
    { tipo: "arco", raio: 18, graus: -65, nome: "Chicane do Mirante", alt: 15 },
    { tipo: "reta", m: 8, alt: 15.5 },
    { tipo: "arco", raio: 18, graus: 65, alt: 15 },
    { tipo: "reta", m: 170, alt: 8 },
    { tipo: "arco", raio: 220, graus: 100, nome: "Curvona", alt: -6 },
    { tipo: "arco", raio: 45, graus: -40, nome: "Esquina", alt: -8 },
    { tipo: "reta", m: 280, nome: "Reta do Vale", alt: 2 },
    { tipo: "reta", m: 280, alt: -4 },
    { tipo: "arco", raio: 90, graus: 90, nome: "Curva da Ponte", alt: 0 },
    { tipo: "reta", m: 40, alt: 3 },
    { tipo: "arco", raio: 140, graus: -30, nome: "Esses", alt: 8 },
    { tipo: "arco", raio: 140, graus: 30, alt: 2 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Rio", alt: -3 },
    { tipo: "arco", raio: 95, graus: 50, nome: "Dupla", alt: 6 },
    { tipo: "reta", m: 30, alt: 10 },
    { tipo: "arco", raio: 95, graus: 40, alt: 18 },
    { tipo: "reta", m: 80, alt: 25 }, // o grid fica numa reta (o carro nasce 40 m antes da linha)
  ],
}

/**
 * A terceira pista: rua estreita à noite, no porto (estudo 01-cenarios.md). Muro perto
 * (2 m de calçada até ele), esquinas de 90° de raio curto, um grampo no Cais e uma curva
 * rápida no Guindaste: muda o jeito de guiar com pouco código. ~1,1 km, plana.
 */
export const PISTA_PORTO: PistaDef = {
  id: "porto",
  nome: "Rua do Porto",
  largura: 10,
  grama: 2, // com 1,6 o piloto a 88% batia no Guindaste
  ambiente: "porto",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Avenida" },
    { tipo: "arco", raio: 14, graus: 90, nome: "Alfândega" },
    { tipo: "reta", m: 90 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Armazém" },
    { tipo: "reta", m: 120 },
    { tipo: "arco", raio: 25, graus: -90, nome: "Mercado" },
    { tipo: "reta", m: 60 },
    { tipo: "arco", raio: 16, graus: 180, nome: "Cais" },
    { tipo: "reta", m: 50 },
    { tipo: "arco", raio: 30, graus: -90, nome: "Guindaste" },
    { tipo: "reta", m: 110, nome: "Beira do Cais" },
    { tipo: "arco", raio: 40, graus: 90, nome: "Farol" },
    { tipo: "reta", m: 0, livre: true },
    { tipo: "arco", raio: 14, graus: 90, nome: "Praça" },
    { tipo: "reta", m: 60 },
  ],
}

/**
 * A quarta pista: longa e aberta (estudo 11-pistas-longas.md, "pistas mais longas", com
 * curvas abertas para ultrapassar e se sentir no controle). 5,4 km no planalto da serra:
 * a Reta do Planalto sobe ~1,2 km até a crista e acaba no Gancho do Alto, a freada do
 * máximo; desce pela Descida Grande e pela Curva Longa (raios de 160 e 220 m, para andar
 * lado a lado) até o rio no vale, freia forte na Curva da Ponte, sobe pela Serpente e
 * pelos Esses e volta pela Reta da Subida (~0,8 km) até o Cotovelo, a terceira freada
 * forte. "Reta do Rio" e "Curva da Ponte" são os nomes que dão o rio e a passarela do
 * ambiente da serra (cenario.ts).
 */
export const PISTA_PLANALTO: PistaDef = {
  id: "planalto",
  escapes: true,
  nome: "Circuito do Planalto",
  largura: 12,
  grama: 9,
  pit: true,
  britas: ["Gancho do Alto", "Curva da Ponte", "Cotovelo"],
  ambiente: "serra",
  pecas: [
    { tipo: "reta", m: 150, nome: "Reta dos Boxes", alt: 20 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Planalto", alt: 34 }, // ~1030 m
    { tipo: "arco", raio: 30, graus: 100, nome: "Gancho do Alto", alt: 32 },
    { tipo: "reta", m: 220, alt: 20 },
    { tipo: "arco", raio: 160, graus: -60, nome: "Descida Grande", alt: 4 },
    { tipo: "reta", m: 260, alt: -6 },
    { tipo: "arco", raio: 220, graus: 90, nome: "Curva Longa", alt: -12 },
    { tipo: "reta", m: 380, nome: "Reta do Rio", alt: -14 },
    { tipo: "arco", raio: 55, graus: 80, nome: "Curva da Ponte", alt: -8 }, // r45 fazia o CARCARÁ a 100% sair de traseira (33°)
    { tipo: "reta", m: 120, alt: -2 },
    { tipo: "arco", raio: 70, graus: -70, nome: "Serpente", alt: 4 },
    { tipo: "reta", m: 90, alt: 8 },
    { tipo: "arco", raio: 70, graus: 70, alt: 10 },
    { tipo: "reta", m: 600, alt: 12 },
    { tipo: "arco", raio: 120, graus: -45, nome: "Esses do Planalto", alt: 14 },
    { tipo: "arco", raio: 120, graus: 45, alt: 16 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta da Subida", alt: 22 }, // ~800 m
    { tipo: "arco", raio: 35, graus: 110, nome: "Cotovelo", alt: 24 },
    { tipo: "reta", m: 550, alt: 22 },
    { tipo: "arco", raio: 250, graus: 40, nome: "Tangente do Alto", alt: 20 },
  ],
}

/**
 * A quinta pista: circuito de praia ao pôr do sol (estudo 01-cenarios.md, passo 4). A Orla
 * (~590 m) corre ao lado do mar e acaba no Pier, um gancho para a esquerda; a Reta do Farol
 * sobe até o Farolete, o segundo gancho; a Avenida das Palmeiras volta pelo alto, os esses
 * do Coqueiral e da Duna pedem ritmo, e o Retorno e a Ressaca (r150, de pé se a linha for
 * boa) devolvem o carro à Orla. O mar fica por fora da Orla (cenario.ts).
 * Mais longa (dono, 18/12): de 2,1 para 3,3 km. A Avenida ganhou os esses rápidos da Bossa e
 * mais 220 m, e a reta do Retorno também: a Orla passa de 530 m para quase 1 km à beira-mar.
 */
export const PISTA_LITORAL: PistaDef = {
  id: "litoral-longo", // id novo (18/12): os recordes da volta de 2,1 km ficam em "litoral"
  escapes: true,
  nome: "Circuito do Litoral",
  largura: 12,
  grama: 8,
  pit: true,
  britas: ["Pier", "Farolete"],
  ambiente: "litoral",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Orla" },
    { tipo: "arco", raio: 35, graus: 90, nome: "Pier" },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Farol" },
    { tipo: "arco", raio: 30, graus: 90, nome: "Farolete" },
    { tipo: "reta", m: 350, nome: "Avenida das Palmeiras" },
    { tipo: "arco", raio: 80, graus: 30, nome: "Bossa" },
    { tipo: "reta", m: 40 },
    { tipo: "arco", raio: 80, graus: -60 },
    { tipo: "reta", m: 40 },
    { tipo: "arco", raio: 80, graus: 30 },
    { tipo: "reta", m: 220 },
    { tipo: "arco", raio: 120, graus: 45, nome: "Coqueiral" },
    { tipo: "reta", m: 60 },
    { tipo: "arco", raio: 90, graus: -45, nome: "Duna" },
    { tipo: "reta", m: 150 },
    { tipo: "arco", raio: 55, graus: 90, nome: "Retorno" },
    { tipo: "reta", m: 220 },
    { tipo: "arco", raio: 150, graus: 90, nome: "Ressaca" },
    { tipo: "reta", m: 60 }, // o grid nasce 40 m antes da linha: na reta, não na Ressaca
  ],
}

/**
 * A sexta pista (dono, 11/12: "pistas mais longas: mais curvas, retas maiores, curvas mais
 * bruscas"): ~6,9 km de autódromo grande, a maior de todas. Duas retas de quase 1 km (o Retão
 * e a Reta do Lago) que acabam em freadas de grampo (o Grampo, de 16 m, a curva mais fechada do
 * jogo) e de cotovelo; a Chicane de 18 m logo depois; e o miolo rápido dos Esses e da Curvona,
 * para andar lado a lado. Sobe ~30 m do Lago até o Grampo.
 */
export const PISTA_INTERNACIONAL: PistaDef = {
  id: "internacional",
  escapes: true,
  nome: "Circuito Internacional",
  largura: 13,
  grama: 10,
  pit: true,
  britas: ["Grampo", "Cotovelo", "Chicane"],
  ambiente: "dia",
  pecas: [
    { tipo: "reta", m: 250, nome: "Reta dos Boxes", alt: 12 },
    { tipo: "reta", m: 0, livre: true, nome: "Retão", alt: 22 },
    { tipo: "arco", raio: 16, graus: 140, nome: "Grampo", alt: 24 },
    { tipo: "reta", m: 260, alt: 18 },
    { tipo: "arco", raio: 80, graus: -50, nome: "Esse do Bosque", alt: 12 },
    { tipo: "arco", raio: 80, graus: 50, alt: 8 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Bosque", alt: 2 },
    { tipo: "arco", raio: 140, graus: 40, nome: "Curva do Lago", alt: -4 },
    { tipo: "reta", m: 750, nome: "Reta do Lago", alt: -6 },
    { tipo: "arco", raio: 22, graus: 95, nome: "Cotovelo", alt: -4 },
    { tipo: "reta", m: 180, alt: 0 },
    { tipo: "arco", raio: 18, graus: -70, nome: "Chicane", alt: 2 },
    { tipo: "reta", m: 10, alt: 2.5 },
    { tipo: "arco", raio: 18, graus: 70, alt: 3 },
    { tipo: "reta", m: 650, nome: "Reta da Torre", alt: 10 },
    { tipo: "arco", raio: 110, graus: -45, nome: "Esses Rápidos", alt: 14 },
    { tipo: "arco", raio: 110, graus: 45, alt: 16 },
    { tipo: "reta", m: 200, alt: 18 },
    { tipo: "arco", raio: 200, graus: 60, nome: "Curvona", alt: 16 },
    { tipo: "reta", m: 150, alt: 14 },
    { tipo: "arco", raio: 45, graus: 25, nome: "Saída", alt: 12 },
    { tipo: "reta", m: 80, alt: 12 },
  ],
}

/**
 * A sétima pista (dono, 19/12: "pode planejar uma nova pista também"; estudo 15-sertao.md):
 * 4,15 km no sertão, de sol a pino. A Reta do Açude (~1,1 km com a dos boxes) acaba no
 * Mandacaru, um grampo de 180°; sobe para o Lajedo (r170, de pé com a linha boa), passa pelos
 * esses do Xique-Xique e pela Reta da Vaquejada até a Porteira, a segunda freada forte; desce
 * pela Cacimba, contorna o Juazeiro e volta pela Reta do Retorno e pela Curva do Vaqueiro.
 * Saiu de uma busca (retas livres de 700 a 900 m, nenhum trecho a menos de 50 m de outro).
 */
export const PISTA_SERTAO: PistaDef = {
  id: "sertao",
  escapes: true,
  nome: "Circuito do Sertão",
  largura: 12,
  grama: 9,
  pit: true,
  britas: ["Mandacaru", "Porteira"],
  ambiente: "sertao",
  pecas: [
    { tipo: "reta", m: 200, nome: "Reta dos Boxes", alt: 6 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Açude", alt: 2 }, // ~890 m
    { tipo: "arco", raio: 28, graus: 180, nome: "Mandacaru", alt: 3 },
    { tipo: "reta", m: 250, alt: 9 },
    { tipo: "arco", raio: 170, graus: -90, nome: "Lajedo", alt: 20 },
    { tipo: "reta", m: 120, alt: 22 },
    { tipo: "arco", raio: 65, graus: 30, nome: "Xique-Xique", alt: 23 },
    { tipo: "arco", raio: 65, graus: -30, alt: 23 },
    { tipo: "reta", m: 460, nome: "Reta da Vaquejada", alt: 17 },
    { tipo: "arco", raio: 38, graus: 130, nome: "Porteira", alt: 15 },
    { tipo: "reta", m: 270, alt: 11 },
    { tipo: "arco", raio: 95, graus: -70, nome: "Cacimba", alt: 7 },
    { tipo: "reta", m: 250, alt: 5 },
    { tipo: "arco", raio: 120, graus: 120, nome: "Juazeiro", alt: 4 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Retorno", alt: 3 }, // ~680 m
    { tipo: "arco", raio: 60, graus: 90, nome: "Curva do Vaqueiro", alt: 5 },
    { tipo: "reta", m: 60, alt: 6 }, // o grid nasce 40 m antes da linha: na reta, não na curva
  ],
}

/**
 * A oitava pista (dono, 24/12: "tracks mais diversas, tipo cidade ou quartos, nível NFS"; estudo
 * 19-outro-nivel.md, frente 1): circuito de rua no centro da cidade, à noite. Muro de concreto
 * colado no asfalto, esquinas de 90°, a chicane da Rotatória da Praça, o Túnel e a Avenida Central
 * (~490 m) da largada. Sem pit lane (a rua não tem box): corrida com troca de pneu ou gasolina
 * fica como na Rua do Porto, sem parada. ~1,9 km, plana.
 */
export const PISTA_CENTRO: PistaDef = {
  id: "centro",
  nome: "Circuito do Centro",
  largura: 11,
  grama: 1.5, // a calçada até o muro de concreto (o piloto a 100% passa limpo em todo carro)
  ambiente: "cidade",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Avenida Central" },
    { tipo: "arco", raio: 16, graus: 90, nome: "Esquina do Teatro" },
    { tipo: "reta", m: 180, nome: "Rua das Flores" },
    { tipo: "arco", raio: 16, graus: 90, nome: "Esquina da Catedral" },
    { tipo: "reta", m: 140, nome: "Rua do Comércio" },
    // a rotatória: abre para a direita, contorna a praça pela esquerda e volta para a rua
    { tipo: "arco", raio: 18, graus: -40, nome: "Rotatória da Praça" },
    { tipo: "arco", raio: 26, graus: 80 },
    { tipo: "arco", raio: 18, graus: -40 },
    { tipo: "reta", m: 120 },
    { tipo: "arco", raio: 14, graus: -90, nome: "Esquina do Cinema" },
    { tipo: "reta", m: 110 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Esquina da Banca" },
    { tipo: "reta", m: 200, nome: "Túnel" },
    { tipo: "arco", raio: 40, graus: 90, nome: "Curva do Viaduto" },
    { tipo: "reta", m: 0, livre: true, nome: "Rua do Viaduto" },
    { tipo: "arco", raio: 18, graus: 90, nome: "Esquina do Mercado" },
    { tipo: "reta", m: 80 }, // o grid nasce 40 m antes da linha: na reta, não na esquina
  ],
}

/**
 * A nona pista (dono, 24/12: "tipo cidade ou quartos"): o carro é um brinquedo num quarto
 * gigante (escala de ~1:64: o quarto de 5 × 4 m vira ~340 × 290 m). Autorama de plástico
 * sobre o taco e o tapete: a Reta do Tapete da largada, a Rampa dos Livros (sobe ~5 m e
 * desce), a reta Debaixo da Cama, os grampos da Perna da Escrivaninha e do Lápis e a Lombada da
 * Régua. O muro é a borda do autorama (cenario-quarto.ts). ~1,35 km.
 */
export const PISTA_QUARTO: PistaDef = {
  id: "quarto",
  nome: "Autorama do Quarto",
  largura: 10,
  grama: 1.5, // a aba do autorama até a borda
  ambiente: "quarto",
  // em cima da pilha de livros a borda do autorama some: dá para cair no taco (beirada.ts)
  beirada: true,
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Reta do Tapete", alt: 0 },
    { tipo: "arco", raio: 22, graus: 90, nome: "Curva da Cômoda", alt: 0 },
    { tipo: "reta", m: 70, alt: 0 },
    // a pilha de livros: as marcas viram rampa, e o alisado do relevo deixa o topo em ~5 m
    { tipo: "reta", m: 60, nome: "Rampa dos Livros", alt: 7 },
    { tipo: "reta", m: 40, alt: 7 },
    { tipo: "reta", m: 70, alt: 0 },
    { tipo: "arco", raio: 30, graus: 90, nome: "Curva do Abajur", alt: 0 },
    { tipo: "reta", m: 200, nome: "Debaixo da Cama", alt: 0 },
    { tipo: "arco", raio: 18, graus: 90, nome: "Curva do Tênis", alt: 0 },
    { tipo: "reta", m: 0, livre: true, nome: "Reta da Janela", alt: 0 },
    { tipo: "arco", raio: 40, graus: -45, nome: "Esses dos Blocos", alt: 0 },
    { tipo: "arco", raio: 40, graus: 45, alt: 0 },
    { tipo: "reta", m: 60, alt: 0 },
    { tipo: "arco", raio: 16, graus: -180, nome: "Perna da Escrivaninha", alt: 0 },
    { tipo: "reta", m: 50, alt: 0 },
    { tipo: "arco", raio: 20, graus: 180, nome: "Grampo do Lápis", alt: 0 },
    // a régua deitada atravessando o autorama: uma lombada de ~40 cm, sem voo
    { tipo: "reta", m: 40, nome: "Lombada da Régua", alt: 1.5 },
    { tipo: "reta", m: 40, alt: 0 },
    { tipo: "arco", raio: 26, graus: 90, nome: "Curva da Caixa", alt: 0 },
    { tipo: "reta", m: 70, alt: 0 },
  ],
}

/**
 * A décima pista (estudo 19, frente 1): o estacionamento do subsolo de um prédio, em três andares.
 * Larga no térreo, desce dois andares por rampas em meia-volta (a planta não deixa um trecho
 * passar por cima de outro: a espiral é um grampo que desce 4 m), passa pelos pilares do Esse do
 * Pilar e da Chicane das Vagas, corre o Corredor C no fundo e sobe pela Rampa de Saída (~150 m).
 * Estreita e técnica. ~1,3 km.
 */
export const PISTA_SUBSOLO: PistaDef = {
  id: "subsolo",
  nome: "Garagem do Subsolo",
  largura: 9,
  grama: 1.5, // a faixa de pedestre pintada até a mureta
  ambiente: "subsolo",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Corredor do Térreo", alt: 0 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Curva da Portaria", alt: 0 },
    { tipo: "reta", m: 70, alt: 0 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Curva do Elevador", alt: 0 },
    { tipo: "reta", m: 120, nome: "Corredor A", alt: 0 },
    { tipo: "arco", raio: 22, graus: -35, nome: "Esse do Pilar", alt: 0 },
    { tipo: "arco", raio: 22, graus: 35, alt: 0 },
    { tipo: "reta", m: 50, alt: 0 },
    { tipo: "arco", raio: 16, graus: -180, nome: "Espiral do 1º Subsolo", alt: -4 },
    { tipo: "reta", m: 90, nome: "Corredor B", alt: -4 },
    { tipo: "arco", raio: 20, graus: 30, nome: "Chicane das Vagas", alt: -4 },
    { tipo: "arco", raio: 20, graus: -30, alt: -4 },
    { tipo: "reta", m: 80, alt: -4 },
    { tipo: "arco", raio: 16, graus: 180, nome: "Espiral do 2º Subsolo", alt: -8 },
    { tipo: "reta", m: 270, nome: "Corredor C", alt: -8 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Curva da Saída", alt: -8 },
    { tipo: "reta", m: 0, livre: true, nome: "Rampa de Saída", alt: 0 },
    { tipo: "arco", raio: 14, graus: 90, nome: "Curva da Cancela", alt: 0 },
    { tipo: "reta", m: 60, alt: 0 },
  ],
}

/**
 * A décima primeira pista (dono, 26/12: "cidade pique Shibuya (inclusive tinha que ter uma track de
 * Shibuya né?)"; estudo 22, frente 3): circuito de rua noturno inspirado no centro de Tóquio, sem
 * loja, placa ou marca de verdade (cenario-toquio.ts). A Avenida do Telão da largada acaba no
 * Cruzamento, o largo das faixas em diagonal; o miolo é de vielas estreitas entre prédios altos e
 * finos (as Lanternas e o Neon), a Curva do Trilho abre a reta Sob o Trilho, que desvia da pilastra
 * na Chicane do Trem e passa debaixo da linha elevada até a Esquina da Estação (a freada mais
 * forte), e a Avenida Expressa volta sob o viaduto. Sem pit lane (rua não tem box), plana. 2.059 m.
 */
export const PISTA_SHIBUYA: PistaDef = {
  id: "shibuya",
  nome: "Circuito de Shibuya",
  largura: 12,
  grama: 1.6, // a calçada até a barreira de concreto
  ambiente: "toquio",
  pecas: [
    { tipo: "reta", m: 0, livre: true, nome: "Avenida do Telão" },
    // o largo do cruzamento: raio aberto, dá para tomar rápido e lado a lado
    { tipo: "arco", raio: 30, graus: 90, nome: "Cruzamento" },
    { tipo: "reta", m: 170, nome: "Rua das Lanternas" },
    { tipo: "arco", raio: 15, graus: -90, nome: "Esquina das Lanternas" },
    { tipo: "reta", m: 90 },
    { tipo: "arco", raio: 15, graus: 90, nome: "Esquina do Neon" },
    { tipo: "reta", m: 150, nome: "Viela do Neon" },
    { tipo: "arco", raio: 60, graus: 90, nome: "Curva do Trilho" },
    // debaixo da linha do trem: a reta mais longa, cortada no meio pela chicane da pilastra
    { tipo: "reta", m: 260, nome: "Sob o Trilho" },
    { tipo: "arco", raio: 22, graus: -40, nome: "Chicane do Trem" },
    { tipo: "reta", m: 10 },
    { tipo: "arco", raio: 22, graus: 40 },
    { tipo: "reta", m: 240 },
    { tipo: "arco", raio: 17, graus: 90, nome: "Esquina da Estação" },
    { tipo: "reta", m: 0, livre: true, nome: "Avenida Expressa" },
    { tipo: "arco", raio: 22, graus: 90, nome: "Esquina da Ladeira" },
    { tipo: "reta", m: 80 }, // o grid nasce 40 m antes da linha: na reta, não na esquina
  ],
}

/**
 * As pistas do protótipo, na ordem da tecla X (e dos cartões do lobby): Autódromo, Serra,
 * Rua do Porto, Planalto, Litoral, Internacional, Sertão, Centro, Quarto, Subsolo e Shibuya. Só
 * dados, sem Three: o lobby lê daqui sem carregar o 3D. A lista só cresce no fim (o desafio do dia
 * e os recordes contam com a ordem).
 */
export const PISTAS: PistaDef[] = [PISTA_TESTE, PISTA_SERRA, PISTA_PORTO, PISTA_PLANALTO, PISTA_LITORAL, PISTA_INTERNACIONAL, PISTA_SERTAO, PISTA_CENTRO, PISTA_QUARTO, PISTA_SUBSOLO, PISTA_SHIBUYA]

/** Percorre as peças com as retas livres em `livres` metros. Devolve as amostras e o erro de fechamento. */
function percorrer(def: PistaDef, livres: number[]) {
  const xs: number[] = [], ys: number[] = [], rumos: number[] = [], ks: number[] = []
  const marcas: { i: number; peca: Peca }[] = []
  let x = 0, y = 0, h = 0, l = 0
  for (const p of def.pecas) {
    marcas.push({ i: xs.length, peca: p })
    const m = p.tipo === "reta" ? (p.livre ? livres[l++] : p.m) : p.raio * Math.abs(p.graus) * Math.PI / 180
    const k = p.tipo === "arco" ? Math.sign(p.graus) / p.raio : 0
    // amostra a peça em passos de até PASSO metros, sem perder o resto
    const passos = Math.max(1, Math.round(m / PASSO)), ds = m / passos
    for (let s = 0; s < passos; s++) {
      xs.push(x); ys.push(y); rumos.push(h); ks.push(k)
      if (k === 0) { x += Math.cos(h) * ds; y += Math.sin(h) * ds }
      else {
        const h2 = h + k * ds
        x += (Math.sin(h2) - Math.sin(h)) / k; y += (Math.cos(h) - Math.cos(h2)) / k
        h = h2
      }
    }
  }
  return { xs, ys, rumos, ks, marcas, fim: { x, y, h } }
}

/** Fecha a volta com as duas retas livres e amostra a linha central. */
export function montarPista(def: PistaDef): Pista {
  const livres = def.pecas.filter((p) => p.tipo === "reta" && p.livre)
  if (livres.length !== 2) throw new Error(`pista ${def.id}: precisa de exatamente duas retas livres`)
  const giro = def.pecas.reduce((s, p) => s + (p.tipo === "arco" ? p.graus : 0), 0)
  if (Math.abs(Math.abs(giro) - 360) > 1e-6) throw new Error(`pista ${def.id}: as curvas somam ${giro}°, e não ±360°`)
  // o fim é linear nas duas retas livres: fim(L) = fim(0) + L1·u1 + L2·u2
  const zero = percorrer(def, [0, 0]).fim
  const u = [1, 0].map((_, j) => {
    const a = percorrer(def, j === 0 ? [1, 0] : [0, 1]).fim
    return { x: a.x - zero.x, y: a.y - zero.y }
  })
  const det = u[0].x * u[1].y - u[1].x * u[0].y
  if (Math.abs(det) < 1e-6) throw new Error(`pista ${def.id}: as retas livres são paralelas`)
  const L1 = (-zero.x * u[1].y + u[1].x * zero.y) / det
  const L2 = (-u[0].x * zero.y + zero.x * u[0].y) / det
  if (L1 < 20 || L2 < 20) throw new Error(`pista ${def.id}: retas livres curtas demais (${L1.toFixed(0)} e ${L2.toFixed(0)} m)`)
  const r = percorrer(def, [L1, L2])

  const n = r.xs.length
  const curvas: Curva[] = []
  for (let j = 0; j < r.marcas.length; j++) {
    const { i, peca } = r.marcas[j]
    if (peca.tipo !== "arco") continue
    const fim = (j + 1 < r.marcas.length ? r.marcas[j + 1].i : n) - 1
    const ant = curvas[curvas.length - 1]
    // arcos seguidos para o mesmo lado são uma curva só (o caracol), com o nome do primeiro
    if (ant && !peca.nome && ant.fim === i - 1 && ant.lado === Math.sign(peca.graus)) { ant.fim = fim; ant.raio = Math.min(ant.raio, peca.raio); continue }
    curvas.push({ nome: peca.nome ?? `${(ant?.nome ?? "Curva").replace(/ \(saída\)$/, "")} (saída)`, ini: i, fim, raio: peca.raio, lado: Math.sign(peca.graus) as 1 | -1 })
  }
  const retas: Trecho[] = []
  r.marcas.forEach(({ i, peca }, j) => {
    if (peca.tipo === "reta" && peca.nome) retas.push({ nome: peca.nome, ini: i, fim: (j + 1 < r.marcas.length ? r.marcas[j + 1].i : n) - 1 })
  })
  // brita por fora da curva, da freada até bem depois da saída (quem passa reto ou abre demais)
  const brita = new Int8Array(n)
  for (const nome of def.britas ?? []) {
    const c = curvas.find((q) => q.nome === nome)
    if (!c) throw new Error(`pista ${def.id}: brita numa curva que não existe (${nome})`)
    for (let i = c.ini - BRITA_ANTES; i <= c.fim + BRITA_DEPOIS; i++) brita[(i + n) % n] = -c.lado
  }
  const escape = new Int8Array(n)
  if (def.escapes) for (const c of curvas) {
    if (c.raio > ESCAPE.raio) continue
    for (let i = c.ini - ESCAPE.antes; i <= c.fim + ESCAPE.depois; i++) { const k = (i + n) % n; if (!brita[k]) escape[k] = -c.lado }
  }
  const { z, inclina, kv } = relevo(def, r.marcas, n)
  const p: Pista = {
    z, inclina, kv, plana: !z.some((h) => h !== 0),
    def, n, comprimento: n * PASSO === 0 ? 0 : r.xs.reduce((s, _, k) => s + Math.hypot(r.xs[(k + 1) % n] - r.xs[k], r.ys[(k + 1) % n] - r.ys[k]), 0),
    x: Float64Array.from(r.xs), y: Float64Array.from(r.ys), rumo: Float64Array.from(r.rumos), k: Float64Array.from(r.ks),
    curvas, retas, brita, escape, meia: def.largura / 2, muro: def.largura / 2 + def.grama, pit: null,
  }
  p.pit = pitDa(p, def.pit === true)
  return p
}

/** Alturas das peças → altura, inclinação e curva vertical em cada amostra (volta fechada). */
function relevo(def: PistaDef, marcas: { i: number; peca: Peca }[], n: number) {
  const z = new Float64Array(n), inclina = new Float64Array(n), kv = new Float64Array(n)
  const nos: { i: number; h: number }[] = []
  marcas.forEach(({ peca }, j) => { if (peca.alt !== undefined) nos.push({ i: j + 1 < marcas.length ? marcas[j + 1].i : n, h: peca.alt }) })
  if (!nos.length) return { z, inclina, kv }
  if (def.pecas[def.pecas.length - 1].alt === undefined) throw new Error(`pista ${def.id}: com relevo, a última peça precisa de altura (é a da linha de chegada)`)
  // rampa entre as marcas, dando a volta (a última marca é a altura da linha, no índice n ≡ 0)
  for (let k = 0; k < nos.length; k++) {
    const a = k === 0 ? { i: nos[nos.length - 1].i - n, h: nos[nos.length - 1].h } : nos[k - 1], b = nos[k]
    for (let i = Math.max(0, a.i); i < b.i; i++) z[i] = a.h + (b.h - a.h) * (i - a.i) / (b.i - a.i)
  }
  // três médias móveis: a rampa vira morro sem quina (a curva vertical fica contínua)
  const meio = Math.round(RELEVO_LISO / PASSO / 2), tmp = new Float64Array(n)
  for (let passe = 0; passe < 3; passe++) {
    let soma = 0
    for (let o = -meio; o <= meio; o++) soma += z[(o + n) % n]
    for (let i = 0; i < n; i++) {
      tmp[i] = soma / (2 * meio + 1)
      soma += z[(i + meio + 1) % n] - z[(i - meio + n) % n]
    }
    z.set(tmp)
  }
  const d = 5 // m de cada lado para as derivadas
  for (let i = 0; i < n; i++) {
    const a = z[(i - d + n) % n], b = z[(i + d) % n]
    inclina[i] = (b - a) / (2 * d * PASSO)
    kv[i] = (b - 2 * z[i] + a) / (d * PASSO) ** 2
  }
  return { z, inclina, kv }
}

export interface Projecao { i: number; s: number; lado: number; rumo: number }

/**
 * Onde o ponto (px, py) está na pista: amostra mais próxima, distância ao longo da
 * volta (s) e distância lateral com sinal (> 0 à esquerda). `dica` é a amostra do
 * quadro anterior: a busca é local, então custa pouco. Com `em`, escreve nele em vez de criar
 * outra: o passo de 240 Hz do jogador, dos rivais, do tráfego, da polícia e da arrancada passa a
 * própria projeção (estudo 21). Quem guarda a de antes para comparar não pode passar a mesma.
 */
export function projetar(p: Pista, px: number, py: number, dica = -1, em?: Projecao, janela = 40): Projecao {
  let melhor = 0, d2 = Infinity
  if (dica < 0) {
    for (let i = 0; i < p.n; i++) { const d = (p.x[i] - px) ** 2 + (p.y[i] - py) ** 2; if (d < d2) { d2 = d; melhor = i } }
  } else {
    // `janela`: quantas amostras para cada lado da dica (a física usa as 40 de sempre; o desenho, que
    // procura um ponto a poucos metros do carro, pede menos)
    for (let o = -janela; o <= janela; o++) {
      const i = (dica + o + p.n) % p.n
      const d = (p.x[i] - px) ** 2 + (p.y[i] - py) ** 2
      if (d < d2) { d2 = d; melhor = i }
    }
  }
  const i = melhor, h = p.rumo[i]
  const dx = px - p.x[i], dy = py - p.y[i]
  const ao = dx * Math.cos(h) + dy * Math.sin(h)    // à frente da amostra
  const lado = -dx * Math.sin(h) + dy * Math.cos(h) // à esquerda da linha
  // dentro de um arco o rumo gira; a projeção pela tangente basta a 1 m de passo.
  // s pela fração da volta (como disputa.ts): cada peça arredonda o passo, então n·PASSO
  // não é o comprimento. Com i·PASSO, quando as amostras somavam mais que a volta, o fim
  // dava s além do comprimento, o resto jogava para perto de 0 e o carro "cruzava a linha"
  // antes dela: uma volta de 0,05 s valia recorde (estudo 11-pistas-longas.md)
  const s = (i + ao / PASSO) * (p.comprimento / p.n), sv = (s % p.comprimento + p.comprimento) % p.comprimento
  if (em) { em.i = i; em.s = sv; em.lado = lado; em.rumo = h; return em }
  return { i, s: sv, lado, rumo: h }
}

/** Ponto da linha central deslocado `lado` metros para a esquerda, na amostra i. */
export function pontoLateral(p: Pista, i: number, lado: number) {
  const j = ((i % p.n) + p.n) % p.n, h = p.rumo[j]
  return { x: p.x[j] - Math.sin(h) * lado, y: p.y[j] + Math.cos(h) * lado }
}
