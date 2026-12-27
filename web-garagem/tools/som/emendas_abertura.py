# As emendas da trilha da abertura (trilha_abertura.py) medidas contra os tempos fortes comuns da
# original (os compassos 9 a 19 da banda): uma emenda boa parece um tempo forte qualquer.
#   pico   o fluxo espectral no tempo forte (÷ a mediana): a pancada inteira (baixo = pancada cortada)
#   timbre a distância do espectro (log, 24 bandas) entre os 0,3 s antes e os 0,3 s depois da pancada
#   salto  o salto de nível (dB) nos últimos 60 ms antes do tempo (um corte seco aparece aqui)
#
#   python emendas_abertura.py original.wav arranjo.wav 34.493,51.826
import sys, numpy as np, scipy.io.wavfile as w, scipy.signal as ss
def carregar(p):
    sr,x=w.read(p); x=x.astype(float)/32768; return sr, x.mean(1) if x.ndim>1 else x
def medidas(sr,m):
    f,t,S=ss.stft(m,sr,nperseg=1024,noverlap=768); A=np.abs(S)
    edges=np.geomspace(60,16000,25); L=np.log(np.nan_to_num(np.array([A[(f>=a)&(f<b)].mean(0) for a,b in zip(edges[:-1],edges[1:])]))+1e-6)
    flux=np.maximum(0,np.diff(A,axis=1)).sum(0); flux=np.r_[0,flux]
    def em(b):
        j=(t>=b-0.04)&(t<b+0.04); pico=flux[j].max()/np.median(flux)
        a=(t>=b-0.3)&(t<b-0.02); d=(t>=b+0.1)&(t<b+0.38)  # o timbre antes e depois (sem a pancada)
        dist=np.linalg.norm(L[:,a].mean(1)-L[:,d].mean(1))/np.sqrt(L.shape[0])
        # o salto de nível no último instante antes do tempo (um corte seco aparece aqui)
        e1=(t>=b-0.12)&(t<b-0.06); e2=(t>=b-0.06)&(t<b-0.005)
        salto=abs(10*np.log10((A[:,e2]**2).sum()/(A[:,e1]**2).sum()+1e-12))
        return pico, dist, salto
    return em
Z,B=1.783,4/3
sr,o=carregar(sys.argv[1]); eo=medidas(sr,o)
ref=np.array([eo(Z+k*B) for k in range(9,20)])
print("original, compassos 9-19 (pico do fluxo / distância de timbre / salto dB antes do tempo):")
print("  média %.2f / %.2f / %.2f   máx %.2f / %.2f / %.2f" % (*ref.mean(0), *ref.max(0)))
sr,a=carregar(sys.argv[2]); ea=medidas(sr,a)
for b in map(float, sys.argv[3].split(",")):
    print("  emenda %7.3f: %.2f / %.2f / %.2f" % (b, *ea(b)))
