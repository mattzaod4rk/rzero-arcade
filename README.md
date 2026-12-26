# RZERO ARCADE & RZERO RADIO (`@reronozero`)

Presente digital interativo, acessível e neuroinclusivo criado por **Matheus** para **Rzero (`@reronozero`)** no **Amigo Secreto Criativo do Ninho**.

> *“Pô aí cê lançou o pensamento otimizado viu?”*

## Destaques do Projeto

- **Identidade Autoral (`Preto • Vermelho • Amarelo`)**: Estética de fliperama retrô combinada com design editorial brutalista contemporâneo, tipografia fluida com `clamp()`, zero rolagem horizontal e modo global **Reduzir Animações** (com suporte automático a `prefers-reduced-motion`).
- **RZERO ARCADE (10 Jogos Completos no Navegador)**:
  1. **Snake // Cobra** — Grade clássica com cápsulas carmesins, orbes dourados bônus, swipe e D-Pad.
  2. **Tetris // Blocos** — 7 tetraminós, rotação com *wall-kick*, sombra-guia, queda rápida e níveis.
  3. **Pong // Rebate** — CPU justa e calibrada (padrão *Relaxada*), modo **2P Local** e **Salas Online por Convite** (sincronização 20Hz com interpolação).
  4. **Space Shooter** — Foco de teclado isolado (as setas controlam apenas a nave sem rolar a página), escudo estável sem flashes bruscos e tiro contínuo opcional.
  5. **Campo Minado** — Dificuldades Fácil (`9×9`), Médio (`14×14`) e Difícil (`16×20`), primeiro clique sempre seguro, pausa e modo bandeira para toque.
  6. **Flappy // Deserto** — 3 níveis de velocidade (*Relaxado* por padrão, *Normal* e *Desafiador*) com física confortável.
  7. **2048 // Manual** — Controle 100% manual (1 comando = 1 movimento, sem repetição involuntária e sem relógio), botão **Desfazer** e confirmação ao reiniciar.
  8. **Jogo da Memória** — 10 fotografias reais armazenadas localmente com licenças livres verificadas (`CC0`, Domínio Público e `CC BY` via Openverse/Wikimedia) e seção discreta de créditos.
  9. **Jogo da Velha** — CPU em 3 níveis (*Relaxado* por padrão, *Normal* e *Desafiador*), **2P Local** e **Salas Online por Convite**.
  10. **Simon Says** — Sequências progressivas de cores, símbolos geométricos (jogável também sem som) e notas musicais sintetizadas.
- **RZERO RADIO (Webrádios Brasileiras & Synth Local)**:
  - Identificadores honestos (`CH-01 / WEB STREAM` a `CH-08 / WEB STREAM` e `SYNTH / LOCAL`), sem frequências FM inventadas e sem *autoplay*.
  - Emissoras brasileiras integradas: **Rádio Mirai** (Brasília/DF), **Elektra Rádio** (Rio de Janeiro/RJ), **Rádio Máquina Instrumental** (Curitiba/PR), **Rádio Retroativa** (Rio de Janeiro/RJ), **Maracutaia.FM** (Rio de Janeiro/RJ), **Rádio Games BR** (São Carlos/SP), **Rádio Rayleigh** (Lago Norte/DF), **Rádio Animu** (opção secundária — Santa Cruz do Capibaribe/PE) + **RZERO 8-BIT TAPE** (sintetizador chiptune local via Web Audio API).
  - Mini-player flutuante persistente que mantém o áudio ativo durante toda a navegação.
- **GALERIA, WALLPAPERS RZERO & CADERNO DE RASCUNHO**:
  - Tríptico original de *Parque*, *Praia* e *Deserto Ficcional*.
  - Subdivisão **WALLPAPERS RZERO**: 7 composições originais organizadas por tema, com visualização ampliada e download sob demanda em `1920 × 1080` (Desktop 16:9) e `1080 × 1920` (Celular vertical 9:16) sem distorção.
  - **Caderno de Rascunho** interativo com modo simetria, salvamento local e exportação PNG.
- **MULTIPLAYER ONLINE POR CONVITE (Firebase Realtime Database — Plano Spark Gratuito)**:
  - Salas privadas de 8 caracteres com link de convite, autenticação anônima invisível em segundo plano, apelido opcional, limite estrito de 2 participantes validado por regras de segurança no servidor, presença automática com `onDisconnect`, expiração/limpeza de salas abandonadas e revanche sincronizada (sem pausar por inatividade). Consulte [`FIREBASE_SETUP.md`](./FIREBASE_SETUP.md) para detalhes da arquitetura e das variáveis `VITE_FIREBASE_*`.

## Desenvolvimento Local

```bash
npm install
npm run dev
npm run build
```
