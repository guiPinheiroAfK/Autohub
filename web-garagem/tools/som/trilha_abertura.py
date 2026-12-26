# A trilha da abertura (dono, 26/12: "talvez compensa usar só a Metal intro e estender ela"):
# "Metal - Metal Music" (JonasBlakewood, Pixabay) remontada a partir dos compassos dela mesma, no
# tamanho do filme. A faixa anda a 180 BPM (compasso = 4/3 s); o primeiro tempo do compasso cai em
# Z + k·4/3 s do arquivo (Z = 1,783, medido no ataque do bumbo: 12,45, 17,78 e 23,12 s). Forma da
# original: a subida (0–1,8 s), a "quebra" picotada (o compasso 0, 1,78–3,12 s), a intro (3,12–11,12),
# o riser (11,12–12,45), a banda inteira (12,45: frases de 4 compassos em 12,45, 17,78 e 23,12), o
# último compasso (28,45) e o acorde final (29,78 s).
#
# Os compassos da banda se repetem num ciclo de 4 (medido, mus/sim: o espectro e o croma de cada
# compasso, de 8 em 8 colcheias): k9 ≈ k13 ≈ k17, k10 ≈ k14 ≈ k18, k11 ≈ k15 ≈ k19 e k12 ≈ k20 (as
# viradas de frase); o k16 é um compasso diferente (a virada do meio) e o k20 é o último antes do
# acorde. Então a volta boa é a do fim de k19 para k12 (o que vem depois de k19 na original, o k20,
# é quase igual ao k12): o ouvido não percebe a emenda. A de antes (26/12, k16 → k20) emendava dois
# compassos diferentes e com 12 ms de crossfade: "tá cortando no meio" (dono).
#
# O arranjo (em compassos da original, k = 8 é a entrada da banda), com O s de silêncio na frente
# para o arquivo andar no tempo do filme (musica-abertura.ts, mapa-da-trilha.ts): a banda entra no
# começo do trem do Cruzamento (dono: "quando ela entra com tudo [...] na hora que eles estão
# começando o drift na primeira curva").
#   intro com a quebra (0 → k8) · banda k8–k20 · volta para k12–k16 (16 compassos de banda) · a
#   parada: a pancada de k16 (a continuação natural de k15) e o silêncio até o fim do compasso ·
#   a banda de novo em k12 · k12–k20 · volta para k12–k20 · o fim de verdade (k20, o acorde final)
# Cada volta (k20 → k12) é um crossfade de potência igual de XF s que acaba no tempo forte: a pancada
# do compasso novo é inteira do pedaço novo, e a cauda do pedaço velho morre em 10 ms depois dela.
#
#   python trilha_abertura.py original.wav saida.wav
#   ffmpeg -i saida.wav -af volume=-8.5dB -c:a libmp3lame -b:a 160k abertura-metal.mp3   (-15,9 LUFS)
import sys
import numpy as np
import scipy.io.wavfile as w

Z, B, O = 1.783, 4 / 3, 6.043
XF, CAUDA = 0.25, 0.01


def compasso(k):
    return Z + k * B


# (início, fim) na original, em s; "parada": só a pancada; "volta": entra com crossfade; "seco": entra do silêncio
ARRANJO = [
    (0, compasso(20), ""),
    (compasso(12), compasso(16), "volta"),
    (compasso(16), compasso(17), "parada"),
    (compasso(12), compasso(20), "seco"),
    (compasso(12), compasso(20), "volta"),
    (compasso(20), None, "volta"),
]


def montar(x, sr):
    fim = len(x) / sr
    seg = [(a, fim if b is None else b, tipo) for a, b, tipo in ARRANJO]
    total = O + sum(b - a for a, b, _ in seg)
    out = np.zeros((int((total + 1) * sr), x.shape[1]))
    pos, emendas = O, []
    nx, nc = int(XF * sr), int(CAUDA * sr)
    for i, (a, b, tipo) in enumerate(seg):
        antes = XF if tipo == "volta" else 0.0
        depois = CAUDA if i + 1 < len(seg) and seg[i + 1][2] == "volta" else 0.0
        i0, i1 = int(round((a - antes) * sr)), min(len(x), int(round((b + depois) * sr)))
        s = x[i0:i1].copy()
        r = np.ones(len(s))
        if tipo == "volta":
            r[:nx] = np.sin(np.linspace(0, np.pi / 2, nx)) ** 2
        elif tipo == "seco":
            r[:int(0.003 * sr)] = np.linspace(0, 1, int(0.003 * sr))
        if tipo == "parada":  # a pancada soa 0,28 s e some em 70 ms; o resto do compasso fica mudo
            n, f = int(0.28 * sr), int(0.07 * sr)
            r[n:] = 0
            r[n - f:n] *= np.linspace(1, 0, f) ** 2
        elif depois:  # o fim deste pedaço: desce junto com a subida do próximo (o crossfade) e a cauda
            r[-(nx + nc):-nc] *= np.cos(np.linspace(0, np.pi / 2, nx)) ** 2
            r[-nc:] = 0
        o = int(round((pos - antes) * sr))
        out[o:o + len(s)] += s * r[:, None]
        if tipo:
            emendas.append(round(pos, 3))
        print(f"filme {pos:7.3f} s  <- original {a:6.3f}-{b:6.3f} {tipo}")
        pos += b - a
    return out[:int((pos + 0.1) * sr)], emendas


if __name__ == "__main__":
    sr, x = w.read(sys.argv[1])
    x = x.astype(np.float64) / 32768
    if x.ndim == 1:
        x = x[:, None]
    y, emendas = montar(x, sr)
    print("emendas (s do filme):", emendas)
    w.write(sys.argv[2], sr, (np.clip(y, -1, 1) * 32767).astype(np.int16))
