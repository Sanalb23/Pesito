(function () {
    const api = window.pesitoApi;
    const escapeHtml = window.pesitoEscapeHtml;

    const openLink = document.querySelector('#favorite-team');
    const backdrop = document.querySelector('#favorite-team-backdrop');
    const closeBtn = document.querySelector('#close-favorite-team');
    const gameSelect = document.querySelector('#ft-game-select');
    const teamsContainer = document.querySelector('#ft-teams-container');
    const currentNameEl = document.querySelector('#ft-current-name');
    const loadingEl = document.querySelector('#ft-loading');
    const errorEl = document.querySelector('#ft-error');
    const messageEl = document.querySelector('#ft-message');

    if (!openLink || !backdrop) return;

    const state = {
        games: [],
        currentTeamId: null,
        currentTeamName: '',
        isLoading: false
    };

    function showMessage(text, isError = false) {
        messageEl.hidden = !text;
        messageEl.textContent = text || '';
        messageEl.classList.toggle('ft-message-error', isError);
    }

    function setLoading(isLoading) {
        loadingEl.hidden = !isLoading;
        errorEl.hidden = true;
        if (isLoading) {
            teamsContainer.innerHTML = '';
        }
    }

    function showError(message) {
        loadingEl.hidden = true;
        errorEl.hidden = false;
        errorEl.textContent = message || 'No se pudieron cargar los equipos.';
        teamsContainer.innerHTML = '';
    }

    function openModal() {
        backdrop.classList.remove('hidden');
        loadData();
    }

    function closeModal() {
        backdrop.classList.add('hidden');
    }

    function fillGameSelect() {
        gameSelect.innerHTML = '';
        state.games.forEach((game) => {
            const option = document.createElement('option');
            option.value = String(game.id);
            option.textContent = game.name;
            gameSelect.appendChild(option);
        });
    }

    function createTeamCard(team) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'lt-team ft-team';
        card.dataset.teamId = team.team_id;

        if (Number(team.team_id) === state.currentTeamId) {
            card.classList.add('ft-team-selected');
        }

        const logoWrap = document.createElement('div');
        logoWrap.className = 'lt-team-logo';

        if (team.logo_url) {
            const img = document.createElement('img');
            img.src = team.logo_url;
            img.alt = team.name;
            img.loading = 'lazy';
            img.addEventListener('error', () => img.remove());
            logoWrap.appendChild(img);
        } else {
            const fallbackIcon = document.createElement('i');
            fallbackIcon.className = 'ph ph-shield';
            logoWrap.appendChild(fallbackIcon);
        }

        const name = document.createElement('span');
        name.className = 'lt-team-name';
        name.textContent = team.name;

        card.append(logoWrap, name);
        return card;
    }

    function renderTeams(groups) {
        teamsContainer.innerHTML = '';

        const validGroups = (groups || []).filter((group) => group.teams && group.teams.length > 0);

        if (validGroups.length === 0) {
            teamsContainer.innerHTML = '<p class="ft-hint">No hay equipos para este juego.</p>';
            return;
        }

        validGroups.forEach((group) => {
            const section = document.createElement('section');
            section.className = 'lt-league ft-league';

            const title = document.createElement('h3');
            title.className = 'lt-league-title';
            title.innerHTML = `${escapeHtml(group.leagueName)} <small>${group.teams.length} ${group.teams.length === 1 ? 'equipo' : 'equipos'}</small>`;

            const grid = document.createElement('div');
            grid.className = 'lt-teams-grid';
            group.teams.forEach((team) => grid.appendChild(createTeamCard(team)));

            section.append(title, grid);
            teamsContainer.appendChild(section);
        });
    }

    async function loadTeamsForGame(gameId) {
        setLoading(true);
        try {
            const groups = await api.games.getTeamsOfGame(Number(gameId));
            renderTeams(groups);
        } catch (error) {
            console.error('Error al cargar equipos:', error);
            showError(error.message || 'No se pudieron cargar los equipos.');
        } finally {
            setLoading(false);
        }
    }

    async function selectTeam(teamId, teamName) {
        if (state.isLoading) return;
        if (!Number.isFinite(teamId)) {
            showMessage('Este equipo no se puede seleccionar. Actualizá la página e intentá de nuevo.', true);
            return;
        }
        state.isLoading = true;
        showMessage('Guardando...');

        try {
            await api.users.updateProfileTeam(teamId);

            const user = await api.session.getCurrentUser();
            const savedId = Number(user?.profile_team_id);

            if (savedId !== teamId) {
                showMessage('No se pudo guardar el equipo favorito. Intentá de nuevo.', true);
                return;
            }

            state.currentTeamId = teamId;
            state.currentTeamName = teamName;
            currentNameEl.textContent = teamName;
            teamsContainer.querySelectorAll('.ft-team').forEach((card) => {
                card.classList.toggle('ft-team-selected', Number(card.dataset.teamId) === state.currentTeamId);
            });
            showMessage(`${teamName} es ahora tu equipo favorito.`);
        } catch (error) {
            console.error('Error al guardar equipo favorito:', error);
            showMessage(error.message || 'No se pudo guardar el equipo favorito.', true);
        } finally {
            state.isLoading = false;
        }
    }

    async function loadData() {
        setLoading(true);
        errorEl.hidden = true;
        showMessage('');

        try {
            const [user, games] = await Promise.all([
                api.session.getCurrentUser(),
                state.games.length ? Promise.resolve(state.games) : api.games.getGames()
            ]);

            state.games = games;
            state.currentTeamId = user?.profile_team_id ?? null;
            state.currentTeamName = user?.profile_team_name || '';
            currentNameEl.textContent = state.currentTeamName || 'Ninguno';

            if (state.games.length === 0) {
                showError('No hay juegos disponibles.');
                return;
            }

            fillGameSelect();
            await loadTeamsForGame(gameSelect.value);
        } catch (error) {
            console.error('Error al cargar equipo favorito:', error);
            showError(error.message || 'No se pudo cargar la información.');
        } finally {
            setLoading(false);
        }
    }

    openLink.addEventListener('click', (event) => {
        event.preventDefault();
        openModal();
    });

    closeBtn.addEventListener('click', closeModal);

    backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) {
            closeModal();
        }
    });

    gameSelect.addEventListener('change', () => {
        if (gameSelect.value) {
            loadTeamsForGame(gameSelect.value);
        }
    });

    teamsContainer.addEventListener('click', (event) => {
        const card = event.target.closest('.ft-team');
        if (!card) return;

        const teamId = Number(card.dataset.teamId);
        const teamName = card.querySelector('.lt-team-name')?.textContent || 'Equipo';
        selectTeam(teamId, teamName);
    });
})();
