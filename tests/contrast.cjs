// Text that carries a state or a hint reaches 4.5:1 on the background really drawn behind it, in both themes.
const assert = require('node:assert/strict');

module.exports = async function checkContrast(browser, origin) {
    const failures = [];
    await Promise.all(['light', 'dark'].map(async theme => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
        page.setDefaultTimeout(8000);
        await page.context().addCookies([
            { name: '.AspNetCore.Culture', value: encodeURIComponent('c=fr|uic=fr'), url: origin },
            { name: 'preview-theme', value: theme, url: origin }
        ]);
        await page.goto(origin + '/interactions');
        await page.getByRole('heading', { level: 1 }).waitFor();
        await page.waitForFunction(() => document.activeElement !== document.body);

        const check = async (name, text, pseudo = null, least = 4.5) => {
            await text.scrollIntoViewIfNeeded();
            await page.waitForTimeout(250);
            const color = await text.evaluate((el, pseudo) => {
                const style = getComputedStyle(el, pseudo);
                const values = [style.color, style.opacity];
                // A transition would leave part of the text in the picture of its background.
                el.style.transition = 'none';
                el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
                return values;
            }, pseudo);
            const image = (await text.screenshot()).toString('base64');
            await text.evaluate(el => {
                el.style.removeProperty('-webkit-text-fill-color');
                el.style.transition = '';
            });
            const ratio = await page.evaluate(async ([[color, opacity], image]) => {
                const picture = new Image();
                picture.src = 'data:image/png;base64,' + image;
                await picture.decode();
                const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d', { willReadFrequently: true });
                canvas.drawImage(picture, 0, 0);
                const at = () => [...canvas.getImageData(picture.width >> 1, picture.height >> 1, 1, 1).data];
                const background = at();
                canvas.globalAlpha = Number(opacity);
                canvas.fillStyle = color;
                canvas.fillRect(0, 0, picture.width, picture.height);
                const light = ([r, g, b]) => [r, g, b].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
                    .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], .05);
                const [a, b] = [light(background), light(at())];
                return Math.max(a, b) / Math.min(a, b);
            }, [color, image]);
            if (ratio < least) failures.push(`${theme}, ${name}: ${ratio.toFixed(2)}`);
        };

        const booking = page.locator('.table-booking');
        await booking.getByRole('switch', { name: 'Simuler un échec' }).press('Space');
        await booking.locator('.motion-morph-button').first().click();
        await booking.locator('.motion-morph-button[data-state=error]').first().waitFor();
        await check('failed action', booking.locator('.motion-morph-button[data-state=error]').first());
        await check('alert', page.getByText('Les livraisons sont suspendues').first());
        await check('badge', page.locator('.notification-bell .mud-badge').first());
        await check('placeholder', page.getByPlaceholder('Rechercher un projet'), '::placeholder');
        await check('trend', page.getByText('8 de plus qu’hier').first());
        for (const name of ['Courbe', 'Barres']) await check(name, page.locator('.bike-views').getByRole('button', { name, exact: true }));

        const pro = page.locator('.interaction-sample').filter({ has: page.getByRole('heading', { name: 'Bouton Passer à Pro' }) });
        await pro.getByRole('button', { name: 'Code', exact: true }).click();
        await pro.locator('textarea').fill('<GetProButton Disabled="true">Passer à Pro</GetProButton>');
        await pro.locator('.motion-pro:disabled').waitFor();
        await check('disabled Pro button', pro.locator('.motion-pro-text'), null, 3);
        await page.close();
    }));
    assert.deepEqual(failures, []);
    console.log('Contraste : échec, alerte, badge, texte indicatif, tendance, onglets et bouton désactivé');
};
