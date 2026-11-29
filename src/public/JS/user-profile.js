(function () {
    const api = window.pesitoApi;
    const escapeHtml = window.pesitoEscapeHtml;

    const modal = document.getElementById('player-profile');
    const nicknameEl = document.getElementById('pp-nickname');
    const sinceEl = document.getElementById('pp-since');
    const teamEl = document.getElementById('pp-team');
    const statsContainer = document.getElementById('pp-stats');
    const h2hSection = document.getElementById('pp-h2h-section');
    const h2hBar = document.getElementById('pp-h2h-bar');
    const h2hLegend = document.getElementById('pp-h2h-legend');
    const compareBtn = document.getElementById('pp-compare');
    const compareSection = document.getElementById('pp-compare-section');
    const compareRows = document.getElementById('pp-compare-rows');
    const compareLegend = document.getElementById('pp-compare-legend');
    const registerMatchBtn = document.getElementById('pp-register-match');
    const deleteFriendBtn = document.getElementById('pp-delete-friend');
    const closeBtn = document.getElementById('close-player-profile');

    if (!modal) return;

    function formatDate(dateString) {
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) {
            return '';
        }
        return date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
    }

    function closeModal() {
        window.location.hash = '';
    }

    function resetModal() {
        nicknameEl.textContent = '';
        sinceEl.textContent = '';
        teamEl.textContent = 'Sin equipo';
        teamEl.classList.add('pl-team-empty');
        statsContainer.replaceChildren();
        h2hSection.hidden = true;
        compareSection.hidden = true;
        compareTarget = null;
        myStatsCache = null;
        deleteFriendBtn.hidden = true;
    }

    function createStatCard(label, value, className) {
        const card = document.createElement('div');
        card.className = `pp-stat${className ? ` ${className}` : ''}`;

        const strong = document.createElement('strong');
        strong.textContent = value;

        const span = document.createElement('span');
        span.textContent = label;

        card.append(strong, span);
        return card;
    }

    function renderProfile(user, stats) {
        nicknameEl.textContent = user.nickname || 'Jugador';

        const since = formatDate(user.created_at);
        sinceEl.textContent = since ? `Miembro desde ${since}` : '';

        if (user.profile_team_name) {
            teamEl.innerHTML = `<i class="ph ph-shield-star"></i>${escapeHtml(user.profile_team_name)}`;
            teamEl.classList.remove('pl-team-empty');
        } else {
            teamEl.textContent = 'Sin equipo';
            teamEl.classList.add('pl-team-empty');
        }

        if (!stats) {
            return;
        }

        const cards = [
            createStatCard('Partidos', stats.matches_played ?? 0),
            createStatCard('Victorias', stats.wins ?? 0, 'pp-stat-win'),
            createStatCard('Empates', stats.draws ?? 0),
            createStatCard('Derrotas', stats.losses ?? 0, 'pp-stat-loss'),
            createStatCard('% Victorias', `${stats.win_rate ?? 0}%`),
            createStatCard('Goles a favor', stats.goals_for ?? 0),
            createStatCard('Goles en contra', stats.goals_against ?? 0),
            createStatCard('Diferencia', stats.goal_difference ?? 0)
        ];
        statsContainer.replaceChildren(...cards);
    }

    function renderH2H(currentUserId, profileUserId, matches) {
        const myId = Number(currentUserId);
        const otherId = Number(profileUserId);

        const h2hMatches = matches.filter(m =>
            (Number(m.home_user_id) === myId && Number(m.away_user_id) === otherId) ||
            (Number(m.home_user_id) === otherId && Number(m.away_user_id) === myId)
        );

        h2hSection.hidden = h2hMatches.length === 0;
        if (h2hMatches.length === 0) {
            return;
        }

        let wins = 0, draws = 0, losses = 0;
        h2hMatches.forEach(match => {
            const isHome = Number(match.home_user_id) === myId;
            const myGoals = isHome ? match.home_goals : match.away_goals;
            const rivalGoals = isHome ? match.away_goals : match.home_goals;

            if (myGoals > rivalGoals) wins++;
            else if (myGoals < rivalGoals) losses++;
            else draws++;
        });

        const total = h2hMatches.length;
        const winShare = (wins / total) * 100;
        const drawShare = (draws / total) * 100;
        const lossShare = (losses / total) * 100;

        h2hBar.style.setProperty('--share-win', `${winShare}%`);
        h2hBar.style.setProperty('--share-draw', `${drawShare}%`);
        h2hBar.style.setProperty('--share-loss', `${lossShare}%`);
        h2hBar.replaceChildren(
            Object.assign(document.createElement('span'), { className: 'pl-h2h-mine', style: `--share: ${winShare}%` }),
            Object.assign(document.createElement('span'), { className: 'pl-h2h-draw', style: `--share: ${drawShare}%` }),
            Object.assign(document.createElement('span'), { className: 'pl-h2h-rival', style: `--share: ${lossShare}%` })
        );

        h2hLegend.textContent = '';
        const parts = [
            ['Tú', wins],
            ['Empates', draws],
            [nicknameEl.textContent || 'Él', losses]
        ];
        parts.forEach(([label, value]) => {
            const item = document.createElement('span');
            const strong = document.createElement('strong');
            strong.textContent = value;
            item.append(`${label} `, strong);
            h2hLegend.append(item);
        });
    }

    function mergeMatches(...lists) {
        const seen = new Set();
        return lists.flat().filter(match => {
            if (!match || seen.has(match.id)) return false;
            seen.add(match.id);
            return true;
        });
    }

    let compareTarget = null;
    let myStatsCache = null;

    function toNumber(value) {
        const number = Number(value);
        return Number.isFinite(number) ? number : 0;
    }

    function percentOf(part, total) {
        return total > 0 ? (part / total) * 100 : 0;
    }

    function createCompareRow({ label, mine, rival }) {
        const total = mine + rival;
        const mineShare = total > 0 ? percentOf(mine, total) : 50;

        const mineValue = document.createElement('span');
        mineValue.className = 'us-compare-value us-compare-mine-value';
        mineValue.textContent = mine;

        const rivalValue = document.createElement('span');
        rivalValue.className = 'us-compare-value';
        rivalValue.textContent = rival;

        const labelElement = document.createElement('span');
        labelElement.className = 'us-compare-label';
        labelElement.textContent = label;

        const mineBar = document.createElement('span');
        mineBar.className = 'us-compare-mine';

        const rivalBar = document.createElement('span');
        rivalBar.className = 'us-compare-rival';

        const bar = document.createElement('div');
        bar.className = 'us-compare-bar';
        bar.style.setProperty('--share', `${mineShare}%`);
        bar.append(mineBar, rivalBar);

        const middle = document.createElement('div');
        middle.className = 'us-compare-middle';
        middle.append(labelElement, bar);

        const row = document.createElement('div');
        row.className = 'us-compare-row';
        row.append(mineValue, middle, rivalValue);
        return row;
    }

    function renderCompareLegend(rivalName) {
        compareLegend.replaceChildren();
        [['Tú', 'us-mine'], [rivalName || 'Rival', 'us-rival']].forEach(([label, dotClass]) => {
            const item = document.createElement('li');
            const dot = document.createElement('i');
            dot.className = `us-dot ${dotClass}`;
            item.append(dot, document.createTextNode(` ${label}`));
            compareLegend.append(item);
        });
    }

    function renderComparison(mineStats, rivalStats, rivalName) {
        const rows = [
            { label: 'Partidos', mine: toNumber(mineStats.matches_played), rival: toNumber(rivalStats.matches_played) },
            { label: 'Victorias', mine: toNumber(mineStats.wins), rival: toNumber(rivalStats.wins) },
            { label: 'Empates', mine: toNumber(mineStats.draws), rival: toNumber(rivalStats.draws) },
            { label: 'Derrotas', mine: toNumber(mineStats.losses), rival: toNumber(rivalStats.losses) },
            { label: '% Victorias', mine: Math.round(toNumber(mineStats.win_rate)), rival: Math.round(toNumber(rivalStats.win_rate)) },
            { label: 'Goles a favor', mine: toNumber(mineStats.goals_for), rival: toNumber(rivalStats.goals_for) },
            { label: 'Goles en contra', mine: toNumber(mineStats.goals_against), rival: toNumber(rivalStats.goals_against) }
        ];

        renderCompareLegend(rivalName);
        compareRows.replaceChildren(...rows.map(createCompareRow));
    }

    async function loadComparison() {
        if (!compareTarget) {
            compareSection.hidden = true;
            return;
        }

        compareSection.hidden = false;
        compareRows.textContent = 'Cargando comparación...';

        try {
            if (!myStatsCache) {
                const myData = await api.users.getMyStats();
                myStatsCache = myData.stats || {};
            }
            renderComparison(myStatsCache, compareTarget.stats || {}, compareTarget.nickname);
        } catch (error) {
            console.error('Error al cargar la comparación:', error);
            compareRows.textContent = 'No se pudo cargar la comparación.';
        }
    }

    async function loadProfile(userId) {
        resetModal();
        modal.dataset.userId = userId;

        try {
            const [profileData, currentUser, myMatches, theirMatches] = await Promise.all([
                api.users.getUserStats(userId),
                api.session.getCurrentUser(),
                api.users.getMyMatches(),
                api.matches.getMatchesByUserId(userId).catch(() => [])
            ]);

            const user = profileData.user;
            const stats = profileData.stats;

            renderProfile(user, stats);
            compareTarget = { nickname: user.nickname || 'Rival', stats };

            const allMatches = mergeMatches(myMatches, theirMatches);
            renderH2H(currentUser.id, userId, allMatches);

            const friendshipStatus = await api.friends.getFriendshipStatus(userId);
            deleteFriendBtn.hidden = friendshipStatus.status !== 'active';
        } catch (error) {
            console.error('Error al cargar perfil:', error);
            nicknameEl.textContent = 'No se pudo cargar el perfil';
            sinceEl.textContent = error.message || '';
        }
    }

    // Abrir perfil desde enlaces (el modal se muestra por CSS :target)
    document.addEventListener('click', (e) => {
        const profileLink = e.target.closest('a[href="#player-profile"]');
        if (profileLink) {
            const userId = profileLink.dataset.profileId;
            if (userId) {
                loadProfile(userId);
            }
        }
    });

    // Cerrar modal
    if (closeBtn) {
        closeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            closeModal();
        });
    }

    // Botón de comparar estadísticas
    if (compareBtn) {
        compareBtn.addEventListener('click', () => {
            if (compareSection.hidden) {
                loadComparison();
            } else {
                compareSection.hidden = true;
            }
        });
    }

    // Botón de registrar partido
    if (registerMatchBtn) {
        registerMatchBtn.addEventListener('click', () => {
            closeModal();
            const registerBtn = document.getElementById('match-register');
            if (registerBtn) {
                registerBtn.click();
            }
        });
    }
})();
