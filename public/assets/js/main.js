document.addEventListener('DOMContentLoaded', () => {
    const ui = {
        // Base Overlays
        loader: document.getElementById('loader'),
        gallery: document.getElementById('product-gallery'),
        searchInput: document.getElementById('search-input'),
        errorState: document.getElementById('error-state'),
        errorTitle: document.getElementById('error-title'),
        errorDesc: document.getElementById('error-desc'),
        emptyResults: document.getElementById('empty-results'),
        toast: document.getElementById('toast-message'),
        
        // Elementos Mobile First
        btnToggleFilters: document.getElementById('btn-toggle-filters'),
        advancedFilters: document.getElementById('advanced-filters'),
        trendingChips: document.getElementById('trending-chips'),
        
        // Infinite Scroll Sentinels
        scrollSentinel: document.getElementById('scroll-sentinel'),
        sentinelText: document.getElementById('sentinel-text'),
        
        // Filtros Adicionais
        filterDate: document.getElementById('filter-date'),
        minCommission: document.getElementById('filter-min-commission'),
        maxCommission: document.getElementById('filter-max-commission'),
        minRating: document.getElementById('filter-min-rating'),
        sort: document.getElementById('filter-sort'),
        btnApply: document.getElementById('btn-apply-filters'),
        btnReset: document.getElementById('btn-reset-filters'),
    };

    // State Variables para o Infinite Scroll
    let allProducts = [];
    let currentPage = 1;
    let isLoadingMore = false;
    let hasMore = true;

    /**
     * Exibe um Toast temporário para feedback do usuário
     */
    const showToast = (message) => {
        ui.toast.textContent = message;
        ui.toast.classList.add('show');
        setTimeout(() => ui.toast.classList.remove('show'), 3000);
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
                            background: #eef2ff;
                            color: #3730a3;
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

    /**
     * Formata moeda BRL
     */
    const formatMoney = (val) => {
        if (!val && val !== 0) return 'R$ 0,00';
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
    };

    const setButtonLoading = (button, loading, label) => {
        if (!button) return;
        button.disabled = loading;
        button.dataset.originalLabel = button.dataset.originalLabel || button.innerHTML;

        if (loading) {
            button.innerHTML = label;
            button.classList.add('is-loading');
            return;
        }

        button.innerHTML = button.dataset.originalLabel;
        button.classList.remove('is-loading');
    };

    /**
     * Extrai filtros da DOM para QueryParams da API
     */
    const getActiveFilters = () => {
        const filters = {};
        
        if (ui.searchInput.value) filters.keyword = ui.searchInput.value.trim();
        if (ui.minCommission.value) filters.minCommission = ui.minCommission.value;
        if (ui.maxCommission.value) filters.maxCommission = ui.maxCommission.value;
        if (ui.minRating.value) filters.minRating = ui.minRating.value;
        if (ui.sort.value) filters.sort = ui.sort.value;
        
        return filters;
    };

    /**
     * Busca dados da API atrelando Paginação Automática
     */
    const fetchProducts = async (filters = {}, page = 1) => {
        try {
            isLoadingMore = true;
            
            // Só mostra o Global Loader cobrindo tudo se for o load inicial (página 1)
            // Caso seja scroll infinito, usamos apenas o spinner Sentinela no pé da página
            if (page === 1) {
                ui.loader.classList.remove('hidden');
                ui.scrollSentinel.classList.add('hidden');
            } else {
                ui.scrollSentinel.classList.remove('hidden');
                ui.sentinelText.textContent = "Carregando mais produtos...";
            }
            
            ui.errorState.classList.add('hidden');
            ui.emptyResults.classList.add('hidden');
            
            const params = new URLSearchParams();
            params.append('page', page);
            
            if (filters.keyword) params.append('keyword', filters.keyword);
            if (filters.minCommission) params.append('minCommission', filters.minCommission);
            if (filters.maxCommission) params.append('maxCommission', filters.maxCommission);
            if (filters.minRating) params.append('minRating', filters.minRating);
            if (filters.sort) params.append('sort', filters.sort);
            
            const queryString = `?${params.toString()}`;
            const response = await fetch(`/api/gallery${queryString}`);
            
            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }
            
            const data = await response.json();
            
            ui.loader.classList.add('hidden');
            isLoadingMore = false;
            
            return data;
            
        } catch (error) {
            console.error('Falha ao obter produtos:', error);
            ui.loader.classList.add('hidden');
            ui.scrollSentinel.classList.add('hidden');
            isLoadingMore = false;
            
            if (page === 1) {
                ui.errorTitle.textContent = "Erro ao se conectar à API da Shopee.";
                ui.errorDesc.textContent = error.message;
                ui.errorState.classList.remove('hidden');
            } else {
                showToast("Erro ao buscar a próxima página. Tente novamente.");
            }
            return null;
        }
    };

    /**
     * Renderiza a listagem de palavras chaves (Scroll Horizontal)
     */
    const renderTrendingKeywords = (keywordsArray) => {
        // Se quisermos não regerar caso ja exista, podemos checkar algo.
        // Aqui limpamos com base na API
        ui.trendingChips.innerHTML = '';
        
        if (!keywordsArray || keywordsArray.length === 0) {
            ui.trendingChips.innerHTML = '<span class="chip-placeholder">Nenhuma tendência nesta data.</span>';
            return;
        }

        const fragment = document.createDocumentFragment();
        
        keywordsArray.forEach((kw) => {
            const span = document.createElement('span');
            span.className = 'chip';
            const word = kw.keyword || kw;
            span.textContent = word;
            
            // Buscar pela Chip clica
            span.addEventListener('click', async () => {
                ui.searchInput.value = word;
                ui.gallery.innerHTML = ''; // Limpa a DOM direto no clique pra ser rápido visual
                
                currentPage = 1;
                hasMore = true;
                const data = await fetchProducts(getActiveFilters(), currentPage);
                if (data) renderFullView(data, true);
            });
            
            fragment.appendChild(span);
        });

        ui.trendingChips.appendChild(fragment);
    };

    /**
     * Renderiza um único Card de Produto
     */
    const createProductCard = (product) => {
        const card = document.createElement('article');
        card.className = 'product-card glass-panel';
        
        let badgeHTML = '';
        if (product.discountPercent && product.discountPercent > 0) {
            badgeHTML = `<div class="card-badge">-${product.discountPercent}% OFF</div>`;
        } else if (product.isTrending) {
             badgeHTML = `<div class="card-badge">Em Alta 🔥</div>`;
        }
        
        const safeTitle = product.title || 'Produto sem título';
        const safeImg = product.imageUrl || 'https://via.placeholder.com/800x600?text=Sem+Foto';
        const rating = product.ratingStar || 0;
        
        card.innerHTML = `
            <div class="card-image-wrapper">
                <img src="${safeImg}" alt="${safeTitle}" class="card-image" loading="lazy">
                ${badgeHTML}
            </div>
            
            <div class="card-content">
                <span class="card-keyword">${product.keyword || 'Trending'}</span>
                <h3 class="card-title">${safeTitle}</h3>
                <p class="card-desc">Vendido por: ${product.shopName || 'Loja Parceira'}</p>
                
                <div class="card-metrics">
                    <span title="Avaliação" style="color: #fbbf24;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg> 
                        ${rating.toFixed(1)}
                    </span>
                    <span title="Vendas">📦 ${product.sales || '+10'} vend.</span>
                </div>
                
                <div class="card-financials">
                    <div class="price-box">
                        <h4>Preço</h4>
                        <p>${formatMoney(product.price)}</p>
                    </div>
                    <div class="commission-box">
                        <h4>Sua Comissão</h4>
                        <p>${formatMoney(product.commissionValue || 0)}</p>
                    </div>
                </div>
                
                <div class="card-actions">
                    <button class="btn btn-secondary action-view" data-id="${product.id}" data-kw="${product.keyword}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                        Detalhes
                    </button>
                    <!-- CTA Primária direciona ao redirect do backend pela Rota Tracking Proxy -->
                    <button class="btn btn-primary action-post" data-id="${product.id}" data-kw="${product.keyword}">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path></svg>
                        Ver na Shopee
                    </button>
                </div>
            </div>
        `;

        return card;
    };

    /**
     * Adiciona listagem de produtos DOM principal (Append orgânico sem esvaziar tudo)
     */
    const appendGallery = (productsArray, isReset = false) => {
        if (isReset) {
            ui.gallery.innerHTML = '';
            ui.emptyResults.classList.add('hidden');
        }
        
        // Final da Linha (Esvaziou os pages)
        if (!productsArray || productsArray.length === 0) {
            hasMore = false;
            if (isReset) {
                 ui.emptyResults.classList.remove('hidden');
            } else {
                 ui.sentinelText.innerHTML = "<em>Fim dos resultados para essa busca</em>";
                 // Remove o spinning, mostra so texto
                 ui.scrollSentinel.querySelector('.spinner-small')?.classList.add('hidden');
            }
            return;
        }

        const fragment = document.createDocumentFragment();
        let validItemCount = 0;
        
        productsArray.forEach((product) => {
            if (product.isValid === false) return; 
            validItemCount++;
            const cardNode = createProductCard(product);
            fragment.appendChild(cardNode);
        });

        // Caso a api devolva lixos bloqueados, pode ser que a lista seque internamente.
        if (validItemCount === 0 && isReset) {
            ui.emptyResults.classList.remove('hidden');
        }

        ui.gallery.appendChild(fragment);
    };

    /**
     * Orquestrador de Visualização Base (Atende Reset de Pagina 1 e keywords)
     */
    const renderFullView = (apiResponse, isReset = false) => {
        const products = apiResponse.products || (Array.isArray(apiResponse) ? apiResponse : []);
        const keywords = apiResponse.keywords || [];
        
        if (isReset) {
             renderTrendingKeywords(keywords);
        }
        appendGallery(products, isReset);
    };

    /**
     * Intersection Observer: O gatilho do Loading Infinito
     */
    const initInfiniteScroll = () => {
        const options = {
             root: null, // Escuta o Main Body Viewport
             rootMargin: '100px', // Aciona a chamada faltando 100px pra chegar no final
             threshold: 0.1
        };
        
        const observer = new IntersectionObserver(async (entries) => {
             const sentinel = entries[0];
             
             // Se sentinel cruzou a tela, não ta em loop travado e tem mais algo no banco...
             if (sentinel.isIntersecting && !isLoadingMore && hasMore) {
                  currentPage++;
                  const data = await fetchProducts(getActiveFilters(), currentPage);
                  
                  if (data) {
                      // Passa isReset = false, o que faz apenas pendurar os items no final.
                      renderFullView(data, false);
                  }
             }
        }, options);
        
        observer.observe(ui.scrollSentinel);
    };

    /**
     * Handlers Globais para Ações UI da DOM
     */
    
    // Toggle Mobile Drawer
    ui.btnToggleFilters.addEventListener('click', () => {
        ui.advancedFilters.classList.toggle('collapsed');
        ui.btnToggleFilters.parentElement.classList.toggle('filters-open');
    });

    // Filtros Aplicados (Força a Page 1 de novo)
    ui.btnApply.addEventListener('click', async () => {
        currentPage = 1;
        hasMore = true;
        ui.scrollSentinel.querySelector('.spinner-small')?.classList.remove('hidden');
        
        const data = await fetchProducts(getActiveFilters(), currentPage);
        if (data) renderFullView(data, true);
        
        // No mobile, fechar o painel apos aplicar poupa espaco instantaneo
        if (window.innerWidth < 768) {
             ui.advancedFilters.classList.add('collapsed');
             ui.btnToggleFilters.parentElement.classList.remove('filters-open');
        }
    });

    // Reset de Filtros (Força a Page 1 de novo limpando tela)
    ui.btnReset.addEventListener('click', async () => {
        ui.searchInput.value = '';
        ui.filterDate.value = '';
        ui.minCommission.value = '';
        ui.maxCommission.value = '';
        ui.minRating.value = '';
        ui.sort.value = 'relevance';
        
        currentPage = 1;
        hasMore = true;
        ui.scrollSentinel.querySelector('.spinner-small')?.classList.remove('hidden');
        
        const data = await fetchProducts({}, currentPage);
        if (data) renderFullView(data, true);
    });

    // Action do Card (Redirect Afiliado) usando Delegation
    ui.gallery.addEventListener('click', async (e) => {
        const viewBtn = e.target.closest('.action-view');
        const postBtn = e.target.closest('.action-post');

        if (viewBtn) {
            const id = viewBtn.getAttribute('data-id');
            showToast(`Produto ${id} pronto para conversão e redirect.`);
        } 
        else if (postBtn) {
            e.preventDefault();
            const id = postBtn.getAttribute('data-id');
            const kw = encodeURIComponent(postBtn.getAttribute('data-kw') || '');

            if (!id) {
                showToast('Produto inválido para conversão.');
                return;
            }

            const targetWindow = openPendingWindow();

            try {
                setButtonLoading(postBtn, true, 'Preparando link...');

                const conversionResponse = await fetch(`/api/products/${id}/convert-link`, {
                    method: 'POST',
                });

                if (!conversionResponse.ok) {
                    throw new Error(`Falha ao converter link (${conversionResponse.status})`);
                }

                const payload = await conversionResponse.json();
                const targetUrl = payload.convertedAffiliateUrl || `/go/${id}?keyword=${kw}`;

                showToast('Abrindo Shopee...');

                if (targetWindow) {
                    targetWindow.location.replace(targetUrl);
                } else {
                    window.open(targetUrl, '_blank', 'noopener,noreferrer');
                }
            } catch (error) {
                console.error('Falha ao converter link do produto:', error);
                if (targetWindow && !targetWindow.closed) {
                    targetWindow.close();
                }
                showToast('Não foi possível preparar o link agora.');
            } finally {
                setButtonLoading(postBtn, false);
            }
        }
    });

    // Search Real Time com Debounce
    let searchTimeout;
    ui.searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(async () => {
            // Em nova Busca a gente aborta scroll passado, limpa a UI e caça page 1
            currentPage = 1;
            hasMore = true;
            ui.gallery.innerHTML = '';
            ui.scrollSentinel.querySelector('.spinner-small')?.classList.remove('hidden');
            
            const data = await fetchProducts(getActiveFilters(), currentPage);
            if (data) {
                renderFullView(data, true);
            }
        }, 800);
    });

    /**
     * Start Motor e UI Factory
     */
    const init = async () => {
        currentPage = 1;
        hasMore = true;
        const data = await fetchProducts(getActiveFilters(), currentPage);
        
        if (data) {
            renderFullView(data, true);
            // Inicia a vigilância nativa do Infinite Scroll pós primeira bateria
            initInfiniteScroll();
        }
    };

    // Ignition!
    init();
});
