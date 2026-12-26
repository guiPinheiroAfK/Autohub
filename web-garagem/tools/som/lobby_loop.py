# A música do lobby (estudo 22; dono, 26/12: "o lobby tem que ficar mais a cara da abertura"): o
# pedaço calmo da trilha da abertura ("Metal - Metal Music", JonasBlakewood, Pixabay), em laço.
#
# A fonte é o próprio abertura-metal.mp3 (a remontagem de trilha_abertura.py), onde o primeiro
# pedaço é a original desde o 0 com O = 6,043 s de silêncio na frente: o segundo t da original cai
# em t + O do arquivo. Da original (Z = 1,783; compasso = 4/3 s a 180 BPM):
#   a subida (0 a Z), a quebra picotada (o compasso k0) e a intro (k1 a k7, seis compassos de
#   arpejo limpo, todos a ~-23 dB de média, contra -16,8 da banda em k8)
# O arquivo do lobby é: a subida e a quebra uma vez (a entrada), e a intro k1..k7 em laço. O laço
# fica em LACO = (k1, k7) do arquivo novo (musica-lobby.ts os usa como loopStart/loopEnd), e a
# emenda é preparada aqui: os últimos XF s antes de k7 já descem cruzando com o fim da quebra (o
# que vem antes de k1), e depois de k7 vem uma cópia do começo de k1. Assim o pulo k7 -> k1 do
# AudioBufferSourceNode cai em material igual dos dois lados, mesmo se o decodificador deslocar o
# arquivo uns milissegundos (o atraso do MP3 desloca as duas pontas juntas).
#
#   ffmpeg -i ../../public/autodash/musica/abertura-metal.mp3 -ac 2 -ar 44100 trilha.wav
#   python -P lobby_loop.py trilha.wav lobby.wav
#   ffmpeg -i lobby.wav -af volume=<ganho>dB -c:a libmp3lame -b:a 128k ../../public/autodash/musica/lobby-loop.mp3
# (o ganho leva o laço a ~-20 LUFS: `ffmpeg -i lobby.wav -af ebur128 -f null -`)
import sys
import numpy as np
import scipy.io.wavfile as w

Z, B, O = 1.783, 4 / 3, 6.043
XF, DEPOIS = 0.25, 0.6


def no_arquivo(k):
    """s do abertura-metal.mp3 do compasso k da original."""
    return O + Z + k * B


INICIO = O  # a subida
A, F = no_arquivo(1), no_arquivo(7)  # o laço: k1 .. k7


def montar(x, sr):
    i0, ia, if_ = (int(round(t * sr)) for t in (INICIO, A, F))
    nx = int(XF * sr)
    y = x[i0:if_].copy()
    # a emenda: o fim de k6 desce enquanto o fim da quebra (o que antecede k1) sobe, terminando em k7
    sai = np.cos(np.linspace(0, np.pi / 2, nx))[:, None] ** 2
    entra = np.sin(np.linspace(0, np.pi / 2, nx))[:, None] ** 2
    y[-nx:] = y[-nx:] * sai + x[ia - nx:ia] * entra
    # depois de k7, o começo de k1 de novo (o que o laço toca depois do pulo)
    y = np.concatenate([y, x[ia:ia + int(DEPOIS * sr)]])
    # sem estalo no começo do arquivo
    n3 = int(0.01 * sr)
    y[:n3] *= np.linspace(0, 1, n3)[:, None]
    laco = (A - INICIO, F - INICIO)
    return y, laco


if __name__ == "__main__":
    sr, x = w.read(sys.argv[1])
    x = x.astype(np.float64) / 32768
    if x.ndim == 1:
        x = x[:, None]
    y, laco = montar(x, sr)
    print(f"laço (s do arquivo novo): {laco[0]:.4f} a {laco[1]:.4f} ({laco[1] - laco[0]:.4f} s), total {len(y) / sr:.3f} s")
    w.write(sys.argv[2], sr, (np.clip(y, -1, 1) * 32767).astype(np.int16))
