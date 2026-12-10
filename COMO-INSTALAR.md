# Como instalar o Orca modificado (fork "PC como mesa")

Versão do Orca com **fluxograma de chats**, projeto = pasta do PC, tela de chat própria do Claude
e hierarquia de agentes (PO > planejador > executor). Só Windows. Roda separado do Orca oficial:
os dois podem ficar instalados ao mesmo tempo.

## 1. O que precisa ter antes

1. **Git** e **Node 24** (`node -v` tem que mostrar `v24.x`).
2. **pnpm**: no terminal, `corepack enable` (ele baixa a versão certa sozinho).
3. **Claude Code** instalado e logado (`claude` funcionando no terminal).
4. Se o passo 3 de baixo der erro de compilação: instalar o **Visual Studio Build Tools** com
   "Desenvolvimento para desktop com C++".

## 2. Baixar e montar (uma vez, uns 10 min)

```bash
git clone https://github.com/while-kaique/orca.git
cd orca
git checkout feat/pc-como-mesa
pnpm install
```

Dica: clone num caminho curto (ex.: `C:\orca` ou `Desktop\Projetos\orca`); caminho longo quebra a compilação no Windows.

## 3. Abrir

- **Dois cliques em `abrir-orca-fork.vbs`** (sem janela preta). Na primeira vez ele monta o app (~1 min); depois abre em segundos.
- Se você já usa o Orca oficial, seus projetos são copiados para o perfil do fork na primeira abertura
  (`%APPDATA%\orca-fork`). O Orca oficial não é mexido.
- Deu ruim ao abrir: o motivo fica em `%APPDATA%\orca-fork\logs\main-console.log`.
- Para editar o código com recarga automática: `dev-orca.bat`.

## 4. Onde está o que é novo

- **Fluxograma de chats:** botão "Fluxograma de chats". Cada projeto vira um card, e os chats descem dele
  em lista, com ícone de estado (trabalhando, pronto, precisa de você). Clicar no chat abre ele.
  "Reorganizar" arruma o desenho.
- **Projeto = pasta do PC:** clicar no projeto abre os chats daquela pasta; worktree é opcional.
- **Hierarquia de agentes:** experimental. Regras em `skills/hierarquia` e specs em `docs/specs`.
- O que mudou e quando: `ONDE-PARAMOS.md`. A ideia geral: `PLANO-PC-COMO-MESA.md`.

## 5. Atualizar depois

```bash
git pull
pnpm install
```

Depois é só abrir de novo pelo `abrir-orca-fork.vbs`: ele percebe o código novo e remonta sozinho.
