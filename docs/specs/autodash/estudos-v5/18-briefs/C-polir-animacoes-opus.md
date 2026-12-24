# Frente 3: polir todas as animações (Opus 5.6) — depois das frentes 1 e 2

Dono, 24/12: "podemos polir todas as animações novamente".

Passe cena por cena da vitrine do F8 (vitrine-animacoes.ts, CENAS_ANIMACAO) e as que só acontecem no jogo: equipe do box (macaco, rodas, asa), asa do DRS, chama no escape (render3d.ts ~907), fumaça do burnout (particulas3d.ts), capotagem (capotar.ts só o desenho), pódio, braços do piloto, bandeiras, safety car, guincho novo, abastecimento.

Critério: sem pulo nem tremida (interpolação entre quadros, nada de mudar de pose num quadro só), nada atravessa nada, tempo natural (acelera e freia, não começa e para seco), câmera que nunca entra em objeto.

Seus arquivos: os *3d.ts das cenas acima e vitrine-animacoes.ts. Não mude física nem regras.
Para cada animação: o que estava errado, o que mudou e o número (s, m, rad) antes e depois. Testes onde der (sem pulo: a pose contínua no tempo; nada atravessa: distâncias mínimas).
