/**
 * Fluxo de Caixa - Aplicativo Offline
 * Usa IndexedDB para armazenamento local robusto
 */

class FluxoDeCaixaApp {
    constructor() {
        this.db = null;
        this.dbName = 'FluxoDeCaixaDB';
        this.dbVersion = 1;
        this.currentView = 'dashboard';
        this.charts = {};
        this.categories = { income: [], expense: [] };

        // Categorias padrão
        this.defaultCategories = {
            income: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
            expense: ['Alimentação', 'Transporte', 'Moradia', 'Saúde', 'Educação', 'Lazer', 'Outros']
        };

        this.init();
    }

    async init() {
        try {
            await this.initDB();
            await this.initializeCategoriesIfEmpty();
            this.setupEventListeners();
            this.updateDateDisplay();
            await this.loadCategories();
            this.switchView('dashboard');
            this.showToast('Aplicativo carregado com sucesso!', 'success');
        } catch (error) {
            console.error('Erro ao inicializar:', error);
            this.showToast('Erro ao inicializar aplicativo', 'error');
        }
    }

    // Inicializar IndexedDB
    initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.dbVersion);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Store de transações
                if (!db.objectStoreNames.contains('transactions')) {
                    const transactionStore = db.createObjectStore('transactions', { keyPath: 'id', autoIncrement: true });
                    transactionStore.createIndex('date', 'date', { unique: false });
                    transactionStore.createIndex('type', 'type', { unique: false });
                    transactionStore.createIndex('category', 'category', { unique: false });
                }

                // Store de categorias
                if (!db.objectStoreNames.contains('categories')) {
                    db.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
                }

                // Store de configurações
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }
            };
        });
    }

    // Inicializar categorias padrão se estiver vazio
    async initializeCategoriesIfEmpty() {
        const categories = await this.getAllCategoriesFromDB();
        if (categories.length === 0) {
            console.log('Inicializando categorias padrão...');
            const tx = this.db.transaction(['categories'], 'readwrite');
            const store = tx.objectStore('categories');

            // Adicionar todas as categorias padrão
            for (const [type, names] of Object.entries(this.defaultCategories)) {
                for (const name of names) {
                    await new Promise((resolve, reject) => {
                        const request = store.add({ type, name, isDefault: true });
                        request.onsuccess = () => resolve();
                        request.onerror = () => reject(request.error);
                    });
                }
            }
        }
    }

    // Buscar todas as categorias do DB
    getAllCategoriesFromDB() {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['categories'], 'readonly');
            const store = tx.objectStore('categories');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // Operações CRUD
    async addTransaction(transaction) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['transactions'], 'readwrite');
            const store = tx.objectStore('transactions');
            const request = store.add(transaction);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllTransactions() {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['transactions'], 'readonly');
            const store = tx.objectStore('transactions');
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteTransaction(id) {
        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['transactions'], 'readwrite');
            const store = tx.objectStore('transactions');
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async loadCategories() {
        const categories = await this.getAllCategoriesFromDB();
        this.categories = { income: [], expense: [] };

        categories.forEach(cat => {
            if (this.categories[cat.type]) {
                this.categories[cat.type].push({
                    name: cat.name,
                    id: cat.id,
                    isDefault: cat.isDefault || false
                });
            }
        });

        // Ordenar alfabeticamente
        this.categories.income.sort((a, b) => a.name.localeCompare(b.name));
        this.categories.expense.sort((a, b) => a.name.localeCompare(b.name));

        console.log('Categorias carregadas:', this.categories);
    }

    async addNewCategory(type, name) {
        if (!name || name.trim() === '') {
            throw new Error('Nome da categoria não pode estar vazio');
        }

        const trimmedName = name.trim();

        // Verificar se já existe
        const exists = this.categories[type].some(c => c.name.toLowerCase() === trimmedName.toLowerCase());
        if (exists) {
            throw new Error('Esta categoria já existe');
        }

        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['categories'], 'readwrite');
            const store = tx.objectStore('categories');
            const request = store.add({ 
                type, 
                name: trimmedName, 
                isDefault: false,
                createdAt: new Date().toISOString()
            });

            request.onsuccess = () => {
                // Adicionar à lista em memória
                this.categories[type].push({
                    name: trimmedName,
                    id: request.result,
                    isDefault: false
                });
                // Reordenar
                this.categories[type].sort((a, b) => a.name.localeCompare(b.name));
                resolve(request.result);
            };
            request.onerror = () => reject(request.error);
        });
    }

    async deleteCategory(type, name) {
        const category = this.categories[type].find(c => c.name === name);
        if (!category) return;

        if (category.isDefault) {
            throw new Error('Não é possível excluir categorias padrão');
        }

        return new Promise((resolve, reject) => {
            const tx = this.db.transaction(['categories'], 'readwrite');
            const store = tx.objectStore('categories');
            const request = store.delete(category.id);

            request.onsuccess = () => {
                // Remover da lista em memória
                this.categories[type] = this.categories[type].filter(c => c.name !== name);
                resolve();
            };
            request.onerror = () => reject(request.error);
        });
    }

    // UI Event Listeners
    setupEventListeners() {
        // Navegação
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                this.switchView(view);
            });
        });

        // Formulário - atualizar categorias quando tipo muda
        document.querySelectorAll('input[name="type"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.updateCategoryOptions(e.target.value);
            });
        });

        // Fechar modal ao clicar fora
        document.getElementById('transactionModal').addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.closeModal();
            }
        });
    }

    updateDateDisplay() {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        document.getElementById('currentDate').textContent = new Date().toLocaleDateString('pt-BR', options);
    }

    updateCategoryOptions(type) {
        const select = document.querySelector('select[name="category"]');
        select.innerHTML = '<option value="">Selecione...</option>';

        if (this.categories && this.categories[type]) {
            this.categories[type].forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.name;
                option.textContent = cat.name;
                select.appendChild(option);
            });
        }
    }

    switchView(viewName) {
        // Atualizar navegação
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.view === viewName);
        });

        // Atualizar views
        document.querySelectorAll('.view').forEach(view => {
            view.classList.remove('active');
        });
        document.getElementById(`${viewName}-view`).classList.add('active');

        // Atualizar título
        const titles = {
            dashboard: 'Dashboard',
            transactions: 'Lançamentos',
            reports: 'Relatórios',
            categories: 'Categorias'
        };
        document.getElementById('pageTitle').textContent = titles[viewName];

        this.currentView = viewName;

        // Carregar dados específicos da view
        if (viewName === 'dashboard') this.loadDashboard();
        if (viewName === 'transactions') this.loadTransactions();
        if (viewName === 'reports') this.loadReports();
        if (viewName === 'categories') this.renderCategoriesView();
    }

    // Dashboard
    async loadDashboard() {
        const transactions = await this.getAllTransactions();
        const currentMonth = new Date().toISOString().slice(0, 7);

        // Calcular totais
        let balance = 0;
        let monthIncome = 0;
        let monthExpense = 0;

        transactions.forEach(t => {
            const amount = parseFloat(t.amount);
            if (t.type === 'income') {
                balance += amount;
                if (t.date.startsWith(currentMonth)) monthIncome += amount;
            } else {
                balance -= amount;
                if (t.date.startsWith(currentMonth)) monthExpense += amount;
            }
        });

        // Atualizar cards
        document.getElementById('balanceValue').textContent = this.formatCurrency(balance);
        document.getElementById('incomeValue').textContent = this.formatCurrency(monthIncome);
        document.getElementById('expenseValue').textContent = this.formatCurrency(monthExpense);

        // Calcular tendência
        const lastMonth = this.getLastMonth(currentMonth);
        let lastMonthIncome = 0, lastMonthExpense = 0;

        transactions.forEach(t => {
            const amount = parseFloat(t.amount);
            if (t.date.startsWith(lastMonth)) {
                if (t.type === 'income') lastMonthIncome += amount;
                else lastMonthExpense += amount;
            }
        });

        const incomeTrend = lastMonthIncome > 0 ? ((monthIncome - lastMonthIncome) / lastMonthIncome * 100).toFixed(1) : 0;
        const expenseTrend = lastMonthExpense > 0 ? ((monthExpense - lastMonthExpense) / lastMonthExpense * 100).toFixed(1) : 0;

        document.getElementById('balanceTrend').textContent = balance >= 0 ? 'Saldo positivo' : 'Saldo negativo';

        // Gráfico de fluxo de caixa
        this.renderCashFlowChart(transactions);

        // Últimas transações
        this.renderRecentTransactions(transactions.slice(-5).reverse());
    }

    getLastMonth(currentMonth) {
        const [year, month] = currentMonth.split('-').map(Number);
        if (month === 1) return `${year - 1}-12`;
        return `${year}-${String(month - 1).padStart(2, '0')}`;
    }

    renderCashFlowChart(transactions) {
        const ctx = document.getElementById('cashFlowChart').getContext('2d');

        // Agrupar por mês (últimos 6 meses)
        const months = {};
        for (let i = 5; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            const key = d.toISOString().slice(0, 7);
            months[key] = { income: 0, expense: 0, label: d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }) };
        }

        transactions.forEach(t => {
            const monthKey = t.date.slice(0, 7);
            if (months[monthKey]) {
                const amount = parseFloat(t.amount);
                if (t.type === 'income') months[monthKey].income += amount;
                else months[monthKey].expense += amount;
            }
        });

        const labels = Object.values(months).map(m => m.label);
        const incomeData = Object.values(months).map(m => m.income);
        const expenseData = Object.values(months).map(m => m.expense);

        if (this.charts.cashFlow) this.charts.cashFlow.destroy();

        this.charts.cashFlow = new Chart(ctx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Entradas',
                        data: incomeData,
                        backgroundColor: '#10b981',
                        borderRadius: 4
                    },
                    {
                        label: 'Saídas',
                        data: expenseData,
                        backgroundColor: '#ef4444',
                        borderRadius: 4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom' }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => this.formatCurrency(value, false)
                        }
                    }
                }
            }
        });
    }

    renderRecentTransactions(transactions) {
        const container = document.getElementById('recentTransactionsList');

        if (transactions.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📝</div>
                    <h4>Nenhum lançamento</h4>
                    <p>Adicione sua primeira transação</p>
                </div>
            `;
            return;
        }

        container.innerHTML = transactions.map(t => `
            <div class="transaction-item">
                <div class="transaction-info">
                    <span class="transaction-title">${t.description}</span>
                    <span class="transaction-meta">${this.formatDate(t.date)} • ${t.category}</span>
                </div>
                <span class="transaction-amount ${t.type}">
                    ${t.type === 'income' ? '+' : '-'} ${this.formatCurrency(t.amount)}
                </span>
            </div>
        `).join('');
    }

    // Transações
    async loadTransactions() {
        const transactions = await this.getAllTransactions();
        this.allTransactions = transactions.sort((a, b) => new Date(b.date) - new Date(a.date));

        // Preencher filtro de mês
        const months = [...new Set(transactions.map(t => t.date.slice(0, 7)))].sort().reverse();
        const monthSelect = document.getElementById('filterMonth');
        monthSelect.innerHTML = '<option value="">Todos os meses</option>' + 
            months.map(m => `<option value="${m}">${this.formatMonth(m)}</option>`).join('');

        // Preencher filtro de categorias (de ambos os tipos)
        const allCategoryNames = [
            ...this.categories.income.map(c => c.name),
            ...this.categories.expense.map(c => c.name)
        ].sort();

        const categorySelect = document.getElementById('filterCategory');
        categorySelect.innerHTML = '<option value="">Todas</option>' + 
            [...new Set(allCategoryNames)].map(c => `<option value="${c}">${c}</option>`).join('');

        this.filterTransactions();
    }

    filterTransactions() {
        const month = document.getElementById('filterMonth').value;
        const type = document.getElementById('filterType').value;
        const category = document.getElementById('filterCategory').value;
        const search = document.getElementById('searchText').value.toLowerCase();

        let filtered = this.allTransactions;

        if (month) filtered = filtered.filter(t => t.date.startsWith(month));
        if (type) filtered = filtered.filter(t => t.type === type);
        if (category) filtered = filtered.filter(t => t.category === category);
        if (search) filtered = filtered.filter(t => 
            t.description.toLowerCase().includes(search) || 
            t.notes?.toLowerCase().includes(search)
        );

        this.renderTransactionsTable(filtered);
    }

    renderTransactionsTable(transactions) {
        const tbody = document.getElementById('transactionsTableBody');

        if (transactions.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="empty-state">
                        <div class="empty-state-icon">🔍</div>
                        <h4>Nenhuma transação encontrada</h4>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = transactions.map(t => `
            <tr>
                <td>${this.formatDate(t.date)}</td>
                <td>
                    <strong>${t.description}</strong>
                    ${t.notes ? `<br><small style="color: #94a3b8;">${t.notes}</small>` : ''}
                </td>
                <td>${t.category}</td>
                <td><span class="type-badge ${t.type}">${t.type === 'income' ? 'Entrada' : 'Saída'}</span></td>
                <td class="amount-cell ${t.type}">${t.type === 'income' ? '+' : '-'} ${this.formatCurrency(t.amount)}</td>
                <td class="actions-cell">
                    <button class="btn-icon delete" onclick="app.deleteTransactionItem(${t.id})" title="Excluir">🗑️</button>
                </td>
            </tr>
        `).join('');
    }

    async deleteTransactionItem(id) {
        if (!confirm('Tem certeza que deseja excluir esta transação?')) return;

        try {
            await this.deleteTransaction(id);
            this.showToast('Transação excluída com sucesso!', 'success');
            this.loadTransactions();

            if (this.currentView === 'dashboard') this.loadDashboard();
            if (this.currentView === 'reports') this.loadReports();
        } catch (error) {
            this.showToast('Erro ao excluir transação', 'error');
        }
    }

    // Relatórios
    async loadReports() {
        const transactions = await this.getAllTransactions();

        // Gráfico por categoria
        const expensesByCategory = {};
        transactions.filter(t => t.type === 'expense').forEach(t => {
            expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + parseFloat(t.amount);
        });

        const ctxCategory = document.getElementById('categoryChart').getContext('2d');
        if (this.charts.category) this.charts.category.destroy();

        this.charts.category = new Chart(ctxCategory, {
            type: 'doughnut',
            data: {
                labels: Object.keys(expensesByCategory),
                datasets: [{
                    data: Object.values(expensesByCategory),
                    backgroundColor: ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#84cc16', '#f97316']
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right' }
                }
            }
        });

        // Gráfico mensal
        const monthlyData = {};
        transactions.forEach(t => {
            const month = t.date.slice(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { income: 0, expense: 0 };
            const amount = parseFloat(t.amount);
            if (t.type === 'income') monthlyData[month].income += amount;
            else monthlyData[month].expense += amount;
        });

        const sortedMonths = Object.keys(monthlyData).sort();
        const ctxMonthly = document.getElementById('monthlyChart').getContext('2d');
        if (this.charts.monthly) this.charts.monthly.destroy();

        this.charts.monthly = new Chart(ctxMonthly, {
            type: 'line',
            data: {
                labels: sortedMonths.map(m => this.formatMonth(m)),
                datasets: [
                    {
                        label: 'Entradas',
                        data: sortedMonths.map(m => monthlyData[m].income),
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        fill: true,
                        tension: 0.4
                    },
                    {
                        label: 'Saídas',
                        data: sortedMonths.map(m => monthlyData[m].expense),
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        fill: true,
                        tension: 0.4
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } }
            }
        });

        // Resumo anual
        const yearSummary = document.getElementById('yearSummary');
        const currentYear = new Date().getFullYear();
        const yearMonths = sortedMonths.filter(m => m.startsWith(String(currentYear)));

        if (yearMonths.length === 0) {
            yearSummary.innerHTML = '<p style="text-align: center; color: #94a3b8;">Nenhum dado para o ano atual</p>';
            return;
        }

        yearSummary.innerHTML = yearMonths.map(m => {
            const data = monthlyData[m];
            const balance = data.income - data.expense;
            return `
                <div class="summary-item">
                    <span class="summary-month">${this.formatMonth(m)}</span>
                    <div class="summary-values">
                        <span class="summary-income">+${this.formatCurrency(data.income, false)}</span>
                        <span class="summary-expense">-${this.formatCurrency(data.expense, false)}</span>
                        <span style="color: ${balance >= 0 ? '#10b981' : '#ef4444'}; font-weight: 600;">
                            ${balance >= 0 ? '+' : ''}${this.formatCurrency(balance, false)}
                        </span>
                    </div>
                </div>
            `;
        }).join('');
    }

    // Categorias - View
    renderCategoriesView() {
        const renderList = (containerId, items, type) => {
            const container = document.getElementById(containerId);
            if (items.length === 0) {
                container.innerHTML = '<p style="color: #94a3b8; text-align: center; padding: 20px;">Nenhuma categoria</p>';
                return;
            }

            container.innerHTML = items.map(item => `
                <div class="category-tag">
                    <span>${item.name}</span>
                    ${!item.isDefault ? 
                        `<button onclick="app.handleDeleteCategory('${type}', '${item.name}')" title="Excluir categoria">&times;</button>` : 
                        '<span style="color: #94a3b8; font-size: 11px;">(padrão)</span>'}
                </div>
            `).join('');
        };

        renderList('incomeCategories', this.categories.income, 'income');
        renderList('expenseCategories', this.categories.expense, 'expense');
    }

    async handleAddCategory(type) {
        const name = prompt(`Nome da nova categoria de ${type === 'income' ? 'entrada' : 'saída'}:`);
        if (!name || name.trim() === '') return;

        try {
            await this.addNewCategory(type, name.trim());
            this.renderCategoriesView();
            this.showToast('Categoria adicionada com sucesso!', 'success');
            console.log('Categorias atualizadas:', this.categories);
        } catch (error) {
            this.showToast(error.message || 'Erro ao adicionar categoria', 'error');
        }
    }

    async handleDeleteCategory(type, name) {
        if (!confirm(`Tem certeza que deseja excluir a categoria "${name}"?`)) return;

        try {
            await this.deleteCategory(type, name);
            this.renderCategoriesView();
            this.showToast('Categoria excluída!', 'success');
        } catch (error) {
            this.showToast(error.message || 'Erro ao excluir categoria', 'error');
        }
    }

    // Modal e Formulário
    openModal() {
        const modal = document.getElementById('transactionModal');
        modal.classList.add('active');

        // Definir data atual
        document.querySelector('input[name="date"]').valueAsDate = new Date();

        // Selecionar primeiro tipo e atualizar categorias
        const firstType = document.querySelector('input[name="type"][value="expense"]');
        if (firstType) {
            firstType.checked = true;
            this.updateCategoryOptions('expense');
        }
    }

    closeModal() {
        document.getElementById('transactionModal').classList.remove('active');
        document.getElementById('transactionForm').reset();
    }

    async saveTransaction(event) {
        event.preventDefault();

        const formData = new FormData(event.target);
        const transaction = {
            type: formData.get('type'),
            date: formData.get('date'),
            amount: parseFloat(formData.get('amount')),
            description: formData.get('description'),
            category: formData.get('category'),
            notes: formData.get('notes'),
            createdAt: new Date().toISOString()
        };

        try {
            await this.addTransaction(transaction);
            this.showToast('Lançamento salvo com sucesso!', 'success');
            this.closeModal();

            // Recarregar view atual
            if (this.currentView === 'dashboard') this.loadDashboard();
            if (this.currentView === 'transactions') this.loadTransactions();
            if (this.currentView === 'reports') this.loadReports();
        } catch (error) {
            console.error(error);
            this.showToast('Erro ao salvar lançamento', 'error');
        }
    }

    // Exportar/Importar
    async exportData() {
        const transactions = await this.getAllTransactions();
        const categories = await this.getAllCategoriesFromDB();

        const data = {
            version: 1,
            exportDate: new Date().toISOString(),
            transactions,
            categories
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fluxo-de-caixa-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('Dados exportados com sucesso!', 'success');
    }

    async importData(input) {
        const file = input.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!data.transactions || !Array.isArray(data.transactions)) {
                throw new Error('Formato de arquivo inválido');
            }

            if (!confirm(`Importar ${data.transactions.length} transações? Isso adicionará aos dados existentes.`)) {
                return;
            }

            // Adicionar transações
            for (const t of data.transactions) {
                const { id, ...transaction } = t;
                await this.addTransaction(transaction);
            }

            // Se tiver categorias no backup, mesclar
            if (data.categories && Array.isArray(data.categories)) {
                for (const cat of data.categories) {
                    const { id, ...category } = cat;
                    // Verificar se já existe
                    const exists = await this.categoryExists(category.type, category.name);
                    if (!exists) {
                        await this.addNewCategory(category.type, category.name);
                    }
                }
            }

            this.showToast('Dados importados com sucesso!', 'success');
            await this.loadCategories();
            this.switchView('dashboard');
        } catch (error) {
            console.error(error);
            this.showToast('Erro ao importar dados: ' + error.message, 'error');
        }

        input.value = '';
    }

    async categoryExists(type, name) {
        return this.categories[type].some(c => c.name.toLowerCase() === name.toLowerCase());
    }

    // Utilitários
    formatCurrency(value, symbol = true) {
        const num = parseFloat(value);
        const formatted = num.toLocaleString('pt-BR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
        return symbol ? `R$ ${formatted}` : formatted;
    }

    formatDate(dateString) {
        const [year, month, day] = dateString.split('-');
        return `${day}/${month}/${year}`;
    }

    formatMonth(monthString) {
        const [year, month] = monthString.split('-');
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    }

    showToast(message, type = 'success') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span>${type === 'success' ? '✓' : type === 'error' ? '✕' : '⚠'}</span>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// Inicializar aplicativo
const app = new FluxoDeCaixaApp();
