(function () {
    const api = window.pesitoApi;

    const state = {
        userData: null,
        isLoading: false
    };

    function showLoading() {
        document.querySelector('#ma-loading').hidden = false;
        document.querySelector('#ma-error').hidden = true;
        document.querySelector('#ma-dashboard').hidden = true;
    }

    function showError(message) {
        document.querySelector('#ma-loading').hidden = true;
        document.querySelector('#ma-error').hidden = false;
        document.querySelector('#ma-dashboard').hidden = true;
        document.querySelector('#ma-error-message').textContent = message;
    }

    function showDashboard() {
        document.querySelector('#ma-loading').hidden = true;
        document.querySelector('#ma-error').hidden = true;
        document.querySelector('#ma-dashboard').hidden = false;
    }

    function formatDate(dateString) {
        const date = new Date(dateString);
        const options = { year: 'numeric', month: 'long' };
        return date.toLocaleDateString('es-ES', options);
    }

    function populateAccountData(userData) {
        const data = userData?.data || userData?.user || userData || {};
        const elements = document.querySelectorAll('.ma-profile-info [data-field]');
        elements.forEach(element => {
            const field = element.getAttribute('data-field');
            if (field === 'joined') {
                const joinedValue = data.joined || data.created_at || data.createdAt;
                if (joinedValue) {
                    element.textContent = `Miembro desde: ${formatDate(joinedValue)}`;
                }
            } else if (data[field] !== undefined && data[field] !== null) {
                element.textContent = data[field];
            }
        });
    }

    function populateQuickStats(statsData, friendsCount) {
        const stats = statsData?.stats || {};
        const values = {
            total_matches: stats.matches_played ?? 0,
            total_friends: friendsCount ?? 0,
            total_wins: stats.wins ?? 0
        };

        document.querySelectorAll('.ma-quick-stats [data-field]').forEach(element => {
            const field = element.getAttribute('data-field');
            if (field === 'level') {
                const calc = window.pesitoStatsCalc;
                const xp = Number(statsData?.user?.total_xp ?? 0);
                element.textContent = calc ? calc.getLevelProgress(xp).level : 1;
            } else if (values[field] !== undefined) {
                element.textContent = values[field];
            }
        });
    }

    async function loadAccountData() {
        if (state.isLoading) return;
        state.isLoading = true;
        showLoading();

        try {
            const [userData, statsData, friends] = await Promise.all([
                api.session.getCurrentUser(),
                api.users.getMyStats().catch(() => null),
                api.friends.getFriends().catch(() => [])
            ]);
            state.userData = userData;
            populateAccountData(userData);
            populateQuickStats(statsData, Array.isArray(friends) ? friends.length : 0);
            showDashboard();
        } catch (error) {
            showError("Error al cargar datos de cuenta: " + error.message);
        } finally {
            state.isLoading = false;
        }
    }

    async function handlePasswordChange(event) {
        event.preventDefault();

        const currentPassword = document.querySelector('#ma-current-password').value;
        const newPassword = document.querySelector('#ma-new-password').value;
        const confirmPassword = document.querySelector('#ma-confirm-password').value;

        if (!currentPassword || !newPassword || !confirmPassword) {
            alert('Completa todos los campos para continuar.');
            return;
        }

        if (newPassword !== confirmPassword) {
            alert('Las contraseñas nuevas no coinciden.');
            return;
        }

        try {
            const response = await fetch(`${base_url}/users/me/change-password`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    currentPassword: currentPassword,
                    newPassword: newPassword
                }),
                credentials: 'include'
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                throw new Error(data?.message || `Error del servidor (${response.status})`);
            }


            alert('Contraseña actualizada correctamente.');
            document.querySelector('#ma-password-form').reset();
        } catch (error) {
            console.error(error);
            const isSystemError = !error.status || error.status >= 500;
            const fallback = error.message || 'No se pudo cambiar la contraseña.';
            alert(isSystemError ? `Error: ${error.message || fallback}` : (error.message || fallback));
        }
    }

    async function handleDeleteAccount() {
        const confirmed = confirm('¿Estás seguro de que quieres eliminar tu cuenta? Esta acción no se puede deshacer y borrará todos tus datos permanentemente.');

        if (confirmed) {
            const doubleConfirmed = confirm('Esta es tu última oportunidad. ¿Realmente quieres eliminar tu cuenta?');

            if (doubleConfirmed) {
                try {
                    const response = await fetch(`${base_url}/users/me`, {
                        method: 'DELETE',
                        credentials: 'include'
                    });

                    const data = await response.json().catch(() => null);

                    if (!response.ok) {
                        throw new Error(data?.message || `Error del servidor (${response.status})`);
                    }

                    alert('Cuenta eliminada correctamente.');
                    window.location.href = '/index.html';
                } catch (error) {
                    console.error(error);
                    alert(error.message || 'No se pudo eliminar la cuenta.');
                }
            }
        }
    }

    document.querySelectorAll('#my-account, #my-account-mobile').forEach((button) => {
        if (button) {
            button.addEventListener('click', (event) => {
                event.preventDefault();
                loadAccountData();
            });
        }
    });

    const passwordForm = document.querySelector('#ma-password-form');
    if (passwordForm) {
        passwordForm.addEventListener('submit', handlePasswordChange);
    }

    const editProfileBtn = document.querySelector('#ma-edit-profile');
    const editProfileBackdrop = document.querySelector('#edit-profile-backdrop');
    const closeEditProfileBtn = document.querySelector('#close-edit-profile');
    const editProfileForm = document.querySelector('#ep-form');
    const epNicknameInput = document.querySelector('#ep-nickname');
    const epEmailInput = document.querySelector('#ep-email');
    const epError = document.querySelector('#ep-error');
    const epSubmitBtn = document.querySelector('#ep-submit');

    function openEditProfile() {
        const data = state.userData?.data || state.userData?.user || state.userData || {};
        epNicknameInput.value = data.nickname || '';
        epEmailInput.value = data.email || '';
        epError.hidden = true;
        editProfileBackdrop.classList.remove('hidden');
        epNicknameInput.focus();
    }

    function closeEditProfile() {
        editProfileBackdrop.classList.add('hidden');
        editProfileForm.reset();
        epError.hidden = true;
    }

    function showEditProfileError(message) {
        epError.hidden = false;
        epError.textContent = message;
    }

    async function handleEditProfileSubmit(event) {
        event.preventDefault();

        const nickname = epNicknameInput.value.trim();
        const email = epEmailInput.value.trim();

        if (!nickname) {
            showEditProfileError('El nombre de usuario no puede estar vacío.');
            return;
        }
        if (/\s/.test(nickname)) {
            showEditProfileError('El nombre de usuario no puede contener espacios.');
            return;
        }
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showEditProfileError('Ingresá un email válido.');
            return;
        }

        epSubmitBtn.disabled = true;
        epSubmitBtn.textContent = 'Guardando...';
        epError.hidden = true;

        try {
            await api.users.updateAccount({ nickname, email });
            alert('Perfil actualizado correctamente.');
            closeEditProfile();
            await loadAccountData();
        } catch (error) {
            console.error('Error al actualizar perfil:', error);
            showEditProfileError(error.message || 'No se pudo actualizar el perfil. Intentá de nuevo.');
        } finally {
            epSubmitBtn.disabled = false;
            epSubmitBtn.textContent = 'Guardar cambios';
        }
    }

    if (editProfileBtn) {
        editProfileBtn.addEventListener('click', openEditProfile);
    }
    if (closeEditProfileBtn) {
        closeEditProfileBtn.addEventListener('click', closeEditProfile);
    }
    if (editProfileBackdrop) {
        editProfileBackdrop.addEventListener('click', (event) => {
            if (event.target === editProfileBackdrop) {
                closeEditProfile();
            }
        });
    }
    if (editProfileForm) {
        editProfileForm.addEventListener('submit', handleEditProfileSubmit);
    }

    const deleteAccountButton = document.querySelector('#ma-delete-account');
    if (deleteAccountButton) {
        deleteAccountButton.addEventListener('click', handleDeleteAccount);
    }

    const retryButton = document.querySelector('#ma-retry-button');
    if (retryButton) {
        retryButton.addEventListener('click', loadAccountData);
    }
})();
