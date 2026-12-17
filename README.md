# CAPITOL RPG — Sistema de Mesa & Ficha Automatizada (Classe: Sobrevivente)

Aplicação web full-stack em tempo real para gerenciamento de mesa de RPG personalizada inspirada no modelo **Ficha de Agente — CAPITOL**, com cálculos automáticos da classe **Sobrevivente** (*Ordem Paranormal: Sobrevivendo ao Horror*), perfis separados para **Mestre (GM)** e **Jogadores (Players)**, **Mesa Geral** e **Rolador de Dados** via WebSockets.

## Como Executar

```bash
# Modo desenvolvimento (Frontend Vite + Servidor WebSocket Node.js)
npm run dev
```
Acesse no navegador: **`http://localhost:5173`**

Para rodar em modo produção em uma única porta (`http://localhost:3001` ou compartilhado na rede local `http://SEU_IP_LOCAL:3001`):
```bash
npm run build
npm start
```

## Credenciais Iniciais

- **Mestre (GM):** senha `capitol` *(pode ser alterada no Painel do Mestre → Campanha & Backup)*
- **Perfis de Jogadores de Exemplo:**
  - **Lucas** (Kaelen Vance — Distrito 12): PIN `1201`
  - **Marina** (Lyra Thorne — Distrito 7): PIN `0702`
  - **Rafael** (Cassian Vale — Distrito 3): PIN `0303`

## Regras Automatizadas (Classe: Sobrevivente)

- **PV Máximo:** `8 + Vigor + 2 × (Estágio - 1)` (+ bônus extra opcional)
- **PE Máximo:** `2 + Presença + 1 × (Estágio - 1)` (+ bônus extra opcional)
- **Sanidade Máxima:** `8 + 2 × (Estágio - 1)` (+ bônus extra opcional)
- **Defesa:** `10 + Agilidade + Equip + Outros`
- **Perícias (26 perícias da Ficha Capitol):** Rolagem `Atributo × d20` (escolhendo o maior dado; ou `2d20` menor se atributo `0`), somando automaticamente o grau de treino (`[T] +5`, `[V] +10`, `[E] +15`) + bônus adicionais.
