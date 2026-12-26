# Configuração Independente do Supabase Realtime — RZERO ARCADE

O **RZERO ARCADE** inclui suporte nativo a salas privadas por convite (sem login, sem cadastro e sem gravação em banco de dados) para **Jogo da Velha Online** e **Pong Online**, utilizando exclusivamente **Supabase Realtime (Broadcast + Presence)**.

> **Importante:** Crie um projeto Supabase dedicado ao **RZERO ARCADE** (gratuito no plano Free). Não reutilize chaves de outra aplicação. Nunca utilize a chave `service_role` ou chaves secretas no frontend.

---

## 1. Criar o Projeto no Supabase

1. Acesse [https://supabase.com/dashboard](https://supabase.com/dashboard) e clique em **New Project**.
2. Nome sugerido: `rzero-arcade`.
3. Escolha a região mais próxima (ex.: **South America (São Paulo) — `sa-east-1`**) para menor latência no Pong Online.
4. Aguarde a criação finalizar (~1 minuto). **Nenhuma tabela SQL precisa ser criada**, pois a sincronização usa canais efêmeros de Realtime Broadcast e Presence.

---

## 2. Verificar o Realtime e Copiar as Chaves Públicas

1. No painel do projeto Supabase, acesse **Project Settings → API** (ou **Connect → App Frameworks → Vite**).
2. Copie os dois valores públicos:
   - **Project URL** → `VITE_SUPABASE_URL` (ex.: `https://xxxxxxxxxxxx.supabase.co`)
   - **Publishable Key** (ou `anon` public key) → `VITE_SUPABASE_PUBLISHABLE_KEY` (ex.: `sb_publishable_...` ou `eyJ...`)
3. Em **Project Settings → Realtime**, mantenha a opção padrão de canais públicos habilitada (no plano padrão do Supabase ela já vem ativa para Broadcast/Presence; os códigos de sala gerados pelo RZERO possuem 8 caracteres aleatórios de alta entropia, sem listagem pública e com trava estrita de 2 participantes).

---

## 3. Testar Localmente

Crie um arquivo `.env.local` na raiz de `rzero-arcade/` (baseado no `.env.example`):

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=SUA_PUBLISHABLE_KEY_PUBLICA
```

Execute:

```bash
npm run dev
```

Abra duas janelas/navegadores diferentes, entre em **Jogo da Velha** ou **Pong**, clique em **CRIAR SALA ONLINE** em um navegador e use o código de 8 caracteres (ou o link de convite) no outro.

---

## 4. Publicar na Vercel

1. Abra o projeto **`rzero-arcade`** no painel da Vercel (`Settings → Environment Variables`).
2. Adicione as duas variáveis para os ambientes **Production**, **Preview** e **Development**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Faça um novo deploy (`Deployments → Redeploy` ou `vercel --prod`).
4. Pronto! As salas online passarão a funcionar imediatamente no domínio `https://rzero-arcade.vercel.app`.
