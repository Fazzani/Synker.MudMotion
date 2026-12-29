window.previewPreferences = {
    setDark: dark => {
        document.cookie = `preview-theme=${dark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax`;
    },
    setLanguage: language => {
        const culture = encodeURIComponent(`c=${language}|uic=${language}`);
        document.cookie = `.AspNetCore.Culture=${culture}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }
};

// Blazor drives the connection dialog by its id. Its own one only speaks English.
const connection = document.getElementById('components-reconnect-modal');
connection.addEventListener('components-reconnect-state-changed', ({ detail: { state } }) => {
    if (state === 'hide') return connection.close();
    connection.dataset.state = state === 'failed' ? 'failed' : ['rejected', 'resume-failed'].includes(state) ? 'lost' : 'retrying';
    if (!connection.open) connection.showModal();
});
connection.addEventListener('cancel', event => event.preventDefault());
connection.querySelector('button').addEventListener('click', async () => {
    if (connection.dataset.state !== 'failed') return location.reload();
    connection.dataset.state = 'retrying';
    // false: the server answered, but the session is gone.
    try { if (!await Blazor.reconnect()) location.reload(); } catch { connection.dataset.state = 'failed'; }
});

// Blazor handles in-page links and only scrolls. Move the focus as well, as the browser does.
document.addEventListener('click', event => {
    const link = event.target.closest('a[href*="#"]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || link.pathname !== location.pathname) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    if (target.tabIndex < 0) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView();
});
