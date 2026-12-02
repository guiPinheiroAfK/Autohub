// AutoDash — input/keyboard.ts. Extraído de engine.ts (refactor sem mudança de comportamento).
import { biomeById, proximoBioma } from "../world/biomes"
import { proximaHora } from "../world/clock"
import { proximoClima } from "../world/weather"
import { infracao, definirEstrelas } from "../world/policia"
import { enterFromMenu } from "../flow"
import { confirmName } from "../flow"
import { toMenu } from "../flow"
import { alternarFarolAlto } from "../flow"
import { ensureAudio, trocarMotor, trocarMotorTeste, limparTestes } from "../flow"
import { startRace } from "../modes/race"
import { abrirRaceLobby, reconhecerPista, sairReconhecimento } from "../modes/race"
import { mudarPista } from "../render/menus/race"
import { abrirCodigoSala } from "../modes/race"
import { duelRematch } from "../modes/duel"
import { duelJoin } from "../modes/duel"
import { abrirFoto, fecharFoto, salvarFoto } from "../modes/role"
import { AutoDashEngine, H } from "../engine"
import { saveConfig, CARS, PAINTS, STRIPES, NEONS, WHEELS, WINGS } from "../data"
import { shiftUp, shiftDown } from "../physics/gearbox"
import { teclaDebugEvento, iniciarTesteFase5 } from "../world/debug-eventos"
import { alternarRoteiro, pularPasso } from "../world/roteiro-teste"
import { teclaEstetica } from "../render/menus/estetica"
import { apertouShift, comandoTouge } from "../world/touge"
import { marchaNaArrancada, ARRANCADA, NIVEIS } from "../modes/arrancada"
import { modoById, proximoModo } from "../modes/registro"
import { trocarAlvo, verResultado } from "../modes/espectador"
import { NIVEIS_CORRIDA } from "../race/niveis"

export function toggleMute(eng: AutoDashEngine) {
  eng.cfg.sound = !eng.cfg.sound
  saveConfig(eng.cfg)
  eng.audio.setMuted(!eng.cfg.sound)
  eng.floaters.push({
    text: eng.cfg.sound ? "🔊 som ligado" : "🔇 som desligado",
    color: "#94a3b8", y: H * 0.52, life: 1, big: false,
  })
}

export function tryShift(eng: AutoDashEngine, dir: 1 | -1) {
  // arrancada: [E] solta a embreagem no verde e sobe marcha; não há redução
  if (eng.arrancada && eng.mode === "race" && (eng.state === "racing" || eng.state === "countdown")) {
    if (dir === 1) marchaNaArrancada(eng)
    return
  }
  if (eng.cfg.transmission !== "manual" && eng.gear !== 0) return
  if (eng.state !== "racing" && eng.state !== "countdown") return
  if (dir === 1) shiftUp(eng); else shiftDown(eng)
}

export function toNeutral(eng: AutoDashEngine) {
  if (eng.state !== "racing") return
  eng.gear = 0
  eng.audio.shift()
}

export function onKeyDown(eng: AutoDashEngine, e: KeyboardEvent) {
  const k = e.key.toLowerCase()
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault()
  ensureAudio(eng)

  if (eng.state === "nameentry") {
    if (k === "enter") {
      confirmName(eng)
    } else if (k === "backspace") eng.nameBuf = eng.nameBuf.slice(0, -1)
    else if (/^[a-z0-9 _-]$/i.test(e.key) && eng.nameBuf.length < 12) eng.nameBuf += e.key.toUpperCase()
    return
  }
  if (eng.state === "duelcode") {
    if (k === "enter") duelJoin(eng)
    else if (k === "escape") eng.state = "duellobby"
    else if (k === "backspace") eng.codeBuf = eng.codeBuf.slice(0, -1)
    else if (/^[a-z0-9]$/i.test(e.key) && eng.codeBuf.length < 4) eng.codeBuf += e.key.toUpperCase()
    return
  }

  eng.keys.add(k)
  if (k === " ") eng.nitroOn = true
  // duelo de touge: S (freio), Shift (freio de mão) e Espaço (nitro) na hora certa
  if (!e.repeat && eng.touge) {
    if (k === "shift") apertouShift(eng)
    else if (k === "s" || k === "arrowdown") comandoTouge(eng, "freio")
    else if (k === " ") comandoTouge(eng, "nitro")
  }
  // [M] alterna o som (menos em pause/game over, onde M = menu)
  if (k === "m" && ["racing", "countdown", "menu", "garage", "duellobby", "racelobby"].includes(eng.state)) {
    toggleMute(eng)
    return
  }

  switch (eng.state) {
    case "menu":
      if (k === "enter") enterFromMenu(eng, "garage")
      if (k === "d") enterFromMenu(eng, "duellobby")
      if (k === "c") abrirRaceLobby(eng, "voltas")
      if (k === "a") abrirRaceLobby(eng, "arrancada")
      break
    case "racelobby":
      if (k === "enter") modoById(eng.modoCorrida).iniciar(eng)
      if (k === "t") { eng.modoCorrida = proximoModo(eng.modoCorrida); eng.audio.ui() }
      if (!modoById(eng.modoCorrida).online && ["h", "j"].includes(k)) break // tempo e arrancada são locais
      if (eng.modoCorrida === "arrancada") {
        // aqui ↑↓ trocam a distância e [N] o rival; sala online e pista não valem
        if (k === "arrowup" || k === "arrowdown") { eng.arrancadaMetros = ARRANCADA.distancias[eng.arrancadaMetros === ARRANCADA.distancias[0] ? 1 : 0]; eng.audio.ui() }
        if (k === "n") { eng.arrancadaNivel = (eng.arrancadaNivel + 1) % NIVEIS.length; eng.audio.ui() }
        if (["arrowup", "arrowdown", "p", "r"].includes(k)) break
      }
      if (k === "n" && modoById(eng.modoCorrida).bots) { eng.cfg.nivelCorrida = (eng.cfg.nivelCorrida + 1) % NIVEIS_CORRIDA.length; saveConfig(eng.cfg); eng.audio.ui() }
      if (k === "h") void eng.criarSalaOnline()
      if (k === "j") abrirCodigoSala(eng)
      if (k === "arrowleft") { eng.cfg.carIdx = (eng.cfg.carIdx + CARS.length - 1) % CARS.length; saveConfig(eng.cfg); eng.audio.ui() }
      if (k === "arrowright") { eng.cfg.carIdx = (eng.cfg.carIdx + 1) % CARS.length; saveConfig(eng.cfg); eng.audio.ui() }
      if (k === "arrowdown" && modoById(eng.modoCorrida).voltas) eng.raceVoltas = Math.max(1, eng.raceVoltas - 1)
      if (k === "arrowup" && modoById(eng.modoCorrida).voltas) eng.raceVoltas = Math.min(9, eng.raceVoltas + 1)
      if (k === "p") mudarPista(eng, 1)
      if (k === "o") { eng.cfg.horaCorrida = proximaHora(eng.cfg.horaCorrida); saveConfig(eng.cfg); eng.audio.ui() }
      if (k === "k") { eng.cfg.climaCorrida = proximoClima(eng.cfg.climaCorrida); saveConfig(eng.cfg); eng.audio.ui() }
      if (k === "r") reconhecerPista(eng)
      if (k === "escape") toMenu(eng)
      break
    case "racerecon":
      sairReconhecimento(eng) // qualquer tecla volta ao lobby
      break
    case "racecode":
      if (k === "enter") void eng.entrarSalaOnline()
      else if (k === "backspace") eng.codeBuf = eng.codeBuf.slice(0, -1)
      else if (k === "escape") { eng.state = "racelobby"; eng.raceErro = null }
      else if (/^[a-z0-9]$/i.test(e.key) && eng.codeBuf.length < 4) eng.codeBuf += e.key.toUpperCase()
      break
    case "racewait":
      if (k === "enter" && eng.race?.cfg.souDono) void eng.race.largar()
      if (k === "escape") { eng.race = null; eng.mode = "solo"; eng.state = "racelobby" }
      break
    case "raceresult":
      if (k === "enter") modoById(eng.modoCorrida).iniciar(eng)
      if (k === "m" || k === "escape") toMenu(eng)
      break
    case "duellobby":
      if (k === "escape") toMenu(eng)
      break
    case "duelwaiting":
      if (k === "escape") toMenu(eng)
      break
    case "duelresult":
      if (k === "enter") duelRematch(eng)
      if (k === "m" || k === "escape") toMenu(eng)
      break
    case "garage": {
      // Fase 7: aba estética, prévia na pista e as teclas novas (S W A F Q D H P)
      if (teclaEstetica(eng, k)) break
      const custom = eng.cfg.customs[eng.cfg.carIdx]
      if (k === "arrowleft") { eng.cfg.carIdx = (eng.cfg.carIdx + CARS.length - 1) % CARS.length; eng.audio.ui() }
      if (k === "arrowright") { eng.cfg.carIdx = (eng.cfg.carIdx + 1) % CARS.length; eng.audio.ui() }
      if (k === "c") { custom.paint = (custom.paint + 1) % PAINTS.length; eng.audio.ui() }
      if (k === "v") { custom.stripe = (custom.stripe + 1) % STRIPES.length; eng.audio.ui() }
      if (k === "b") { custom.neon = (custom.neon + 1) % NEONS.length; eng.audio.ui() }
      if (k === "r") { custom.wheel = (custom.wheel + 1) % WHEELS.length; eng.audio.ui() }
      if (k === "g") { custom.wing = (custom.wing + 1) % WINGS.length; eng.audio.ui() }
      if (k === "t") { eng.cfg.transmission = eng.cfg.transmission === "auto" ? "manual" : "auto"; eng.audio.ui() }
      if (k === "y") { eng.cfg.steering = eng.cfg.steering === "mouse" ? "keyboard" : "mouse"; eng.audio.ui() }
      if (k === "x") { eng.cfg.biome = proximoBioma(eng.cfg.biome); eng.bioma = biomeById(eng.cfg.biome); eng.audio.ui() }
      if (k === "o") { eng.cfg.hora = proximaHora(eng.cfg.hora); eng.audio.ui() }
      if (k === "e") trocarMotor(eng)
      if (k === "k") { eng.cfg.clima = proximoClima(eng.cfg.clima); eng.audio.ui() }
      if (k === "n") { eng.nameBuf = eng.cfg.pilotName; eng.afterName = "garage"; eng.state = "nameentry"; eng.audio.ui() }
      if (["c", "v", "b", "r", "g", "t", "y", "x"].includes(k) || k.startsWith("arrow")) saveConfig(eng.cfg)
      if (k === "enter") { limparTestes(eng); startAndSave(eng) }
      // teste de motor: pista vazia, sem trânsito; [ e ] (ou , e .) trocam o motor andando
      if (k === "z") { limparTestes(eng); eng.testeMotor = true; startAndSave(eng) }
      // teste da Fase 5: tanque baixo (posto à frente) e convite de racha em 4 s
      // ([H] e [P] são da aba estética e da prévia da Fase 7)
      if (k === "j") { limparTestes(eng); iniciarTesteFase5(eng) }
      // teste de polícia: larga já perseguido, sem eventos de mapa; 0–5 definem as estrelas
      if (k === "l") { limparTestes(eng); eng.testePolicia = true; startAndSave(eng) }
      if (k === "escape") eng.state = "menu"
      break
    }
    case "racing":
    case "countdown":
      // corrida terminada: ← → trocam quem você assiste, ENTER vai direto ao resultado
      if (eng.raceFinished && eng.mode === "race") {
        if (k === "arrowleft") { trocarAlvo(eng, -1); break }
        if (k === "arrowright") { trocarAlvo(eng, 1); break }
        if (k === "enter") { verResultado(eng); break }
      }
      if (eng.arrancada?.fim && eng.mode === "race") {
        if (k === "enter") { startRace(eng); break }
        if (k === "escape") { abrirRaceLobby(eng); break }
      }
      if (k === "v") { abrirFoto(eng); break }
      if (k === "escape" || k === "p") {
        if (eng.mode === "duel") {
          eng.floaters.push({ text: "sem pause no duelo! 😅", color: "#f472b6", y: H * 0.4, life: 1.2, big: false })
        } else {
          eng.state = "paused"
          eng.audio.uiLow()
        }
      }
      if (k === "q") tryShift(eng, -1)
      if (k === "e") tryShift(eng, 1)
      if (k === "n") toNeutral(eng)
      if (k === "f") alternarFarolAlto(eng)
      if (eng.testeMotor && (k === "]" || k === ".")) trocarMotorTeste(eng, 1)
      if (eng.testeMotor && (k === "[" || k === ",")) trocarMotorTeste(eng, -1)
      // 1–6: eventos da Fase 5 (world/debug-eventos.ts); no teste de polícia os
      // dígitos 0–5 são as estrelas, então os eventos ficam desligados ali
      if (eng.roteiro && k === "]") pularPasso(eng)
      else if (!eng.testePolicia) teclaDebugEvento(eng, k)
      // (as teclas de debug de playtest — L nível, B/V/J/K/I/U eventos — foram
      // removidas: tudo isso agora é sorteado pelo próprio jogo em
      // updateEventSpawner). O voltou na Fase 6: sobe uma estrela de procurado.
      if (k === "o" && eng.mode === "solo" && eng.state === "racing" && !eng.testeMotor) infracao(eng, "debug")
      if (eng.testePolicia && eng.state === "racing" && /^[0-5]$/.test(k)) definirEstrelas(eng, Number(k))
      break
    case "paused":
      if (eng.foto) {
        if (k === "enter" || k === "c") salvarFoto(eng)
        else if (k === "v" || k === "escape" || k === "p") fecharFoto(eng)
        break
      }
      if (k === "escape" || k === "p" || k === "enter") eng.state = "racing"
      // [P] e depois [3]: roteiro de playtest (eventos, regiões, serra, túnel, duelo)
      if (k === "3" && eng.mode === "solo") { alternarRoteiro(eng); eng.state = "racing" }
      // [R] numa corrida local recomeça o modo escolhido (antes largava numa pista qualquer, com a prova velha)
      if (k === "r") { if (eng.mode === "race" && (!eng.race || eng.race.offline)) modoById(eng.modoCorrida).iniciar(eng); else startRace(eng) }
      if (k === "m") eng.state = "menu"
      break
    case "gameover":
      if (k === "enter") startRace(eng)
      if (k === "g") { limparTestes(eng); eng.state = "garage" }
      if (k === "m") eng.state = "menu"
      break
  }

  function startAndSave(self: AutoDashEngine) {
    saveConfig(self.cfg)
    startRace(self)
  }
}

export function onKeyUp(eng: AutoDashEngine, e: KeyboardEvent) {
  const k = e.key.toLowerCase()
  eng.keys.delete(k)
  if (k === " ") eng.nitroOn = false
}
