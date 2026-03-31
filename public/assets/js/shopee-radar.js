document.addEventListener('DOMContentLoaded', () => {
    const API_URL = '/api';
    const state = {
        keywords: [],
        products: [],
        page: 1,
        hasMore: true,
        isFetching: false,
        selectedKeyword: '',
        filters: {
            minCommission: '',
            minRating: '',
            sort: 'relevance',
            pageSize: 24,
        },
        searchTerm: '',
        activeQuery: '',
    };

    const ui = {
        loader: document.getElementById('loader'),
        toast: document.getElementById('toast-message'),
        errorState: document.getElementById('error-state'),
        errorTitle: document.getElementById('error-title'),
        errorDesc: document.getElementById('error-desc'),
        emptyState: document.getElementById('empty-results'),
        searchInput: document.getElementById('search-input'),
        btnToggleFilters: document.getElementById('btn-toggle-filters'),
        filtersPanel: document.getElementById('filters-panel'),
        keywordChips: document.getElementById('keyword-chips'),
        btnClearKeyword: document.getElementById('btn-clear-keyword'),
        filterMinCommission: document.getElementById('filter-min-commission'),
        filterMinRating: document.getElementById('filter-min-rating'),
        filterSort: document.getElementById('filter-sort'),
        btnOpenKeywords: document.getElementById('btn-open-keywords'),
        keywordsSheet: document.getElementById('keywords-sheet'),
        btnCloseKeywords: document.getElementById('btn-close-keywords'),
        keywordsSheetList: document.getElementById('keywords-sheet-list'),
        btnApplyFilters: document.getElementById('btn-apply-filters'),
        btnResetFilters: document.getElementById('btn-reset-filters'),
        statTrends: document.getElementById('stat-trends'),
        productFeed: document.getElementById('product-feed'),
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
                            background: #fff7ed;
                            color: #9a3412;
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

    const buildSearchParams = (keyword) => {
        const params = new URLSearchParams();
        params.append('keyword', keyword);
        params.append('page', String(state.page));
        params.append('pageSize', String(state.filters.pageSize));

        if (state.filters.minCommission) params.append('minCommission', state.filters.minCommission);
        if (state.filters.minRating) params.append('minRating', state.filters.minRating);
        if (state.filters.sort) params.append('sort', state.filters.sort);

        return params;
    };

    const getRemoteKeyword = () => {
        if (state.activeQuery.length > 0) return state.activeQuery;
        if (state.selectedKeyword) return state.selectedKeyword;
        return '';
    };

    const filteredKeywords = () => state.keywords.filter((item) => {
        const keyword = typeof item === 'string' ? item : item.keyword || '';
        if (!state.searchTerm) return true;
        return keyword.toLowerCase().includes(state.searchTerm);
    });

    const filteredProducts = () => state.products.filter((product) => {
        if (!state.searchTerm) return true;

        const haystack = `${product.keyword || ''} ${product.title || ''}`.toLowerCase();
        return haystack.includes(state.searchTerm);
    });

    const orderedProducts = (products) => {
        const leaders = new Map();

        products.forEach((product) => {
            const keyword = product.keyword || '';
            const currentLeader = leaders.get(keyword);
            const currentSales = currentLeader?.sales || 0;
            const currentCommission = currentLeader?.commissionValue || 0;
            const nextSales = product.sales || 0;
            const nextCommission = product.commissionValue || 0;

            if (
                !currentLeader ||
                nextSales > currentSales ||
                (nextSales === currentSales && nextCommission > currentCommission)
            ) {
                leaders.set(keyword, product);
            }
        });

        const sorted = [...products].sort((a, b) => {
            const salesDiff = (b.sales || 0) - (a.sales || 0);
            if (salesDiff !== 0) return salesDiff;

            const commissionDiff = (b.commissionValue || 0) - (a.commissionValue || 0);
            if (commissionDiff !== 0) return commissionDiff;

            return (a.title || '').localeCompare(b.title || '', 'pt-BR');
        });

        return sorted.map((product) => ({
            ...product,
            isKeywordLeader: leaders.get(product.keyword || '')?.id === product.id,
        }));
    };

    const updateLoadMore = () => {
        const shouldShow = state.products.length > 0;
        ui.loadMoreWrapper.classList.toggle('hidden', !shouldShow);
        ui.btnLoadMore.disabled = state.isFetching || !state.hasMore;
        ui.btnLoadMore.textContent = state.isFetching
            ? 'Buscando...'
            : state.hasMore
                ? 'Buscar mais'
                : 'Sem mais resultados';
    };

    const renderKeywords = () => {
        const keywords = filteredKeywords();

        if (!keywords.length) {
            ui.keywordChips.innerHTML = '<span class="sr-chip-placeholder">Nenhuma pesquisa encontrada.</span>';
            ui.btnClearKeyword.classList.add('hidden');
            return;
        }

        const chips = [];

        keywords.forEach((item, index) => {
            const keyword = typeof item === 'string' ? item : item.keyword;
            chips.push(`
                <button type="button" class="sr-chip ${state.selectedKeyword === keyword ? 'active' : ''}" data-keyword="${keyword}">
                    <span class="sr-chip-rank">#${index + 1}</span>
                    <span class="sr-chip-label">${keyword}</span>
                </button>
            `);
        });

        ui.keywordChips.innerHTML = chips.join('');
        ui.btnClearKeyword.classList.toggle('hidden', !state.selectedKeyword);
    };

    const renderKeywordsSheet = () => {
        const keywords = filteredKeywords();

        if (!keywords.length) {
            ui.keywordsSheetList.innerHTML = '<div class="sr-chip-placeholder">Nenhuma pesquisa encontrada.</div>';
            return;
        }

        ui.keywordsSheetList.innerHTML = keywords.map((item, index) => {
            const keyword = typeof item === 'string' ? item : item.keyword;
            return `
                <button type="button" class="sr-sheet-item" data-keyword="${keyword}">
                    <span class="sr-sheet-rank">#${index + 1}</span>
                    <span class="sr-sheet-word">${keyword}</span>
                </button>
            `;
        }).join('');
    };

    const renderProducts = () => {
        const products = orderedProducts(filteredProducts());

        ui.statTrends.textContent = String(filteredKeywords().length);

        if (!products.length) {
            ui.productFeed.innerHTML = '';
            ui.emptyState.classList.remove('hidden');
            updateLoadMore();
            return;
        }

        ui.emptyState.classList.add('hidden');

        ui.productFeed.innerHTML = products.map((product) => `
            <article class="sr-card">
                <img class="sr-card-image" src="${product.imageUrl || 'https://via.placeholder.com/240x240?text=SV'}" alt="${product.title || 'Produto'}" loading="lazy">
                <div class="sr-card-body">
                    <div class="sr-card-tags">
                        <span class="sr-card-keyword">${product.keyword || 'Pesquisa'}</span>
                        ${product.isKeywordLeader ? '<span class="sr-demand-badge">🔥 Alta hoje</span>' : ''}
                    </div>
                    <h2 class="sr-card-title">${product.title || 'Produto sem título'}</h2>
                    <div class="sr-card-metrics">
                        <span>${product.sales || 0} vendas</span>
                        <span>${(product.ratingStar || 0).toFixed(1)} ⭐</span>
                    </div>
                    <div class="sr-card-financials">
                        <span class="sr-card-price">${formatMoney(product.price)}</span>
                        <span class="sr-card-commission">Comissão <strong>${formatMoney(product.commissionValue || 0)}</strong></span>
                    </div>
                    <button class="btn btn-primary action-post" data-id="${product.id}" data-kw="${product.keyword}">
                        Ver na Shopee
                    </button>
                </div>
            </article>
        `).join('');
    };

    const fetchProducts = async (reset = false) => {
        if (state.isFetching || (!state.hasMore && !reset)) return;

        state.isFetching = true;
        ui.errorState.classList.add('hidden');
        updateLoadMore();

        if (reset) {
            state.page = 1;
            state.hasMore = true;
            state.products = [];
            ui.loader.classList.remove('hidden');
        }

        try {
            const remoteKeyword = getRemoteKeyword();
            const endpoint = remoteKeyword
                ? `${API_URL}/search/products?${buildSearchParams(remoteKeyword).toString()}`
                : `${API_URL}/gallery?${buildParams().toString()}`;

            const response = await fetch(endpoint);

            if (!response.ok) {
                throw new Error(`Falha ao consultar feed (${response.status})`);
            }

            const payload = await response.json();
            if (!remoteKeyword) {
                state.keywords = payload.keywords || [];
            }

            if (reset) {
                state.products = payload.products || [];
            } else {
                state.products = state.products.concat(payload.products || []);
            }

            const totalPages = payload.pagination?.totalPages || 1;
            state.hasMore = state.page < totalPages;

            renderKeywords();
            renderKeywordsSheet();
            renderProducts();
        } catch (error) {
            console.error(error);
            ui.errorTitle.textContent = 'Erro ao carregar';
            ui.errorDesc.textContent = error instanceof Error ? error.message : 'Falha inesperada.';
            ui.errorState.classList.remove('hidden');
        } finally {
            state.isFetching = false;
            ui.loader.classList.add('hidden');
            updateLoadMore();
        }
    };

    ui.btnToggleFilters.addEventListener('click', () => {
        ui.filtersPanel.classList.toggle('hidden');
    });

    ui.btnOpenKeywords.addEventListener('click', () => {
        ui.keywordsSheet.classList.remove('hidden');
        ui.keywordsSheet.setAttribute('aria-hidden', 'false');
    });

    ui.btnCloseKeywords.addEventListener('click', () => {
        ui.keywordsSheet.classList.add('hidden');
        ui.keywordsSheet.setAttribute('aria-hidden', 'true');
    });

    ui.keywordsSheet.addEventListener('click', (event) => {
        if (event.target.classList.contains('sr-sheet-backdrop')) {
            ui.keywordsSheet.classList.add('hidden');
            ui.keywordsSheet.setAttribute('aria-hidden', 'true');
            return;
        }

        const item = event.target.closest('.sr-sheet-item');
        if (!item) return;

        const keyword = item.getAttribute('data-keyword') || '';
        state.activeQuery = '';
        state.selectedKeyword = state.selectedKeyword === keyword ? '' : keyword;
        ui.searchInput.value = '';
        ui.keywordsSheet.classList.add('hidden');
        ui.keywordsSheet.setAttribute('aria-hidden', 'true');
        fetchProducts(true);
    });

    ui.keywordChips.addEventListener('click', (event) => {
        const button = event.target.closest('.sr-chip');
        if (!button) return;

        const keyword = button.getAttribute('data-keyword') || '';
        state.activeQuery = '';
        ui.searchInput.value = '';
        state.selectedKeyword = state.selectedKeyword === keyword ? '' : keyword;
        fetchProducts(true);
    });

    ui.btnClearKeyword.addEventListener('click', () => {
        state.selectedKeyword = '';
        fetchProducts(true);
    });

    ui.btnApplyFilters.addEventListener('click', () => {
        state.filters.minCommission = ui.filterMinCommission.value.trim();
        state.filters.minRating = ui.filterMinRating.value;
        state.filters.sort = ui.filterSort.value;
        fetchProducts(true);
    });

    ui.btnResetFilters.addEventListener('click', () => {
        ui.searchInput.value = '';
        ui.filterMinCommission.value = '';
        ui.filterMinRating.value = '';
        ui.filterSort.value = 'relevance';

        state.searchTerm = '';
        state.activeQuery = '';
        state.selectedKeyword = '';
        state.filters.minCommission = '';
        state.filters.minRating = '';
        state.filters.sort = 'relevance';
        fetchProducts(true);
    });

    let searchTimeout;
    ui.searchInput.addEventListener('input', (event) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            const term = event.target.value.trim();
            state.searchTerm = term.toLowerCase();

            if (term.length >= 2) {
                state.activeQuery = term;
                state.selectedKeyword = '';
                fetchProducts(true);
                return;
            }

            if (term.length === 0 && state.activeQuery) {
                state.activeQuery = '';
                fetchProducts(true);
                return;
            }

            renderKeywords();
            renderKeywordsSheet();
            renderProducts();
        }, 260);
    });

    ui.btnLoadMore.addEventListener('click', () => {
        if (state.isFetching || !state.hasMore) return;
        state.page += 1;
        fetchProducts(false);
    });

    ui.productFeed.addEventListener('click', async (event) => {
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

    fetchProducts(true);
});
