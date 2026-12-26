# Pesquisa: chuva de verdade (frente 6 do estudo 22)

Three.js 0.187, WebGLRenderer (WebGL2), alvo de 60 qps em celular médio. Nenhum código do jogo foi alterado.

**Como ler os custos:** são estimativas minhas (chamadas de desenho, amostras de textura, área de tela), não medições. Precisam ser conferidas num aparelho de verdade. Onde há número medido, a fonte está indicada.

## 0. O que o jogo já tem

| Peça | Onde | O que faz hoje |
|---|---|---|
| Para-brisa | `parabrisa3d.ts` | textura de canvas com gotas paradas (é o "png" de que o dono reclamou), sem refração; duas palhetas; a função `desde()` no shader já sabe há quanto tempo a palheta passou em cada pixel |
| Chuva caindo | `estacao3d.ts` (`Precipitacao`) | 2400 `LineSegments` de 1 px, atualizados na CPU |
| Asfalto | `render3d.ts` | `MeshPhongMaterial` escurecido com specular |
| Poças | `cenario3d.ts` (`montarPocas`) | planos translúcidos de cor fixa |
| Faróis | `farois3d.ts` | mancha aditiva no chão e brilho em `Points` |
| Spray | `particulas3d.ts` | reaproveita a fumaça, com outra cor |

Ou seja, a base está pronta. O salto vem de trocar os shaders, sem mudar a estrutura.

## 1. Gotas no para-brisa e limpador

### Técnica A: gotas procedurais no shader (estilo "Heartfelt")

Como funciona (lido num porte do shader de BigWings):

- Três camadas somadas: gotículas paradas (grade 40x que aparece e some) e duas camadas de gotas que escorrem (grade 12x2, a segunda em escala 1,85).
- Cada célula sorteia fase e posição com um hash.
- A queda usa um "dente de serra" suave: `smoothstep(0,b,t) * smoothstep(1,b,t)`, mais um zigue-zague `sin(y + sin(y))`.
- O rastro é uma faixa acima da gota, que afina, com gotículas deixadas dentro dela.
- A normal sai da diferença finita do campo de altura (3 avaliações) ou de `dFdx/dFdy` (1 avaliação, mais barato e mais serrilhado).
- A refração é `texture(fundo, uv + n * força)`.

**O pulo do gato para o limpador (sem render target):** uma gota só existe se nasceu depois da última passada da palheta. O `desde()` que já temos responde isso.

```glsl
float s = min(desde(p, uPiv0), desde(p, uPiv1));   // segundos desde a última varrida
vec2 cel = floor(p * uGrade); vec3 h = hash33(vec3(cel, 1.0));
float idade = fract(uT / uVida + h.z) * uVida;     // há quanto tempo a gota desta célula caiu
float existe = step(idade, s) * step(h.x, uForca); // caiu depois da palheta, e chove o bastante
float d = length(fract(p * uGrade) - 0.5 - (h.xy - 0.5) * 0.6);
float altura = existe * smoothstep(0.3, 0.0, d);
```

No rastro, a mesma conta vale com "há quanto tempo a cabeça da gota passou por este pixel".

**Vento e velocidade:** o sentido do escorrimento é `mix(vec2(0,-1), vec2(dirLateral, 1), smoothstep(8.0, 30.0, v))`. Devagar a gota desce; rápido ela sobe e abre para os lados. Some a aceleração lateral em `dirLateral`. Acumule o deslocamento na CPU (`uFluxo += dir * vel * dt`) em vez de multiplicar `dir * uT`, senão as gotas saltam quando a direção muda.

**Custo:** 1 chamada, a que já existe. No celular o peso é a área: o vidro cobre boa parte da tela. Use 1 camada parada mais 1 que escorre, normal por `dFdx/dFdy` e nenhum blur.

### Técnica B: mapa de gotas em render target, com o limpador apagando

- Um alvo pequeno (256x128, RGBA8) no espaço UV do vidro. R e G guardam a normal, B a altura, A a máscara.
- A CPU simula de 100 a 200 gotas (posição, massa, velocidade). Elas são carimbadas por `InstancedMesh`.
- Não limpe o alvo a cada quadro (`autoClear = false`). Um quad de desbotamento apaga aos poucos, e é isso que cria os rastros.
- O limpador desenha um **setor de anel** entre o ângulo anterior e o atual, zerando o alvo. A chuva volta a encher sozinha.
- Não precisa de ping-pong, porque só se usa blending.

**Custo:** 2 ou 3 chamadas extras num alvo minúsculo, e um shader do vidro bem barato (1 amostra do mapa mais 1 do fundo).

**Ganho sobre a A:** gotas que se juntam, correm, empurram água na borda da palheta e reagem a freada e curva.

**Referências:** [rain-on-windshield, Unity HDRP](https://github.com/olivierprat/rain-on-windshield) (textura que acumula, mais limpador), [jeantimex/raindrop](https://github.com/jeantimex/raindrop) (máscara 512x512 pintada e que se refaz; é WebGPU) e o capítulo da [Tatarchuk](https://advances.realtimerendering.com/s2006/Chapter3-Artist-Directable_Real-Time_Rain_Rendering_in_City_Environments.pdf).

### Técnica C: canvas 2D como textura (Codrops)

As gotas pequenas ficam num canvas e as grandes as apagam com `destination-out`; a cor codifica a normal ([artigo](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/), [código](https://github.com/codrops/RainEffect)). A ideia é ótima, mas enviar o canvas à GPU a cada quadro pesa no celular. **Não recomendo**; vale copiar só a lógica de simulação para a técnica B.

### De onde vem a imagem refratada

| Opção | Como | Custo | Uso |
|---|---|---|---|
| Cópia do quadro | depois do mundo e antes do vidro, `renderer.copyFramebufferToTexture`, só no retângulo do vidro | 1 cópia por quadro; em GPU móvel pode ser cara. Testar com `antialias: true` | gráfico normal |
| Fundo falso | a gota mostra céu embaixo e chão em cima (lente invertida), tingida por `uCorCeu`, `uCorChao` e as luzes próximas | quase zero | `leve` |
| Renderizar a cena de novo | alvo de baixa resolução | caro | não usar |

```glsl
vec2 n = vec2(dFdx(altura), dFdy(altura)) * uRefr;
vec3 fundo = texture(uQuadro, gl_FragCoord.xy / uRes - n).rgb;  // sinal negativo: imagem invertida
vec3 cor = fundo * (1.0 - 0.35 * borda) + uLuzCor * brilho;     // borda escura + ponto de luz
```

### Como os jogos fazem

- **DriveClub:** segundo a imprensa, as gotas respondem à velocidade e ao vento, e o vidro seca conforme o número de passadas ([GamingBolt](https://gamingbolt.com/driveclub-uses-real-world-weather-physics-weather-effects-compared-with-forza-horizon-2), [TheSixthAxis](https://www.thesixthaxis.com/2014/06/18/driving-rain-driveclubs-weather-and-how-the-delay-benefits-us-all/)). Um projeto de engenharia reversa descreve mapa de altura e normal das gotas em 2048x1024, passe de refração em meia resolução e um passe "wiper clear" ([PR](https://github.com/OverkillLabs3/driveclub-recomp/pull/414)). É a mesma família da técnica B. Não é fonte oficial.
- **Forza Motorsport 6:** o que achei trata de poças e aquaplanagem, não do vidro ([exemplo](https://www.teamvvv.com/news/forza-motorsport-6s-wet-weather-will-be-like-nothing-youve-seen-before/)).
- **Gran Turismo 7:** há gotas que o limpador tira ([review](https://www.gtplanet.net/gran-turismo-7-review-return-of-the-king/)); não achei explicação técnica.

**Recomendação para celular:** técnica A com o teste "nasceu depois da palheta". Não tem estado nem render target, e cai bem sobre o `parabrisa3d.ts`. Se o dono achar "arrumadinho demais", somar umas 30 gotas grandes simuladas (técnica B) só no gráfico normal.

**Limpador com cara de verdade** (ideias minhas): palheta com braço e borracha separados; um filete de água empurrado na frente dela (`exp(-distAng * 40.0)` do lado para onde vai); um véu fino que evapora em 0,3 s depois da passada (`1.0 - smoothstep(0.0, 0.3, s)`); som no ciclo.

## 2. Pista molhada

### 2.1 Material molhado (base obrigatória)

- Do [Lagarde](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/): o difuso é multiplicado por `mix(1.0, mix(1.0, 0.2, porosidade), molhado)` e o brilho sobe. Poça é superfície lisa (normal achatada).
- O [guia de reflexos](https://threejsresources.com/guides/reflections) sugere escurecer o albedo de 30% a 50%.
- No nosso caso: `onBeforeCompile` no material do asfalto, com uma textura de ruído em XZ do mundo definindo película fina e poça. Substitui os planos de `montarPocas` e acaba com a borda reta. A posição das poças precisa continuar vindo de `pocasDa` (a física usa), por máscara ou atributo de vértice.

```glsl
float ruido  = texture(uRuido, vMundo.xz * 0.04).r;
float poca   = smoothstep(0.55, 0.65, ruido + vPoca) * uMolhado;
diffuseColor.rgb *= mix(1.0, 0.45, uMolhado);
float fres   = pow(1.0 - max(dot(V, N), 0.0), 5.0);
vec3  reflexo = textureCube(uCeu, reflect(-V, Nond)).rgb;   // Nond: normal com os anéis
gl_FragColor.rgb += reflexo * mix(0.02, 1.0, fres) * mix(0.25, 1.0, poca) * uMolhado;
```

**Custo:** nenhuma chamada a mais, 2 ou 3 amostras. O cubemap já existe em parte (`reflexo.ts`).

### 2.2 Reflexo das luzes

| Técnica | Como | Custo | Celular |
|---|---|---|---|
| **A. Riscos falsos esticados** (Tatarchuk, ToyShop) | um quad por luz (farol, lanterna, neon, poste), deitado no asfalto e esticado na direção da câmera, borrado, aditivo, todos num `InstancedMesh` | 1 chamada; só preenchimento | **sim, recomendado** |
| B. Espelho só das luzes | câmera espelhada renderiza apenas a camada dos emissivos num alvo de 1/4, amostrado no asfalto | 1 passe barato | gráfico normal |
| C. Espelho planar completo | cena inteira de novo, meia resolução ([Anderson Mancini](https://andersonmancini.dev/blog/wet-ground-without-ssr), [wet-ground.md](https://github.com/ektogamat/threejs-conference/blob/main/docs/techniques/wet-ground.md)) | dobra as chamadas; o `Reflector` é espelho perfeito e a pista tem subida | só desktop, pista plana |
| D. SSR | marcha de raio na tela | alto | não |

O ponto do reflexo no chão sai de semelhança de triângulos:

```glsl
// L = posição da luz, hc e hl = alturas da câmera e da luz acima do asfalto
vec2 centro = mix(cameraPosition.xz, L.xz, hc / (hc + hl));
vec2 ver = normalize(centro - cameraPosition.xz), lado = vec2(-ver.y, ver.x);
vec2 p = centro + lado * position.x * largura + ver * position.z * comprimento; // comprimento >> largura
// no fragmento: brilho quebrado pelo ruído do asfalto e pelos anéis, para não parecer adesivo
```

A Tatarchuk ainda borra o buffer na vertical e distorce pela normal, em meia resolução. No celular, pinte o borrão já na textura do quad. Lembre de esconder o risco quando a luz sai de cena (o capítulo relata o "fantasma" da lanterna do táxi). Esta é a técnica para a Shibuya com neon.

### 2.3 Anéis das gotas

1. **Textura de anéis** ([Lagarde 2b](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/)): R é a distância ao centro, GB a direção, A a fase. Duas camadas com tempos diferentes. Gere a textura uma vez, em `DataTexture`. **Recomendada para celular:** 2 amostras. Ele alerta que o mipmap apaga os anéis, então desbote por distância.

```glsl
vec4 r = texture(uAneis, vMundo.xz * 0.8);
float f = fract(uT + r.a);
float onda = r.r * sin(clamp((r.r - 1.0 + f) * 9.0, 0.0, 3.0) * 3.14159) * (1.0 - f);
vec2 incl = (r.gb * 2.0 - 1.0) * onda;
```

2. **Células procedurais 3x3** ([mesma ideia em TSL](https://andersonmancini.dev/blog/wet-ground-without-ssr)): sem textura e mais bonito de perto, mas são 9 iterações por pixel do maior objeto da tela. O autor desliga entre 8 e 30 m.
3. **Respingos em geometria:** 100 a 200 quads instanciados com coroa animada, em volta do carro, 1 chamada. Bom como tempero.

### 2.4 Spray atrás dos pneus

- **A. Partículas macias esticadas** (instanciadas, um lote só para todos os carros): nascem na roda de trás, sobem, crescem e somem, com taxa proporcional a `velocidade²`. Custo é overdraw; limite o tamanho na tela e desbote perto da câmera.
- **B. "Cauda de galo" em malha:** 2 ou 3 planos cruzados atrás de cada carro, com textura de ruído rolando e alfa pela velocidade. 1 `InstancedMesh`, custo previsível. **Recomendada para rivais**; a A fica para o jogador.
- **C. Partículas em baixa resolução com mistura** ([GPU Gems 3, cap. 23](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles)): pensada para preenchimento pesado. Precisa de passe extra; não vale aqui.
- Em vez de partícula macia com profundidade, desbote pela altura: `a *= smoothstep(0.0, 0.4, y - yChao)`.

## 3. Faróis atravessando a chuva

É o efeito de maior retorno para a abertura.

### 3.1 Gotas que acendem só dentro do feixe (quase de graça)

Vai no vertex shader da chuva (seção 4), com os 4 faróis mais próximos em uniforms.

```glsl
uniform vec3 uFarolPos[4], uFarolDir[4], uFarolCor[4];
vec3 luz = vec3(0.0);
for (int i = 0; i < 4; i++) {
  vec3 d = centro - uFarolPos[i]; float dist = length(d);
  float cone = smoothstep(0.90, 0.98, dot(d / dist, uFarolDir[i]));
  luz += uFarolCor[i] * cone / (1.0 + 0.02 * dist * dist);
}
vCor = uCorChuva * 0.12 + luz * 2.5;   // apagada no escuro, forte no facho (blending aditivo)
```

A Tatarchuk observa que a chuva fisicamente correta fica fraca demais e puxa o brilho para o branco, truque de cinema. Vale fazer o mesmo.

### 3.2 Cone volumétrico falso

| Técnica | Como | Custo |
|---|---|---|
| **A. Cone aditivo** | `ConeGeometry` aberto, `depthWrite: false`, alfa caindo no comprimento e nas bordas (fresnel), ruído rolando | 1 chamada instanciada para todos; preenchimento médio |
| B. Quad com billboarding cilíndrico | plano que só gira no eixo do feixe ([repositório, MIT](https://github.com/TrentSterling/threejs-volumetric-beam)) | o mais barato; some quando o eixo aponta para a câmera, e aí o halo cobre |
| C. God rays por blur radial | pós-processamento | caro; não |

```glsl
float borda = pow(abs(dot(normalize(vNormalV), normalize(vVerV))), 2.0); // some na silhueta
float comp  = pow(1.0 - vU, 2.0);                                         // vU: 0 no farol, 1 na ponta
float nevoa = 0.6 + 0.4 * texture(uRuido, vec2(vU * 2.0 - uT * 1.5, vAng)).r;
gl_FragColor = vec4(uCor * borda * comp * nevoa * uIntensidade, 1.0);
```

Para celular: **B** nos rivais, **A** no jogador e nas cenas de abertura. Desbote o cone quando a câmera entra nele.

### 3.3 Halo sem bloom

- Quad voltado para a câmera, aditivo, com textura de núcleo pequeno e cauda longa. Na chuva: maior e mais forte (o brilho enevoado do capítulo da Tatarchuk).
- Some um risco horizontal fino (anamórfico) na abertura.
- Prefira quads a `Points`: o tamanho máximo do ponto varia entre GPUs.
- `UnrealBloomPass` só no desktop e só nas cinemáticas, se medir bem.

### 3.4 Luz no chão molhado

- **Decal projetado** (o que já fazemos): **mantenha**. Na chuva, acrescente o risco esticado da seção 2.2 para os faróis que vêm de frente e as lanternas da frente.
- **`SpotLight` de verdade**, até com [`map`](https://threejs.org/docs/pages/SpotLight.html) como máscara do facho (funciona sem `castShadow`): pesa em todo pixel iluminado, e o `MeshLambert/Phong` paga por luz. No máximo uma, só na abertura.

## 4. Chuva caindo

### Técnica A: quads instanciados, tudo no vertex shader (recomendada)

```glsl
attribute vec3 aSemente;                       // 0..1, fixa
uniform vec3 uCaixa, uCam, uDesloc, uVelRel;   // uDesloc = acumulado de (vento + queda) * dt, mod uCaixa
void main() {
  vec3 p = mod(aSemente * uCaixa + uDesloc - uCam, uCaixa) - 0.5 * uCaixa + uCam;
  vec3 cauda = uVelRel * 0.02;                 // uVelRel = velocidade da gota menos a da câmera
  vec3 lado  = normalize(cross(cauda, cameraPosition - p)) * 0.008;
  vec3 w = p - cauda * position.y + lado * position.x;  // position: x em [-1,1], y em [0,1]
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
```

- A 200 km/h o risco quase deita na direção do carro, e isso vende a velocidade. Limite o comprimento (cerca de 2 m).
- Acumule `uDesloc` na CPU, com módulo, para não perder precisão com o tempo.
- De dentro da cabine, não deixe a chuva atravessar o habitáculo: comece a caixa depois do vidro. No túnel, zere.
- **Custo:** 1 chamada, zero CPU. De 3000 a 6000 riscos no celular. A força da chuva muda por `instanceCount`.
- Referências: [notas de shader de clima](https://github.com/CK42BB/procedural-weather-threejs/blob/main/weather-shaders.md), [collision-rain.md](https://github.com/ektogamat/threejs-conference/blob/main/docs/techniques/collision-rain.md) (WebGPU).

### Técnica B: `LineSegments` na CPU (o que temos)

Serve de reserva. Linha de 1 px some em tela densa e não engrossa; o laço e o envio do buffer custam CPU.

### Técnica C: cortinas de chuva

Um cilindro ou 2 planos em volta da câmera com textura de riscos rolando em 2 ou 3 velocidades. Dá densidade ao longe com 1 chamada. Cuidado com o preenchimento em tela cheia; use como complemento leve.

### Técnica D: camada composta em tela cheia

A da Tatarchuk (várias profundidades num passe). É boa em desktop; no celular a C é mais simples.

## 5. Ordem sugerida

1. Chuva instanciada mais gotas acesas pelos faróis (um shader só, efeito imediato).
2. Para-brisa com refração e limpador de verdade.
3. Asfalto molhado mais riscos de reflexo.
4. Anéis, spray e cones.

Modo `leve`: sem cópia do quadro (fundo falso), metade dos riscos, sem cones nos rivais, sem anéis.

## 6. Licenças

- **Heartfelt:** o [original no Shadertoy](https://www.shadertoy.com/view/ltffzl) respondeu 403, então não li a licença. O padrão do Shadertoy é CC BY-NC-SA, que não permite uso comercial. **Reimplementar a ideia, sem copiar código.** O [porte lido](https://docs.rs/crate/par-term/0.32.2/source/shaders/rain.glsl) também não mostra licença.
- [threejs-conference](https://github.com/ektogamat/threejs-conference): código MIT (o grafo de gotas vem de rocksdanister/rain e pede crédito); os assets têm regras próprias.
- [threejs-volumetric-beam](https://github.com/TrentSterling/threejs-volumetric-beam): MIT.
- [codrops/RainEffect](https://github.com/codrops/RainEffect): uso livre em projetos, sem redistribuir "como está".
- olivierprat e jeantimex: não vi licença declarada; só referência.

## 7. Resumo: recomendação, custo, fonte

| Recomendação (celular) | Custo estimado | Fonte |
|---|---|---|
| Para-brisa: gotas procedurais com "nasceu depois da palheta" | 1 chamada já existente; fragmento médio | [porte do Heartfelt](https://docs.rs/crate/par-term/0.32.2/source/shaders/rain.glsl), `desde()` em `parabrisa3d.ts` |
| Refração: cópia do quadro; fundo falso no `leve` | 1 cópia por quadro, ou zero | [raindrop](https://github.com/jeantimex/raindrop) (refração); o resto é proposta minha |
| Extra: gotas grandes em render target | +2 ou 3 chamadas em 256x128 | [rain-on-windshield](https://github.com/olivierprat/rain-on-windshield), [Codrops](https://tympanus.net/codrops/2015/11/04/rain-water-effect-experiments/) |
| Asfalto: escurecer, película, poça por ruído, cubemap | 0 chamada; +2 ou 3 amostras | [Lagarde 3b](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) |
| Reflexo das luzes: riscos esticados instanciados | 1 chamada | [Tatarchuk 2006, seção 3.5](https://advances.realtimerendering.com/s2006/Chapter3-Artist-Directable_Real-Time_Rain_Rendering_in_City_Environments.pdf) |
| Anéis: textura de fase | 2 amostras | [Lagarde 2b](https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/) (256x256, cerca de 0,15 ms em PS3/X360) |
| Spray: partículas no jogador, caudas em malha nos rivais | 2 chamadas; overdraw | [GPU Gems 3](https://developer.nvidia.com/gpugems/gpugems3/part-iv-image-effects/chapter-23-high-speed-screen-particles) (custo de preenchimento) |
| Gotas acesas no feixe | só vértice | proposta minha; [Tatarchuk, seção 3.6](https://advances.realtimerendering.com/s2006/Chapter3-Artist-Directable_Real-Time_Rain_Rendering_in_City_Environments.pdf) (chuva puxada para o branco) |
| Cone falso | 1 ou 2 chamadas | [volumetric-beam](https://github.com/TrentSterling/threejs-volumetric-beam), [guia](https://threejsresources.com/guides/god-rays-volumetric-light) |
| Halo em quad e decal no chão, sem bloom nem `SpotLight` | 1 chamada | [SpotLight.map](https://threejs.org/docs/pages/SpotLight.html) como alternativa |
| Chuva: quads instanciados com `mod` | 1 chamada; CPU zero | [weather-shaders](https://github.com/CK42BB/procedural-weather-threejs/blob/main/weather-shaders.md) |

**Limitações da pesquisa:** não achei palestra de GDC sobre o para-brisa do DriveClub, do Forza ou do Gran Turismo. O que há sobre eles vem de imprensa e engenharia reversa. Os trechos GLSL são esboços e não foram compilados.
