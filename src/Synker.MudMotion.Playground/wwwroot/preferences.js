window.previewPreferences = {
    isDark: () => !document.cookie.split('; ').includes('preview-theme=light'),
    setDark: dark => {
        document.cookie = `preview-theme=${dark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax`;
    },
    setLanguage: language => {
        const culture = encodeURIComponent(`c=${language}|uic=${language}`);
        document.cookie = `.AspNetCore.Culture=${culture}; Path=/; Max-Age=31536000; SameSite=Lax`;
    }
};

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
