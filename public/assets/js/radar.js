document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api';
    const state = {
        keywords: [],
        products: [],
        page: 1,
        hasMore: true,
        isFetching: false,
        selectedKeyword: null,
        searchTerm: '',
        filters: {
            minCommission: '',
            minRating: '',
            sort: 'relevance',
            pageSize: 36,
        },
    };

    const ui = {
        loader: document.getElementById('loader'),
        errorState: document.getElementById('error-state'),
        errorTitle: document.getElementById('error-title'),
        errorDesc: document.getElementById('error-desc'),
        emptyState: document.getElementById('empty-results'),
        toast: document.getElementById('toast-message'),
        searchInput: document.getElementById('search-input'),
        btnToggleMetrics: document.getElementById('btn-toggle-metrics'),
        advancedMetrics: document.getElementById('advanced-metrics'),
        btnApplyFilters: document.getElementById('btn-apply-filters'),
        btnResetFilters: document.getElementById('btn-reset-filters'),
        filterMinCommission: document.getElementById('filter-min-commission'),
        filterMinRating: document.getElementById('filter-min-rating'),
        filterSort: document.getElementById('filter-sort'),
        statTrends: document.getElementById('stat-trends'),
        statProducts: document.getElementById('stat-products'),
        keywordList: document.getElementById('keyword-list'),
        focusHeader: document.getElementById('focus-header'),
        focusProducts: document.getElementById('focus-products'),
        loadMoreWrapper: document.getElementById('load-more-wrapper'),
        btnLoadMore: document.getElementById('btn-load-more'),
    };

    const formatMoney = (value) => {
        if (typeof value !== 'number') return 'R$ 0,00';
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
    };

    const showToast = (message) => {
        ui.toast.textContent = message;
        ui.toast.classList.add('show');
        setTimeout(() => ui.toast.classList.remove('show'), 2600);
    };

    const openPendingWindow = () => {
        const nextWindow = window.open('about:blank', '_blank');

        if (nextWindow && nextWindow.document) {
            nextWindow.document.write(`
                <!DOCTYPE html>
                <html lang="pt-BR">
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Abrindo Shopee...</title>
                    <style>
                        body {
                            margin: 0;
                            min-height: 100vh;
                            display: grid;
                            place-items: center;
                            background: #0f172a;
                            color: #cbd5e1;
                            font: 600 16px Inter, sans-serif;
                        }
                    </style>
                </head>
                <body>Abrindo Shopee...</body>
                </html>
            `);
            nextWindow.document.close();
        }

        return nextWindow;
    };

    const setButtonLoading = (button, loading, label = 'Preparando link...') => {
        if (!button) return;
        button.disabled = loading;
        button.dataset.originalLabel = button.dataset.originalLabel || button.innerHTML;
        button.innerHTML = loading ? label : button.dataset.originalLabel;
    };

    const buildParams = () => {
        const params = new URLSearchParams();
        params.append('page', String(state.page));
        params.append('pageSize', String(state.filters.pageSize));

        if (state.selectedKeyword) params.append('keyword', state.selectedKeyword);
        if (state.filters.minCommission) params.append('minCommission', state.filters.minCommission);
        if (state.filters.minRating) params.append('minRating', state.filters.minRating);
        if (state.filters.sort) params.append('sort', state.filters.sort);

        return params;
    };

    const groupedProducts = () => {
        const groups = {};

        state.products.forEach((product) => {
            const keyword = product.keyword || 'Sem keyword';

            if (state.searchTerm && !keyword.toLowerCase().includes(state.searchTerm)) {
                return;
            }

            if (!groups[keyword]) groups[keyword] = [];
            groups[keyword].push(product);
        });

        return groups;
    };

    const filteredKeywords = () =>
        state.keywords.filter((item) => {
            const keyword = (typeof item === 'string' ? item : item.keyword || '').trim();
            if (!keyword) return false;
            if (!state.searchTerm) return true;
            return keyword.toLowerCase().includes(state.searchTerm);
        });

    const updateLoadMoreVisibility = () => {
        const shouldShow = state.products.length > 0;
        ui.loadMoreWrapper.classList.toggle('hidden', !shouldShow);
        ui.btnLoadMore.disabled = state.isFetching || !state.hasMore;
        ui.btnLoadMore.textContent = state.isFetching
            ? 'Buscando...'
            : state.hasMore
                ? 'Buscar mais'
                : 'Sem mais resultados';
    };

    const renderKeywordList = () => {
        const groups = groupedProducts();
        const keywords = filteredKeywords();

        if (!keywords.length) {
            ui.keywordList.innerHTML = '<div class="keyword-placeholder">Nenhuma palavra encontrada.</div>';
            return;
        }

        const rows = [];
        rows.push(`
            <button type="button" class="keyword-row ${state.selectedKeyword ? '' : 'active'}" data-keyword="">
                <span class="keyword-rank">00</span>
                <span class="keyword-word">Visão geral</span>
                <span class="keyword-count">${Object.keys(groups).length}</span>
            </button>
        `);

        keywords.forEach((item, index) => {
            const keyword = typeof item === 'string' ? item : item.keyword;
            const count = groups[keyword]?.length || 0;
            rows.push(`
                <button type="button" class="keyword-row ${state.selectedKeyword === keyword ? 'active' : ''}" data-keyword="${keyword}">
                    <span class="keyword-rank">${String(index + 1).padStart(2, '0')}</span>
                    <span class="keyword-word">${keyword}</span>
                    <span class="keyword-count">${count}</span>
                </button>
            `);
        });

        ui.keywordList.innerHTML = rows.join('');
    };

    const createOverviewItem = (keyword, rank, products) => {
        const previews = products.slice(0, 2).map((product) => `
            <div class="preview-line">
                <img src="${product.imageUrl || 'https://via.placeholder.com/120x120?text=SV'}" alt="${product.title || 'Produto'}" loading="lazy">
                <span>${product.title || 'Produto sem título'}</span>
            </div>
        `).join('');

        return `
            <article class="overview-item">
                <div class="overview-top">
                    <div class="overview-keyword">
                        <span>#${rank}</span>
                        <strong>${keyword}</strong>
                    </div>
                    <button type="button" class="btn btn-secondary action-open-trend" data-keyword="${keyword}">Abrir</button>
                </div>
                <div class="overview-hint">${products.length} produtos puxados por esta busca em alta.</div>
                <div class="overview-preview">${previews}</div>
            </article>
        `;
    };

    const createProductSpot = (product) => `
        <article class="product-spot">
            <img src="${product.imageUrl || 'https://via.placeholder.com/240x240?text=SV'}" alt="${product.title || 'Produto'}" loading="lazy">
            <div class="product-copy">
                <h3>${product.title || 'Produto sem título'}</h3>
                <div class="product-metrics">
                    <span>${product.sales || 0} vendas</span>
                    <span>${(product.ratingStar || 0).toFixed(1)} ⭐</span>
                </div>
                <div class="product-price-row">
                    <span>Preço <strong>${formatMoney(product.price)}</strong></span>
                    <span>Comissão <strong>${formatMoney(product.commissionValue || 0)}</strong></span>
                </div>
                <button class="btn btn-primary action-post" data-id="${product.id}" data-kw="${product.keyword}">
                    Ver na Shopee
                </button>
            </div>
        </article>
    `;

    const renderFocus = () => {
        const groups = groupedProducts();
        const keywords = filteredKeywords();

        ui.statTrends.textContent = String(keywords.length);
        ui.statProducts.textContent = String(Object.values(groups).reduce((sum, items) => sum + items.length, 0));

        if (!state.products.length || !keywords.length) {
            ui.focusHeader.innerHTML = '';
            ui.focusProducts.innerHTML = '';
            ui.emptyState.classList.remove('hidden');
            updateLoadMoreVisibility();
            return;
        }

        ui.emptyState.classList.add('hidden');

        if (!state.selectedKeyword) {
            ui.focusHeader.innerHTML = `
                <div class="focus-eyebrow">Agora</div>
                <h2 class="focus-title">Leitura rápida</h2>
                <p class="focus-caption">Escolha uma palavra para aprofundar, ou use esta visão geral para ver onde estão os sinais mais fortes.</p>
                <div class="focus-meta">
                    <span>${keywords.length} palavras visíveis</span>
                    <span>${state.products.length} produtos carregados</span>
                </div>
            `;

            ui.focusProducts.innerHTML = keywords
                .map((item, index) => {
                    const keyword = typeof item === 'string' ? item : item.keyword;
                    const products = groups[keyword] || [];
                    return products.length ? createOverviewItem(keyword, index + 1, products) : '';
                })
                .join('');

            return;
        }

        const rank = keywords.findIndex((item) => (typeof item === 'string' ? item : item.keyword) === state.selectedKeyword) + 1;
        const products = groups[state.selectedKeyword] || [];

        ui.focusHeader.innerHTML = `
            <div class="focus-eyebrow">Keyword em foco</div>
            <h2 class="focus-title">${state.selectedKeyword}</h2>
            <p class="focus-caption">Produtos encontrados a partir desta palavra-chave. Use essa leitura para agir rápido sem navegar por catálogo.</p>
            <div class="focus-meta">
                <span>#${rank > 0 ? rank : '--'}</span>
                <span>${products.length} produtos nesta leitura</span>
            </div>
        `;

        ui.focusProducts.innerHTML = products.length
            ? products.map(createProductSpot).join('')
            : '<div class="keyword-placeholder">Nenhum produto carregado para esta palavra.</div>';
    };

    const fetchRadarData = async (reset = false) => {
        if (state.isFetching || (!state.hasMore && !reset)) return;

        state.isFetching = true;
        ui.errorState.classList.add('hidden');
        updateLoadMoreVisibility();

        if (reset) {
            state.page = 1;
            state.hasMore = true;
            state.products = [];
            ui.loader.classList.remove('hidden');
        }

        try {
            const response = await fetch(`${API_URL}/gallery?${buildParams().toString()}`);

            if (!response.ok) {
                throw new Error(`Falha ao consultar radar (${response.status})`);
            }

            const payload = await response.json();
            state.keywords = payload.keywords || [];

            if (reset) {
                state.products = payload.products || [];
            } else {
                state.products = state.products.concat(payload.products || []);
            }

            const totalPages = payload.pagination?.totalPages || 1;
            state.hasMore = state.page < totalPages;

            renderKeywordList();
            renderFocus();
        } catch (error) {
            console.error(error);
            ui.errorTitle.textContent = 'Erro ao ler o radar';
            ui.errorDesc.textContent = error instanceof Error ? error.message : 'Falha inesperada.';
            ui.errorState.classList.remove('hidden');
        } finally {
            state.isFetching = false;
            ui.loader.classList.add('hidden');
            updateLoadMoreVisibility();
        }
    };

    let searchTimeout;
    ui.searchInput.addEventListener('input', (event) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            state.searchTerm = event.target.value.trim().toLowerCase();
            renderKeywordList();
            renderFocus();
        }, 180);
    });

    ui.btnToggleMetrics.addEventListener('click', () => {
        ui.advancedMetrics.classList.toggle('collapsed');
    });

    ui.btnApplyFilters.addEventListener('click', () => {
        state.filters.minCommission = ui.filterMinCommission.value.trim();
        state.filters.minRating = ui.filterMinRating.value;
        state.filters.sort = ui.filterSort.value;
        fetchRadarData(true);
    });

    ui.btnResetFilters.addEventListener('click', () => {
        ui.searchInput.value = '';
        ui.filterMinCommission.value = '';
        ui.filterMinRating.value = '';
        ui.filterSort.value = 'relevance';

        state.searchTerm = '';
        state.filters.minCommission = '';
        state.filters.minRating = '';
        state.filters.sort = 'relevance';
        state.selectedKeyword = null;
        fetchRadarData(true);
    });

    ui.keywordList.addEventListener('click', (event) => {
        const button = event.target.closest('.keyword-row');
        if (!button) return;

        const keyword = button.getAttribute('data-keyword') || null;
        const isSame = state.selectedKeyword === keyword || (!keyword && state.selectedKeyword === null);

        state.selectedKeyword = isSame ? null : keyword;
        fetchRadarData(true);
    });

    ui.focusProducts.addEventListener('click', async (event) => {
        const openTrend = event.target.closest('.action-open-trend');

        if (openTrend) {
            const keyword = openTrend.getAttribute('data-keyword');
            if (!keyword) return;
            state.selectedKeyword = keyword;
            fetchRadarData(true);
            return;
        }

        const button = event.target.closest('.action-post');
        if (!button) return;

        const productId = button.getAttribute('data-id');
        const keyword = encodeURIComponent(button.getAttribute('data-kw') || '');

        if (!productId) {
            showToast('Produto inválido para conversão.');
            return;
        }

        const targetWindow = openPendingWindow();

        try {
            setButtonLoading(button, true);
            const response = await fetch(`/api/products/${productId}/convert-link`, { method: 'POST' });

            if (!response.ok) {
                throw new Error(`Falha ao converter link (${response.status})`);
            }

            const payload = await response.json();
            const targetUrl = payload.convertedAffiliateUrl || `/go/${productId}?keyword=${keyword}`;

            showToast('Abrindo Shopee...');

            if (targetWindow) {
                targetWindow.location.replace(targetUrl);
            } else {
                window.open(targetUrl, '_blank', 'noopener,noreferrer');
            }
        } catch (error) {
            console.error(error);
            if (targetWindow && !targetWindow.closed) {
                targetWindow.close();
            }
            showToast('Não foi possível preparar o link agora.');
        } finally {
            setButtonLoading(button, false);
        }
    });

    ui.btnLoadMore.addEventListener('click', () => {
        if (state.isFetching || !state.hasMore) return;
        state.page += 1;
        fetchRadarData(false);
    });

    fetchRadarData(true);
});
