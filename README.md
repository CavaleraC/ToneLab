<div align="center">

# 🎸 Tone Lab

**Monte a ligação da guitarra na tela e teste antes de soldar**

Captadores, chave, potenciômetros e jack, com a leitura em cada posição e as bobinas ativas em verde.

![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
![Sem login e sem servidor](https://img.shields.io/badge/login_e_servidor-nenhum-2ea44f)
![Interface em português](https://img.shields.io/badge/interface-portugu%C3%AAs-0b7285)

</div>

---

## 🚀 Começar

Você precisa de Windows e [Node.js](https://nodejs.org) 22.12 ou mais novo.

1. Baixe o projeto e abra o `Abrir Tone Lab.bat`. Na primeira vez, ele instala as dependências e precisa de internet. Depois funciona offline.
2. O programa abre no navegador, em `http://localhost:5317`. Deixe a janela preta aberta enquanto usa.
3. Vá em **Arquivo > Novo a partir de um modelo**, escolha um e arraste a alavanca da chave para ver as bobinas acenderem.

## ✨ O que faz

| | |
|---|---|
| 🔌 **Bancada** | Peças desenhadas com os pinos e os valores à vista, e fios que desviam das peças |
| 🧰 **Peças por desenho** | Humbucker, single, P90, potenciômetro, chave, capacitor cerâmico ou de papel em óleo, ponte das cordas e outras. Clique no desenho para escolher o modelo |
| 🎚️ **Chave interativa** | Lâmina, Super Switch de 24 terminais, toggle, mini toggle e potenciômetro push-pull, movidos com o mouse ou pelo teclado |
| 🟢 **Bobinas ativas** | Só fica verde a bobina cujo sinal chega ao jack |
| 📟 **Leitura no jack** | A resistência que o multímetro mostraria em cada posição |
| 🔎 **Ohmímetro** | Mede entre dois pinos quaisquer. Você escolhe a ponta, vermelha ou preta, e move só ela |
| 🩺 **Diagnóstico** | Avisa sobre circuito aberto, curto, terminal solto, terra solto, jack invertido e captador fora de fase |
| 🎯 **Objetivo** | Você diz o que quer em cada posição e o programa marca o que já bate e avisa o que falta |
| 🔄 **Ver por trás** | Espelha as peças como quem solda as vê, sem mudar a ligação |
| 🧲 **Meus captadores** | Cadastro próprio, com importação e exportação em arquivo |
| 💾 **Projetos** | Salvamento automático no navegador e arquivos `.tonelab` para guardar ou enviar |

## ⌨️ Atalhos

| Tecla | Ação |
|---|---|
| `1` a `5` | Mudar a posição da chave (1 = ponte) |
| `O` | Ligar ou desligar o ohmímetro |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer / refazer |
| `Ctrl+S` / `Ctrl+O` | Salvar / abrir projeto |
| `Ctrl+A` | Selecionar todas as peças |
| `Delete` | Apagar a peça ou o fio selecionado |
| Setas | Mover a peça selecionada, ou a alavanca e o botão em foco |

## 📚 Modelos

- **Ibanez HSH:** chave de 5, com uma bobina (split) nas posições 2 e 4.
- **HSH com dois push-pulls:** split ao puxar e treble bleed.
- **Strat:** 3 singles, chave de 5 e 2 tones.
- **Tele:** 2 singles e chave de 3.
- **Les Paul:** 2 humbuckers, toggle, 2 volumes e 2 tones.
- **HH com toggle:** 2 humbuckers, 1 volume e 1 tone.
- **HSS:** chave de 5, com split na posição 2.

Cada modelo é testado em todas as posições da chave.

## 🏷️ De onde vêm os valores

Todo valor elétrico do catálogo mostra a fonte e um selo.

| Selo | Significado |
|---|---|
| **Fabricante** | Datasheet ou diagrama oficial |
| **Medido** | Estudo publicado com medição |
| **Seu** | Digitado por você, do multímetro, da embalagem ou do site do fabricante |
| **Aproximado** | Sem fonte direta |

As fontes e o que ainda falta confirmar estão em [docs/fontes.md](docs/fontes.md).

## 🗺️ Próximas etapas

- [x] Teste da ligação, bancada, modelos e cadastro de captador
- [ ] Impressão em folha A4, com a ligação e a lista de peças
- [ ] Curva de timbre, para comparar potenciômetros, capacitores e cabos
- [ ] Som, para ouvir a diferença
- [ ] Instalador para Windows

<details>
<summary><b>📁 Estrutura do código</b></summary>

| Pasta | Conteúdo |
|---|---|
| `src/motor` | Cálculo da ligação: leitura, bobinas ativas, fase e diagnóstico. Não depende da interface |
| `src/projeto` | Arquivo, edição, desfazer, objetivo e cadastro de captador |
| `src/interface` | Bancada, desenho das peças, caminho dos fios e painéis |
| `src/catalogo` | Peças, captadores e cores dos fios por marca |
| `src/modelos` | Ligações prontas |
| `docs` | Fontes dos dados, esboço das peças e protótipos de cálculo |

| Comando | Ação |
|---|---|
| `npm run dev` | Abre o programa em modo de desenvolvimento |
| `npm test` | Roda os testes |
| `npm run build` | Confere os tipos e gera a versão final |

</details>

> [!NOTE]
> O Tone Lab simula só guitarra passiva. A leitura é a resistência em corrente contínua, e o multímetro não mostra problemas de fase. Confira a pinagem da sua chave e as cores dos fios do seu captador antes de soldar.
