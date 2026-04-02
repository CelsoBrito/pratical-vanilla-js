# 💰 Fluxo de Caixa - Aplicativo Offline para Windows 11

Aplicativo de gestão financeira pessoal que funciona 100% offline no seu computador.

## 📋 Requisitos

- Windows 11 (ou Windows 10)
- Navegador moderno (Edge, Chrome, Firefox)
- **Não requer internet** após a instalação

## 🚀 Instalação

### Opção 1: Abrir diretamente (mais simples)
1. Descompacte o arquivo `fluxo-de-caixa.zip`
2. Duplo-clique em `index.html`
3. O aplicativo abrirá no navegador padrão

### Opção 2: Instalar como Aplicativo (PWA)
1. Abra `index.html` no **Microsoft Edge**
2. Clique nos **3 pontos** (⋯) no canto superior direito
3. Vá em **Aplicativos** → **Instalar este site como aplicativo**
4. Escolha um nome (ex: "Fluxo de Caixa")
5. Clique em **Instalar**

O aplicativo agora aparece no:
- Menu Iniciar
- Área de Trabalho
- Barra de tarefas (se fixado)

### Opção 3: Usar com Electron (Aplicativo .exe)
Se quiser um arquivo `.exe` executável:

1. Instale o [Node.js](https://nodejs.org)
2. Crie um arquivo `package.json` na pasta:

```json
{
  "name": "fluxo-de-caixa",
  "version": "1.0.0",
  "main": "main.js",
  "scripts": {
    "start": "electron .",
    "build": "electron-builder"
  },
  "devDependencies": {
    "electron": "^28.0.0",
    "electron-builder": "^24.0.0"
  }
}
```

3. Crie `main.js`:

```javascript
const { app, BrowserWindow } = require('electron');
const path = require('path');

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    },
    icon: path.join(__dirname, 'icon.png')
  });

  win.loadFile('index.html');
}

app.whenReady().then(createWindow);
```

4. Execute no terminal:
```bash
npm install
npm run build
```

## 💾 Funcionalidades

### Dashboard
- Saldo atual em tempo real
- Entradas e saídas do mês
- Gráfico de fluxo de caixa (últimos 6 meses)
- Últimos lançamentos

### Lançamentos
- Adicionar entradas e saídas
- Categorização completa
- Filtros por período, tipo e categoria
- Busca por descrição
- Edição e exclusão

### Relatórios
- Gráfico de despesas por categoria (doughnut)
- Evolução mensal (linha)
- Resumo anual detalhado

### Categorias
- Categorias personalizadas para entradas
- Categorias personalizadas para saídas
- Preserva categorias padrão

### Backup & Exportação
- **Exportar dados**: Gera arquivo JSON com todos os dados
- **Importar dados**: Restaura de arquivo JSON
- Dados salvos localmente no navegador (IndexedDB)

## 🔒 Segurança e Privacidade

- ✅ **100% Offline**: Nenhum dado enviado para internet
- ✅ **Armazenamento Local**: IndexedDB do navegador
- ✅ **Privado**: Seus dados financeiros ficam apenas no seu computador
- ✅ **Backup**: Exporte seus dados a qualquer momento

## 📱 Atalhos de Teclado

- `Ctrl + N`: Novo lançamento
- `Esc`: Fechar modal
- `F5`: Atualizar dados

## 🐛 Solução de Problemas

### Dados não aparecem?
- Verifique se o navegador suporta IndexedDB (Chrome, Edge, Firefox modernos)
- Limpe o cache e recarregue (Ctrl+F5)

### Gráficos não carregam?
- Verifique se o arquivo `chart.umd.min.js` está na pasta
- Ou conecte à internet uma vez para baixar do CDN

### Quero mover para outro computador?
1. Exporte os dados (botão "Exportar Dados")
2. Copie o arquivo JSON
3. No novo computador, use "Importar Dados"

## 📝 Notas

- Os dados são armazenados no perfil do navegador
- Se limpar os dados de navegação, **os dados do app serão apagados**
- Faça backups regulares usando a função Exportar

## 🎨 Personalização

Edite `styles.css` para alterar cores:
```css
:root {
  --primary: #6366f1;    /* Cor principal */
  --success: #10b981;    /* Entradas */
  --danger: #ef4444;     /* Saídas */
}
```

---
**Versão**: 1.0.0  
**Desenvolvido para**: Windows 11 / Navegadores modernos  
**Licença**: MIT (uso livre)
