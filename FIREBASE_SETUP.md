# Guia de Configuração — Multiplayer Online com Firebase (Plano Spark Gratuito)

O multiplayer online do **RZERO ARCADE** (**Jogo da Velha Online** e **Pong Online**) utiliza exclusivamente o **Firebase Realtime Database** e o **Firebase Authentication (Anônimo)** no **plano Spark 100% gratuito**, sem necessidade de cartão de crédito, Cloud Functions, Firestore ou plano Blaze, e **sem pausar após períodos de inatividade**.

A autenticação anônima ocorre silenciosamente em segundo plano (`signInAnonymously`), sem tela de login, cadastro ou senha, apenas para garantir que o servidor valide a identidade de cada participante (`p1` e `p2`), o limite estrito de 2 jogadores por sala e os turnos das partidas.

---

## 1. Como criar o projeto Firebase

1. Acesse o [Console do Firebase](https://console.firebase.google.com/).
2. Clique em **Criar um projeto** (ou **Adicionar projeto**).
3. Escolha um nome dedicado exclusivamente ao presente, por exemplo: `RZERO Arcade` (ID sugerido: `rzero-arcade-ninho`).
4. O Google Analytics é opcional (pode deixar desativado para manter o projeto enxuto).
5. Confirme que o projeto permanece no plano **Spark (Gratuito — US$ 0/mês)**.

---

## 2. Como cadastrar a aplicação Web

1. Na visão geral do projeto no Console do Firebase, clique no ícone **Web (`</>`)** para registrar um novo app.
2. Dê um apelido, como `rzero-arcade-web` (não é necessário marcar Firebase Hosting se o deploy for feito na Vercel).
3. Clique em **Registrar app** e copie o objeto `firebaseConfig` exibido (`apiKey`, `authDomain`, `projectId`, `appId`, `messagingSenderId`).

---

## 3. Como criar o Firebase Realtime Database

1. No menu lateral do Console Firebase, abra **Criação (Build) → Realtime Database**.
2. Clique em **Criar banco de dados**.
3. Escolha a localização (ex.: `United States (us-central1)`).
4. Selecione iniciar em **Modo bloqueado** (aplicaremos as regras específicas logo abaixo).
5. Copie a URL do banco gerada no topo do painel (formato `https://<PROJECT_ID>-default-rtdb.firebaseio.com`). Essa será a variável `VITE_FIREBASE_DATABASE_URL`.

---

## 4. Como habilitar a Autenticação Anônima e Domínios Autorizados

1. No menu lateral, abra **Criação (Build) → Authentication** e clique em **Vamos começar**.
2. Na aba **Método de login (Sign-in method)**, selecione **Anônimo (Anonymous)**, ative a chave **Ativar** e clique em **Salvar**.
3. Na aba **Configurações (Settings) → Domínios autorizados (Authorized domains)**, verifique se estão incluídos:
   - `localhost` (para testes locais)
   - Seu domínio de produção na Vercel (ex.: `rzero-arcade.vercel.app`)

Via Firebase CLI, o arquivo [`firebase.json`](./firebase.json) já declara `"anonymous": true` e pode ser publicado com:

```bash
npx -y firebase-tools@latest deploy --only auth --project <SEU_PROJECT_ID>
```

---

## 5. Regras completas de segurança do Realtime Database

As regras estão versionadas em [`database.rules.json`](./database.rules.json). Elas garantem que:
- **Não existe leitura ou escrita irrestrita** (`.read: false` e `.write: false` na raiz — é impossível listar salas públicas).
- Apenas códigos válidos de 8 caracteres (`^[A-Z0-9]{8}$`) nos jogos `tictactoe` e `pong` podem ser acessados.
- Apenas **2 jogadores (`p1` e `p2`)** podem entrar na sala, com `uid === auth.uid` validado no servidor; um terceiro jogador é recusado pela regra de escrita de `players/p2` e `$other: { ".validate": false }`.
- No **Jogo da Velha (`ttt`)**, o servidor valida que somente `p1` joga no turno de `X` (passando a vez para `O`) e somente `p2` joga no turno de `O` (passando a vez para `X`), impedindo jogadas fora de turno ou simultâneas.
- No **Pong (`pong`)**, somente o anfitrião (`p1`) pode publicar a física autoritativa da bola (`hostState`) e o encerramento (`matchEnd`), enquanto `p2` escreve apenas a posição da própria raquete (`guestState`).
- Salas expiradas (`expiresAt < now`) ou abandonadas por ambos os jogadores (`connected === false`) podem ser removidas automaticamente.

Conteúdo integral de `database.rules.json`:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "rooms": {
      "$game": {
        "$roomCode": {
          ".read": "auth != null && ($game === 'tictactoe' || $game === 'pong') && $roomCode.matches(/^[A-Z0-9]{8}$/)",
          ".write": "auth != null && !newData.exists() && (data.child('meta/hostUid').val() === auth.uid || data.child('meta/expiresAt').val() < now || (data.child('players/p1/connected').val() === false && (!data.child('players/p2').exists() || data.child('players/p2/connected').val() === false)))",
          "meta": {
            ".write": "auth != null && ($game === 'tictactoe' || $game === 'pong') && $roomCode.matches(/^[A-Z0-9]{8}$/) && ((!data.exists() && newData.child('hostUid').val() === auth.uid) || data.child('hostUid').val() === auth.uid || data.child('expiresAt').val() < now)",
            ".validate": "newData.hasChildren(['hostUid', 'createdAt', 'expiresAt']) && newData.child('hostUid').isString() && newData.child('createdAt').isNumber() && newData.child('expiresAt').isNumber() && newData.child('expiresAt').val() > now && newData.child('expiresAt').val() <= now + 14400000"
          },
          "players": {
            "p1": {
              ".write": "auth != null && (root.child('rooms/' + $game + '/' + $roomCode + '/meta/hostUid').val() === auth.uid || newData.parent().parent().child('meta/hostUid').val() === auth.uid)",
              ".validate": "newData.hasChildren(['uid', 'nickname', 'connected', 'joinedAt']) && newData.child('uid').val() === auth.uid && newData.child('nickname').isString() && newData.child('nickname').val().length >= 1 && newData.child('nickname').val().length <= 20 && newData.child('connected').isBoolean() && newData.child('joinedAt').isNumber()"
            },
            "p2": {
              ".write": "auth != null && root.child('rooms/' + $game + '/' + $roomCode + '/meta/hostUid').exists() && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() !== auth.uid && (!data.exists() || data.child('uid').val() === auth.uid || data.child('connected').val() === false)",
              ".validate": "newData.hasChildren(['uid', 'nickname', 'connected', 'joinedAt']) && newData.child('uid').val() === auth.uid && newData.child('nickname').isString() && newData.child('nickname').val().length >= 1 && newData.child('nickname').val().length <= 20 && newData.child('connected').isBoolean() && newData.child('joinedAt').isNumber()"
            },
            "$other": {
              ".validate": false
            }
          },
          "ttt": {
            ".write": "auth != null && $game === 'tictactoe' && ((!data.exists() && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid) || (data.exists() && newData.child('round').val() === data.child('round').val() && ((data.child('turn').val() === 'X' && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid && newData.child('turn').val() === 'O') || (data.child('turn').val() === 'O' && root.child('rooms/' + $game + '/' + $roomCode + '/players/p2/uid').val() === auth.uid && newData.child('turn').val() === 'X'))) || (data.exists() && newData.child('round').val() === data.child('round').val() + 1 && newData.child('board').val() === '.........' && (root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid || root.child('rooms/' + $game + '/' + $roomCode + '/players/p2/uid').val() === auth.uid)))",
            ".validate": "newData.hasChildren(['board', 'turn', 'round', 'starter', 'lastIndex', 'lastMark', 'updatedBy']) && newData.child('board').isString() && newData.child('board').val().matches(/^[.XO]{9}$/) && (newData.child('turn').val() === 'X' || newData.child('turn').val() === 'O') && newData.child('round').isNumber() && (newData.child('starter').val() === 'X' || newData.child('starter').val() === 'O') && newData.child('lastIndex').isNumber() && newData.child('lastIndex').val() >= -1 && newData.child('lastIndex').val() <= 8 && (newData.child('lastMark').val() === 'X' || newData.child('lastMark').val() === 'O' || newData.child('lastMark').val() === '-') && newData.child('updatedBy').val() === auth.uid"
          },
          "pong": {
            "hostState": {
              ".write": "auth != null && $game === 'pong' && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid",
              ".validate": "newData.hasChildren(['p1Y', 'bx', 'by', 'vx', 'vy', 'p1Score', 'p2Score', 'seq']) && newData.child('p1Y').isNumber() && newData.child('bx').isNumber() && newData.child('by').isNumber() && newData.child('vx').isNumber() && newData.child('vy').isNumber() && newData.child('p1Score').isNumber() && newData.child('p2Score').isNumber() && newData.child('seq').isNumber()"
            },
            "guestState": {
              ".write": "auth != null && $game === 'pong' && root.child('rooms/' + $game + '/' + $roomCode + '/players/p2/uid').val() === auth.uid",
              ".validate": "newData.hasChildren(['p2Y', 'seq']) && newData.child('p2Y').isNumber() && newData.child('seq').isNumber()"
            },
            "matchEnd": {
              ".write": "auth != null && $game === 'pong' && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid",
              ".validate": "newData.hasChildren(['round', 'p1Score', 'p2Score', 'p1Won']) && newData.child('round').isNumber() && newData.child('p1Score').isNumber() && newData.child('p2Score').isNumber() && newData.child('p1Won').isBoolean()"
            },
            "round": {
              ".write": "auth != null && $game === 'pong' && (root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid || root.child('rooms/' + $game + '/' + $roomCode + '/players/p2/uid').val() === auth.uid) && (!data.exists() || newData.val() === data.val() + 1)",
              ".validate": "newData.isNumber() && newData.val() >= 1"
            },
            "$other": {
              ".validate": false
            }
          },
          "rematch": {
            "p1": {
              ".write": "auth != null && root.child('rooms/' + $game + '/' + $roomCode + '/players/p1/uid').val() === auth.uid",
              ".validate": "newData.isNumber() && newData.val() >= 1"
            },
            "p2": {
              ".write": "auth != null && root.child('rooms/' + $game + '/' + $roomCode + '/players/p2/uid').val() === auth.uid",
              ".validate": "newData.isNumber() && newData.val() >= 1"
            },
            "$other": {
              ".validate": false
            }
          },
          "$other": {
            ".validate": false
          }
        }
      }
    }
  }
}
```

Para publicar as regras pela CLI:

```bash
npx -y firebase-tools@latest deploy --only database --project <SEU_PROJECT_ID>
```

---

## 6. Configuração das variáveis locais

Copie `.env.example` para `.env.local` (ignorado pelo Git) e preencha apenas as configurações públicas do app Web:

```dotenv
VITE_FIREBASE_API_KEY=sua_api_key_publica
VITE_FIREBASE_AUTH_DOMAIN=seu-projeto.firebaseapp.com
VITE_FIREBASE_DATABASE_URL=https://seu-projeto-default-rtdb.firebaseio.com
VITE_FIREBASE_PROJECT_ID=seu-projeto
VITE_FIREBASE_APP_ID=1:000000000000:web:xxxxxxxxxxxxxxxx
VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000
```

> **Segurança:** Jamais inclua arquivos JSON de *Service Account*, chaves privadas ou credenciais administrativas em variáveis `VITE_*` ou no repositório frontend.

---

## 7. Configuração das variáveis na Vercel

1. No painel da Vercel, abra o projeto **rzero-arcade → Settings → Environment Variables**.
2. Adicione as 6 variáveis (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`) marcando os ambientes **Production**, **Preview** e **Development**.
3. Realize um novo deploy (`vercel deploy --prod`) para que o Vite injete as variáveis públicas no bundle de produção.

---

## 8. Como verificar se o multiplayer está funcionando

1. Abra o site em **duas abas independentes** (ou dois dispositivos/navegadores diferentes).
2. No **Jogo da Velha** ou no **Pong**, selecione **🌐 CRIAR SALA ONLINE** na primeira sessão e clique em **▶ GERAR SALA DE 8 CARACTERES**.
3. Copie o código de 8 caracteres (ou o **Link de Convite**) e abra/cole na segunda sessão em **🔑 ENTRAR EM UMA SALA**.
4. Verifique que o status muda para **● SALA CONECTADA (2/2 PARTICIPANTES)** e a partida inicia automaticamente.
5. Abra uma **terceira aba** tentando entrar com o mesmo código e confirme que ela recebe a recusa: `Esta sala já está cheia (2/2 jogadores).`
6. Jogue até o fim, teste o botão **↻ PEDIR REVANCHE / ▶ ACEITAR REVANCHE**, e por fim feche uma das abas para confirmar que a outra detecta imediatamente a desconexão via `onDisconnect`.
