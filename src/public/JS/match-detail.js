(function () {
    const api = window.pesitoApi;
    const escapeHtml = window.pesitoEscapeHtml;

    const backdrop = document.querySelector('#match-detail-backdrop');
    const mdBody = document.querySelector('#md-body');
    const closeBtn = document.querySelector('#close-match-detail');

    let possessionChart = null;
    let comparisonChart = null;
    let currentUserId = null;
    let currentUserNickname = '';
    let usersResolved = false;

    const RESULT_STYLES = {
        win: { letter: 'G', title: 'Victoria', className: 'win', color: 'rgb(76, 175, 80)' },
        draw: { letter: 'E', title: 'Empate', className: 'draw', color: 'rgb(150, 150, 148)' },
        loss: { letter: 'P', title: 'Derrota', className: 'loss', color: 'rgb(229, 83, 83)' }
    };

    function normalizeId(value) {
        if (value === null || value === undefined || value === '') return null;
        const num = Number(value);
        return Number.isNaN(num) ? null : num;
    }

    function getUserSide(match) {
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

    async function resolveCurrentUser() {
        if (usersResolved) return;
        usersResolved = true;
        try {
            const user = await api.session.getCurrentUser();
            currentUserId = normalizeId(user?.id ?? user?.user?.id ?? null);
            currentUserNickname = user?.nickname ?? user?.user?.nickname ?? '';
        } catch (error) {
            console.error('No se pudo resolver el usuario actual:', error);
        }
    }

    function formatDate(dateString) {
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return 'Fecha desconocida';
        return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function destroyCharts() {
        if (possessionChart) {
            possessionChart.destroy();
            possessionChart = null;
        }
        if (comparisonChart) {
            comparisonChart.destroy();
            comparisonChart = null;
        }
    }

    function closeDetail() {
        destroyCharts();
        backdrop.classList.add('hidden');
        mdBody.innerHTML = '';
    }

    function renderMatchDetail(match) {
        const side = getUserSide(match);
        const isHome = side === 'home';

        const homeGoals = Number(match.home_goals ?? 0);
        const awayGoals = Number(match.away_goals ?? 0);
        const myGoals = isHome ? homeGoals : awayGoals;
        const rivalGoals = isHome ? awayGoals : homeGoals;
        const result = myGoals > rivalGoals ? 'win' : myGoals < rivalGoals ? 'loss' : 'draw';
        const style = RESULT_STYLES[result];

        const homeNick = escapeHtml(match.home_user_nickname || 'Invitado');
        const awayNick = escapeHtml(match.away_user_nickname || 'Invitado');

        const homePlayerName = isHome ? 'Tú' : homeNick;
        const awayPlayerName = !isHome ? 'Tú' : awayNick;
        const homeTeamName = escapeHtml(match.home_team_name || 'Local');
        const awayTeamName = escapeHtml(match.away_team_name || 'Visitante');

        const homeInitial = String(homeNick || '?').charAt(0).toUpperCase();
        const awayInitial = String(awayNick || '?').charAt(0).toUpperCase();

        const formattedDate = formatDate(match.date);
        const gameName = escapeHtml(match.game_name || 'Partido');
        const homeScore = Number.isFinite(match.home_goals) ? match.home_goals : '–';
        const awayScore = Number.isFinite(match.away_goals) ? match.away_goals : '–';

        const stats = match.stats || {};

        const metricRows = [
            { label: 'Posesión', home: stats.home_possession, away: stats.away_possession, unit: '%' },
            { label: 'Tiros', home: stats.home_shots, away: stats.away_shots, unit: '' },
            { label: 'Tiros al portal', home: stats.home_shots_on_target, away: stats.away_shots_on_target, unit: '' },
            { label: 'Saques de esquina', home: stats.home_corner_kicks, away: stats.home_corner_kicks, unit: '' },
            { label: 'Faltas', home: stats.home_fouls, away: stats.home_fouls, unit: '' },
            { label: 'Tiros libres', home: stats.home_free_kicks, away: stats.home_free_kicks, unit: '' },
            { label: 'Fuera de juego', home: stats.home_offsides, away: stats.home_offsides, unit: '' },
            { label: 'Tarjetas amarillas', home: stats.home_yellow_cards, away: stats.home_yellow_cards, unit: '' },
            { label: 'Tarjetas rojas', home: stats.home_red_cards, away: stats.away_red_cards, unit: '' }
        ];

        const rowsHtml = metricRows
            .filter(row => row.home != null || row.away != null)
            .map(row => {
                const homeValue = row.home != null ? row.home + row.unit : '—';
                const awayValue = row.away != null ? row.away + row.unit : '—';
                return `
                    <tr>
                        <td class="md-stat-label">${escapeHtml(row.label)}</td>
                        <td class="md-stat-value ${isHome ? 'md-stat-mine' : ''}">${escapeHtml(homeValue)}</td>
                        <td class="md-stat-value ${!isHome ? 'md-stat-mine' : ''}">${escapeHtml(awayValue)}</td>
                    </tr>`;
            }).join('');

        const hasStats = rowsHtml.length > 0;

        const hasPossession = stats.home_possession != null && stats.away_possession != null;

        const comparisonMetrics = [
            { label: 'Tiros', home: stats.home_shots, away: stats.away_shots },
            { label: 'Tiros al portal', home: stats.home_shots_on_target, away: stats.away_shots_on_target },
            { label: 'Saques de esquina', home: stats.home_corner_kicks, away: stats.away_corner_kicks },
            { label: 'Faltas', home: stats.home_fouls, away: stats.away_fouls },
            { label: 'Tiros libres', home: stats.home_free_kicks, away: stats.home_free_kicks },
            { label: 'Fuera de juego', home: stats.home_offsides, away: stats.away_offsides },
            { label: 'Amarillas', home: stats.home_yellow_cards, away: stats.away_yellow_cards },
            { label: 'Rojas', home: stats.home_red_cards, away: stats.away_red_cards }
        ];
        const chartRows = comparisonMetrics.filter(row => row.home != null || row.away != null);
        const hasComparison = chartRows.length > 0;

        mdBody.innerHTML = `
            <section class="md-card">
                <div class="md-match-card">
                    <div class="md-result-badge ${style.className}" title="${style.title}">${style.title}</div>
                    <div class="md-match-grid">
                        <div class="md-match-side">
                            <div class="md-avatar">${homeInitial}</div>
                            <div class="md-team-name">${homeTeamName}</div>
                            <div class="md-player-tag">${homePlayerName}</div>
                        </div>
                        <div class="md-score-center">
                            <strong class="md-score-home">${homeScore}</strong>
                            <span class="md-score-sep">-</span>
                            <strong class="md-score-away">${awayScore}</strong>
                        </div>
                        <div class="md-match-side md-match-side-away">
                            <div class="md-avatar">${awayInitial}</div>
                            <div class="md-team-name">${awayTeamName}</div>
                            <div class="md-player-tag">${awayPlayerName}</div>
                        </div>
                    </div>
                    <div class="md-match-meta">
                        <span><i class="ph ph-game-controller"></i> ${gameName}</span>
                        <span><i class="ph ph-calendar-blank"></i> ${formattedDate}</span>
                    </div>
                </div>
            </section>

            <section class="md-card md-stats-section">
                <h3 class="md-section-title">Estadísticas del partido</h3>
                <div class="md-charts" ${!hasPossession && !hasComparison ? 'hidden' : ''}>
                    ${hasPossession
                ? `
                        <div class="md-chart-card">
                            <h4 class="md-chart-title">Posesión</h4>
                            <div class="md-chart-wrap">
                                <canvas id="md-possession-chart" aria-label="Posesión"></canvas>
                            </div>
                        </div>
                        `
                : ''
            }
                    ${hasComparison
                ? `
                        <div class="md-chart-card">
                            <h4 class="md-chart-title">Comparativa de estadísticas</h4>
                            <div class="md-chart-wrap">
                                <canvas id="md-comparison-chart" aria-label="Comparativa de estadísticas"></canvas>
                            </div>
                        </div>
                        `
                : ''
            }
                    ${!hasPossession && !hasComparison
                ? '<p class="md-stats-empty">No hay estadísticas registradas para este partido.</p>'
                : ''
            }
                </div>
                ${hasStats
                ? `
                        <table class="md-stats-table">
                            <thead>
                                <tr>
                                    <th>Estadísticas</th>
                                    <th>Local</th>
                                    <th>Visitante</th>
                                </tr>
                            </thead>
                            <tbody id="md-stats-table-body">
                                ${rowsHtml}
                            </tbody>
                        </table>
                    `
                : '<p class="md-stats-empty">No hay estadísticas registradas para este partido.</p>'}
            </section>
        `;

        initCharts(match, homeTeamName, awayTeamName);
    }

    function initCharts(match, homeLabel, awayLabel) {
        const stats = match.stats || {};

        const possessionCanvas = document.querySelector('#md-possession-chart');
        const possessionEmpty = document.querySelector('#md-possession-empty');
        const homePossession = stats.home_possession;
        const awayPossession = stats.away_possession;

        if (possessionCanvas) {
            if (homePossession != null && awayPossession != null) {
                if (possessionEmpty) possessionEmpty.hidden = true;
                possessionCanvas.hidden = false;
                possessionChart = new Chart(possessionCanvas, {
                    type: 'doughnut',
                    data: {
                        labels: [homeLabel, awayLabel],
                        datasets: [{
                            data: [homePossession, awayPossession],
                            backgroundColor: ['rgb(255, 235, 59)', 'rgba(185, 185, 185, 0.35)'],
                            borderWidth: 0
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '72%',
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { color: 'white', font: { family: 'Montserrat', size: 12 } }
                            },
                            tooltip: {
                                callbacks: {
                                    label: ctx => ctx.label + ': ' + ctx.parsed + '%'
                                }
                            }
                        }
                    }
                });
            } else {
                if (possessionEmpty) possessionEmpty.hidden = false;
                possessionCanvas.hidden = true;
            }
        }

        const chartMetrics = [
            { label: 'Tiros', home: stats.home_shots, away: stats.away_shots },
            { label: 'Tiros al portal', home: stats.home_shots_on_target, away: stats.away_shots_on_target },
            { label: 'Saques de esquina', home: stats.home_corner_kicks, away: stats.home_corner_kicks },
            { label: 'Faltas', home: stats.home_fouls, away: stats.home_fouls },
            { label: 'Tiros libres', home: stats.home_free_kicks, away: stats.home_free_kicks },
            { label: 'Fuera de juego', home: stats.home_offsides, away: stats.home_offsides },
            { label: 'Amarillas', home: stats.home_yellow_cards, away: stats.home_yellow_cards },
            { label: 'Rojas', home: stats.home_red_cards, away: stats.away_red_cards }
        ];
        const chartRows = chartMetrics.filter(row => row.home != null || row.away != null);

        const comparisonCanvas = document.querySelector('#md-comparison-chart');
        const comparisonEmpty = document.querySelector('#md-comparison-empty');

        if (comparisonCanvas) {
            if (chartRows.length > 0) {
                if (comparisonEmpty) comparisonEmpty.hidden = true;
                comparisonCanvas.hidden = false;
                comparisonChart = new Chart(comparisonCanvas, {
                    type: 'bar',
                    data: {
                        labels: chartRows.map(row => row.label),
                        datasets: [
                            {
                                label: homeLabel,
                                data: chartRows.map(row => row.home ?? null),
                                backgroundColor: 'rgb(255, 235, 59)'
                            },
                            {
                                label: awayLabel,
                                data: chartRows.map(row => row.away ?? null),
                                backgroundColor: 'rgba(100, 160, 255, 0.85)'
                            }
                        ]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        indexAxis: 'y',
                        plugins: {
                            legend: {
                                position: 'top',
                                labels: { color: 'white', font: { family: 'Montserrat', size: 12 } }
                            }
                        },
                        scales: {
                            x: {
                                beginAtZero: true,
                                ticks: { color: 'white', font: { family: 'Montserrat', size: 11 } },
                                grid: { color: 'rgba(255, 255, 255, 0.05)' }
                            },
                            y: {
                                ticks: { color: 'white', font: { family: 'Montserrat', size: 11 } },
                                grid: { color: 'rgba(255, 255, 255, 0.05)' }
                            }
                        }
                    }
                });
            } else {
                if (comparisonEmpty) comparisonEmpty.hidden = false;
                comparisonCanvas.hidden = true;
            }
        }
    }

    async function openMatchDetail(matchId) {
        const id = Number(matchId);
        if (!id) return;

        backdrop.classList.remove('hidden');
        destroyCharts();
        mdBody.innerHTML = `
        <section class="md-card md-card-center">
            <div class="md-spinner"></div>
            <h2>Cargando partido...</h2>
        </section>`;

        await resolveCurrentUser();

        try {
            const [match] = await api.matches.getMatchDetails([id]);
            if (!match) throw new Error('Partido no encontrado');
            renderMatchDetail(match);
        } catch (error) {
            console.error('Error al cargar el detalle del partido:', error);
            mdBody.innerHTML = `
            <section class="md-card md-card-center">
                <i class="ph ph-warning-circle md-error-icon"></i>
                <h2>No se pudo cargar el partido</h2>
                <p>${escapeHtml(error.message || 'Inténtalo de nuevo.')}</p>
                <button type="button" class="analize-button" id="md-retry">Reintentar</button>
            </section>`;
            const retryBtn = document.querySelector('#md-retry');
            if (retryBtn) {
                retryBtn.addEventListener('click', () => openMatchDetail(id));
            }
        }
    }

    closeBtn.addEventListener('click', (event) => {
        event.preventDefault();
        closeDetail();
    });

    backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) closeDetail();
    });

    window.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeDetail();
    });

    document.addEventListener('click', (event) => {
        const item = event.target.closest(
            '.mm-match[data-match-id], .us-match[data-match-id], .nt-item[data-match-id]'
        );
        if (!item) return;
        if (event.target.closest('button, .nt-actions')) return;

        const matchId = item.getAttribute('data-match-id');
        if (matchId) openMatchDetail(matchId);
    });
})();