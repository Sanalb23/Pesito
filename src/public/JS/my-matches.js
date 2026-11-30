(function () {
    const api = window.pesitoApi;
    const escapeHtml = window.pesitoEscapeHtml;

    const state = {
        matches: [],
        filteredMatches: [],
        currentFilter: 'all',
        searchQuery: '',
        isLoading: false,
        currentUserId: null,
        currentUserNickname: ''
    };

    const RESULT_FILTER_MAP = { wins: 'win', draws: 'draw', losses: 'loss' };

    function showLoading() {
        document.querySelector('#mm-loading').hidden = false;
        document.querySelector('#mm-error').hidden = true;
        document.querySelector('#mm-empty').hidden = true;
        document.querySelector('#mm-dashboard').hidden = true;
    }

    function showError(message) {
        document.querySelector('#mm-loading').hidden = true;
        document.querySelector('#mm-error').hidden = false;
        document.querySelector('#mm-empty').hidden = true;
        document.querySelector('#mm-dashboard').hidden = true;
        document.querySelector('#mm-error-message').textContent = message;
    }

    function showEmpty() {
        document.querySelector('#mm-loading').hidden = true;
        document.querySelector('#mm-error').hidden = true;
        document.querySelector('#mm-empty').hidden = false;
        document.querySelector('#mm-dashboard').hidden = true;
    }

    function showDashboard() {
        document.querySelector('#mm-loading').hidden = true;
        document.querySelector('#mm-error').hidden = true;
        document.querySelector('#mm-empty').hidden = true;
        document.querySelector('#mm-dashboard').hidden = false;
    }

    function formatDate(dateString) {
        const date = new Date(dateString);
        const day = date.getDate();
        const month = date.toLocaleDateString('es-ES', { month: 'short' });
        const year = date.getFullYear();
        return { day, month, year };
    }

    function normalizeId(value) {
        if (value === null || value === undefined || value === '') return null;
        const num = Number(value);
        return Number.isNaN(num) ? null : num;
    }

    function getUserId(user) {
        return normalizeId(user?.id ?? user?.user?.id ?? user?.data?.id);
    }

    // Determina de qué lado jugó el usuario actual: 'home', 'away' o null.
    function getUserSide(match, currentUserId, currentUserNickname) {
        const uid = normalizeId(currentUserId);
        if (uid !== null) {
            if (normalizeId(match.home_user_id) === uid) return 'home';
            if (normalizeId(match.away_user_id) === uid) return 'away';
        }

        if (currentUserNickname) {
            const nick = String(currentUserNickname).toLowerCase();
            const homeNick = String(match.home_user_nickname || '').toLowerCase();
            const awayNick = String(match.away_user_nickname || '').toLowerCase();
            if (homeNick && homeNick === nick && homeNick !== 'invitado') return 'home';
            if (awayNick && awayNick === nick && awayNick !== 'invitado') return 'away';
        }

        return null;
    }

    function determineResult(match, side) {
        const homeGoals = Number(match.home_goals);
        const awayGoals = Number(match.away_goals);

        if (homeGoals === awayGoals) return 'draw';

        const homeWon = homeGoals > awayGoals;
        if (side === 'home') return homeWon ? 'win' : 'loss';
        if (side === 'away') return homeWon ? 'loss' : 'win';
        return 'draw';
    }

    function getResultIcon(result) {
        switch (result) {
            case 'win': return 'W';
            case 'loss': return 'L';
            case 'draw': return 'E';
            default: return '?';
        }
    }

    function createMatchElement(match, result, side) {
        const matchEl = document.createElement('div');
        matchEl.className = 'mm-match';
        matchEl.dataset.matchId = String(match.id);

        const formattedDate = formatDate(match.date);
        const resultIcon = getResultIcon(result);

        const homeLabel = side === 'home' ? 'Vos' : (match.home_user_nickname || 'Invitado');
        const awayLabel = side === 'away' ? 'Vos' : (match.away_user_nickname || 'Invitado');

        matchEl.innerHTML = `
            <div class="mm-match-result mm-${result}">${resultIcon}</div>
            <div class="mm-match-info">
                <div class="mm-match-teams">
                    ${escapeHtml(match.home_team_name)} <strong>${match.home_goals} - ${match.away_goals}</strong> ${escapeHtml(match.away_team_name)}
                </div>
                <div class="mm-match-details">
                    <span><i class="ph ph-game-controller"></i> ${escapeHtml(match.game_name)}</span>
                    <span><i class="ph ph-users"></i> ${escapeHtml(homeLabel)} vs ${escapeHtml(awayLabel)}</span>
                </div>
            </div>
            <div class="mm-match-date">
                <strong>${formattedDate.day} ${formattedDate.month}</strong>
                <span>${formattedDate.year}</span>
            </div>
        `;

        return matchEl;
    }

    function renderMatches() {
        const container = document.querySelector('#mm-matches-container');
        container.innerHTML = '';

        if (state.filteredMatches.length === 0) {
            container.innerHTML = '<p style="color: var(--mm-muted); text-align: center; padding: 20px;">No se encontraron partidos con estos filtros.</p>';
            return;
        }

        state.filteredMatches.forEach(match => {
            const side = getUserSide(match, state.currentUserId, state.currentUserNickname);
            const result = determineResult(match, side);
            const matchEl = createMatchElement(match, result, side);
            container.appendChild(matchEl);
        });
    }

    function updateSummary() {
        const total = state.matches.length;
        const wins = state.matches.filter(m => determineResult(m, getUserSide(m, state.currentUserId, state.currentUserNickname)) === 'win').length;
        const draws = state.matches.filter(m => determineResult(m, getUserSide(m, state.currentUserId, state.currentUserNickname)) === 'draw').length;
        const losses = state.matches.filter(m => determineResult(m, getUserSide(m, state.currentUserId, state.currentUserNickname)) === 'loss').length;

        document.querySelector('[data-field="total"]').textContent = total;
        document.querySelector('[data-field="wins"]').textContent = wins;
        document.querySelector('[data-field="draws"]').textContent = draws;
        document.querySelector('[data-field="losses"]').textContent = losses;
    }

    function filterMatches() {
        state.filteredMatches = state.matches.filter(match => {
            const result = determineResult(match, getUserSide(match, state.currentUserId, state.currentUserNickname));

            // Filtro por resultado
            if (state.currentFilter !== 'all' && result !== RESULT_FILTER_MAP[state.currentFilter]) {
                return false;
            }

            // Filtro por búsqueda
            if (state.searchQuery) {
                const query = state.searchQuery.toLowerCase();
                const matchText = `${match.home_team_name} ${match.away_team_name} ${match.home_user_nickname || ''} ${match.away_user_nickname || ''} ${match.rival_name || ''} ${match.game_name}`.toLowerCase();
                return matchText.includes(query);
            }

            return true;
        });

        renderMatches();
    }

    async function loadMatches() {
        if (state.isLoading) return;
        state.isLoading = true;
        showLoading();

        try {
            const [matches, currentUser] = await Promise.all([
                api.matches.getMyMatches(),
                api.session.getCurrentUser()
            ]);

            state.matches = matches;
            state.currentUserId = getUserId(currentUser);
            state.currentUserNickname = currentUser?.nickname ?? currentUser?.user?.nickname ?? '';
            state.filteredMatches = matches;

            if (matches.length === 0) {
                showEmpty();
            } else {
                updateSummary();
                filterMatches();
                showDashboard();
            }
        } catch (error) {
            console.error('Error al cargar partidos:', error);
            showError('Hubo un problema al cargar tus partidos. Inténtalo de nuevo.');
        } finally {
            state.isLoading = false;
        }
    }

    function handleFilterClick(event) {
        const btn = event.target;
        const filter = btn.getAttribute('data-filter');

        document.querySelectorAll('.mm-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        state.currentFilter = filter;
        filterMatches();
    }

    function handleSearchInput(event) {
        state.searchQuery = event.target.value;
        filterMatches();
    }

    function handleRegisterFirst() {
        const registerButton = document.querySelector('#match-register');
        if (registerButton) {
            registerButton.click();
        }
    }

    document.querySelectorAll('#my-matches, #my-matches-mobile').forEach((button) => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            loadMatches();
        });
    });

    // Cargar partidos cuando se abre la sección
    const myMatchesMenu = document.querySelector('.my-matches-menu');
    if (myMatchesMenu) {
        const observer = new MutationObserver(() => {
            if (myMatchesMenu.style.display !== 'none') {
                loadMatches();
            }
        });
        observer.observe(myMatchesMenu, { attributes: true, attributeFilter: ['style'] });
    }

    const filterButtons = document.querySelectorAll('.mm-filter-btn');
    filterButtons.forEach(btn => {
        btn.addEventListener('click', handleFilterClick);
    });

    const searchInput = document.querySelector('#mm-search-input');
    if (searchInput) {
        searchInput.addEventListener('input', handleSearchInput);
    }

    const registerFirstButton = document.querySelector('#mm-register-first');
    if (registerFirstButton) {
        registerFirstButton.addEventListener('click', handleRegisterFirst);
    }

    const retryButton = document.querySelector('#mm-retry-button');
    if (retryButton) {
        retryButton.addEventListener('click', loadMatches);
    }
})();
