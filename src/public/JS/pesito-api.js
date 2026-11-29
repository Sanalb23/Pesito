(function () {
    window.pesitoEscapeHtml = function (value) {
        const div = document.createElement('div');
        div.textContent = value ?? '';
        return div.innerHTML;
    };

    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    
    const API_BASE = 'https://pesito-ejyz.onrender.com';

    function handleUnauthorized(status) {
        if (status === 401 || status === 403) {
            window.location.href = 'index.html';
        }
    }

    async function request(endpoint, options = {}) {
        // En local usamos la ruta tal cual (ej: /users/me, /friends), 
        // si en Render necesitás /api, podés ajustarlo acá si hace falta.
        const formattedEndpoint = endpoint;

        const config = {
            credentials: 'include',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
            config.body = JSON.stringify(config.body);
        }

        const response = await fetch(`${API_BASE}${formattedEndpoint}`, config);
        
        const contentType = response.headers.get('content-type');
        let result = {};
        if (contentType && contentType.includes('application/json')) {
            result = await response.json();
        }

        if (!response.ok) {
            handleUnauthorized(response.status);
            const error = new Error(result.message || `Error del servidor (${response.status})`);
            error.status = response.status;
            throw error;
        }

        return result.data !== undefined ? result.data : result;
    }

    const auth = {
        logout: () => request('/auth/logout', { method: 'POST' })
    };

    const session = {
        getCurrentUser: () => request('/users/me')
    };

    const users = {
        search: (query) => request(`/users/search?query=${encodeURIComponent(query)}`),
        getUserById: (userId) => request(`/users/${userId}`),
        getMyStats: () => request('/users/me/stats'),
        getUserStats: (userId) => request(`/users/${userId}/stats`),
        getMyMatches: () => request('/users/me/matches'),
        updateAccount: (data) => request('/users/me', { method: 'PATCH', body: data }),
        changePassword: (data) => request('/users/me/change-password', { method: 'PATCH', body: data }),
        updateProfileTeam: (teamId) => request('/users/me/team', { method: 'PATCH', body: { teamId } }),
        deleteAccount: () => request('/users/me', { method: 'DELETE' })
    };

    const friends = {
        getFriends: () => request('/friends'),
        sendFriendRequest: (userId) => request(`/friends/${userId}`, { method: 'POST' }),
        acceptFriendRequest: (userId) => request(`/friends/${userId}`, { method: 'PATCH' }),
        rejectFriendRequest: (userId) => request(`/friends/${userId}`, { method: 'DELETE' }),
        deleteFriend: (userId) => request(`/friends/${userId}`, { method: 'DELETE' }),
        getFriendshipStatus: (userId) => request(`/friends/${userId}`)
    };

    const games = {
        getGames: () => request('/games'),
        getLeaguesByGame: (gameId) => request(`/games/${gameId}/leagues`),
        getTeamsOfGame: async (gameId) => {
            const leagues = await games.getLeaguesByGame(gameId);
            const groups = [];
            for (const league of leagues) {
                const teams = await request(`/games/${gameId}/leagues/${league.id}/teams`);
                if (teams && teams.length > 0) {
                    groups.push({ leagueName: league.name, teams });
                }
            }
            return groups;
        },
        getTeamsByLeagueAndGame: (gameId, leagueId) => request(`/games/${gameId}/leagues/${leagueId}/teams`)
    };

    const matches = {
        getMyMatches: () => request('/users/me/matches'),
        getMatchesByUserId: (userId) => request(`/users/${userId}/matches`),
        getMatchDetails: (matchIds) => {
            return Promise.all(matchIds.map(id => request(`/matches/${id}`)));
        },
        confirmMatch: (matchId, senderId) => request(`/matches/${matchId}/confirm`, {
            method: 'PATCH',
            body: { senderId }
        }),
        createMatch: (matchData) => {
            const stats = matchData.stats || {};
            const payload = {
                homeUserId: matchData.home_user_id !== undefined ? matchData.home_user_id : (matchData.homeUserId ?? null),
                awayUserId: matchData.away_user_id !== undefined ? matchData.away_user_id : (matchData.awayUserId ?? null),
                homeTeamId: matchData.home_team_game_id !== undefined ? matchData.home_team_game_id : (matchData.homeTeamId ?? null),
                awayTeamId: matchData.away_team_game_id !== undefined ? matchData.away_team_game_id : (matchData.awayTeamId ?? null),
                homeGoals: matchData.home_goals !== undefined ? matchData.home_goals : (matchData.homeGoals ?? 0),
                awayGoals: matchData.away_goals !== undefined ? matchData.away_goals : (matchData.awayGoals ?? 0),
                stats: {
                    homePossession: stats.home_possession ?? stats.homePossession ?? null,
                    awayPossession: stats.away_possession ?? stats.awayPossession ?? null,
                    homeShots: stats.home_shots ?? stats.homeShots ?? null,
                    awayShots: stats.away_shots ?? stats.awayShots ?? null,
                    homeShotsOnTarget: stats.home_shots_on_target ?? stats.homeShotsOnTarget ?? null,
                    awayShotsOnTarget: stats.away_shots_on_target ?? stats.awayShotsOnTarget ?? null,
                    homePenalties: stats.home_penalties ?? stats.homePenalties ?? null,
                    awayPenalties: stats.away_penalties ?? stats.awayPenalties ?? null,
                    homeFreeKicks: stats.home_free_kicks ?? stats.homeFreeKicks ?? null,
                    awayFreeKicks: stats.away_free_kicks ?? stats.awayFreeKicks ?? null,
                    homeCornerKicks: stats.home_corners ?? stats.homeCornerKicks ?? null,
                    awayCornerKicks: stats.away_corners ?? stats.awayCornerKicks ?? null,
                    homeOffsides: stats.home_offsides ?? stats.homeOffsides ?? null,
                    awayOffsides: stats.away_offsides ?? stats.awayOffsides ?? null,
                    homeFouls: stats.home_fouls ?? stats.homeFouls ?? null,
                    awayFouls: stats.away_fouls ?? stats.awayFouls ?? null,
                    homeYellowCards: stats.home_yellow_cards ?? stats.homeYellowCards ?? null,
                    awayYellowCards: stats.away_yellow_cards ?? stats.awayYellowCards ?? null,
                    homeRedCards: stats.home_red_cards ?? stats.homeRedCards ?? null,
                    awayRedCards: stats.away_red_cards ?? stats.awayRedCards ?? null
                }
            };
            return request('/matches', { method: 'POST', body: payload });
        },
        analyzePhoto: async (photoFile, gameId) => {
            const formData = new FormData();
            formData.append('photo', photoFile);
            formData.append('gameId', String(gameId));

            const response = await fetch(`${API_BASE}/matches/detect-stats`, {
                method: 'POST',
                credentials: 'include',
                body: formData
            });

            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                const baseMessage = result.message || `Error del servidor (${response.status})`;
                const error = new Error(result.detail ? `${baseMessage} [${result.detail}]` : baseMessage);
                error.status = response.status;
                error.code = result.error || 'HTTP_ERROR';
                throw error;
            }

            const data = result.data || {};
            const rawStats = data.stats || {};

            return {
                home_team: (data.detectedTeams && (data.detectedTeams.home?.matchedName || data.detectedTeams.home?.detected)) || data.homeTeam || '',
                away_team: (data.detectedTeams && (data.detectedTeams.away?.matchedName || data.detectedTeams.away?.detected)) || data.awayTeam || '',
                home_goals: data.homeGoals !== undefined ? data.homeGoals : null,
                away_goals: data.awayGoals !== undefined ? data.awayGoals : null,
                stats: {
                    home: {
                        shots: rawStats.homeShots ?? rawStats.shots?.home ?? null,
                        shots_on_target: rawStats.homeShotsOnTarget ?? rawStats.shots_on_target?.home ?? null,
                        penalties: rawStats.homePenalties ?? rawStats.penalties?.home ?? null,
                        free_kicks: rawStats.homeFreeKicks ?? rawStats.free_kicks?.home ?? null,
                        corners: rawStats.homeCornerKicks ?? rawStats.corners?.home ?? null,
                        fouls: rawStats.homeFouls ?? rawStats.fouls?.home ?? null,
                        offsides: rawStats.homeOffsides ?? rawStats.offsides?.home ?? null,
                        yellow_cards: rawStats.homeYellowCards ?? rawStats.yellow_cards?.home ?? null,
                        red_cards: rawStats.homeRedCards ?? rawStats.red_cards?.home ?? null,
                        possession: rawStats.homePossession ?? rawStats.possession?.home ?? null
                    },
                    away: {
                        shots: rawStats.awayShots ?? rawStats.shots?.away ?? null,
                        shots_on_target: rawStats.awayShotsOnTarget ?? rawStats.shots_on_target?.away ?? null,
                        penalties: rawStats.awayPenalties ?? rawStats.penalties?.away ?? null,
                        free_kicks: rawStats.awayFreeKicks ?? rawStats.free_kicks?.away ?? null,
                        corners: rawStats.awayCornerKicks ?? rawStats.corners?.away ?? null,
                        fouls: rawStats.awayFouls ?? rawStats.fouls?.away ?? null,
                        offsides: rawStats.awayOffsides ?? rawStats.offsides?.away ?? null,
                        yellow_cards: rawStats.awayYellowCards ?? rawStats.yellow_cards?.away ?? null,
                        red_cards: rawStats.awayRedCards ?? rawStats.red_cards?.away ?? null,
                        possession: rawStats.awayPossession ?? rawStats.possession?.away ?? null
                    }
                },
                raw: data
            };
        }
    };

    const notifications = {
        getNotifications: () => request('/notifications'),
        markAsRead: (notificationId) => request(`/notifications/${notificationId}`, { method: 'PATCH' }),
        markAllAsRead: () => request('/notifications/all', { method: 'PATCH' }),
        deleteNotification: (notificationId) => request(`/notifications/${notificationId}`, { method: 'DELETE' })
    };

    window.pesitoApi = {
        auth,
        session,
        users,
        friends,
        games,
        matches,
        notifications
    };
})();