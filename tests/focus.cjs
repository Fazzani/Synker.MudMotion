// Keyboard focus: visible on each kind of control, kept when a control changes, moved by in-page links. Forced colors too.
const assert = require('node:assert/strict');

module.exports = async function checkFocus(browser, origin) {
    const failures = [];
    const open = async (path, options = {}) => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...options });
        page.setDefaultTimeout(8000);
        await page.context().addCookies([
            { name: '.AspNetCore.Culture', value: encodeURIComponent('c=fr|uic=fr'), url: origin },
            { name: 'preview-theme', value: options.theme ?? 'dark', url: origin }
        ]);
        await page.goto(origin + path);
        await page.getByRole('heading', { level: 1 }).waitFor();
        await page.waitForFunction(() => document.activeElement !== document.body);
        return page;
    };
    const check = async (name, path, run, options) => {
        const page = await open(path, options);
        try { await run(page); } catch (error) { failures.push(`${name}: ${error.message}`); } finally { await page.close(); }
    };
    const focused = (page, message) => page.evaluate(() => document.activeElement === document.body)
        .then(lost => assert.equal(lost, false, message + ': the focus fell back to the page'));
    const hasFocus = locator => locator.evaluate(el => el === document.activeElement);

    // Pixels of a region that stand out by 3:1, from a second capture or from its own corner.
    const shot = async (locator, margin = 0) => {
        const box = await locator.boundingBox();
        return (await locator.page().screenshot({ clip: { x: box.x - margin, y: box.y - margin,
            width: box.width + 2 * margin, height: box.height + 2 * margin } })).toString('base64');
    };
    const contrast = (page, first, second) => page.evaluate(async images => {
        const [a, b] = await Promise.all(images.filter(Boolean).map(async data => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + data;
            await image.decode();
            const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d');
            canvas.drawImage(image, 0, 0);
            return canvas.getImageData(0, 0, image.width, image.height).data;
        }));
        const linear = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
        const light = (d, i) => .2126 * linear(d[i]) + .7152 * linear(d[i + 1]) + .0722 * linear(d[i + 2]) + .05;
        let count = 0;
        for (let i = 0; i < a.length; i += 4) {
            const [x, y] = [light(a, i), b ? light(b, i) : light(a, 0)];
            if (Math.max(x, y) / Math.min(x, y) >= 3) count++;
        }
        return count;
    }, [first, second]);

    const ring = async (page, name, control, frame = control) => {
        await control.scrollIntoViewIfNeeded();
        await control.evaluate(el => el.blur());
        await page.waitForTimeout(250);
        const before = await shot(frame, 6);
        // The keyboard sets the modality that :focus-visible depends on.
        await page.keyboard.press('Shift');
        await control.focus();
        await page.waitForTimeout(250);
        const pixels = await contrast(page, before, await shot(frame, 6));
        if (pixels < 100) failures.push(`${name}: no visible focus (${pixels} pixels at 3:1)`);
    };
    for (const theme of ['light', 'dark']) await check(`Focus ring, ${theme}`, '/interactions', async page => {
        const button = name => page.getByRole('button', { name, exact: true });
        const toggle = page.getByRole('switch', { name: 'Effets activés' });
        await ring(page, `${theme} week`, button('Semaine 1'));
        await ring(page, `${theme} chart type`, button('Courbe'));
        await ring(page, `${theme} code`, button('Code').first());
        await ring(page, `${theme} copy`, button('Copier le code').first());
        await ring(page, `${theme} summary link`, page.locator('.jump-links a').first());
        await ring(page, `${theme} switch`, toggle, page.locator('.page-heading .mud-switch'));
        await ring(page, `${theme} glass card`, page.locator('.glass-card button').first());
    }, { theme });

    await check('In-page links', '/interactions', async page => {
        const inside = id => page.evaluate(id => document.getElementById(id).contains(document.activeElement), id);
        const link = page.locator('.jump-links').getByRole('link', { name: 'Graphiques', exact: true });
        for (let i = 0; i < 2; i++) {
            await link.press('Enter');
            await page.waitForFunction(() => document.activeElement.id === 'charts');
            await page.keyboard.press('Tab');
            assert.equal(await inside('charts'), true, 'Tab starts again from the target');
        }
        await page.getByRole('link', { name: 'Aller au contenu' }).press('Enter');
        await page.keyboard.press('Tab');
        assert.equal(await page.evaluate(() => !!document.activeElement.closest('main')), true, 'the skip link reaches the page');
    });
    await check('Direct link', '/interactions#charts', async page => {
        await page.waitForFunction(() => document.activeElement.id === 'charts');
    });

    await check('Tag limit', '/interactions', async page => {
        const tags = page.locator('#tag-input motion-tag-input');
        const input = tags.getByRole('combobox', { name: 'Tags' });
        for (const tag of ['Un', 'Deux', 'Trois', 'Quatre']) {
            await input.pressSequentially(tag);
            await input.press('Enter');
        }
        await focused(page, 'Tag limit');
        assert.equal(await hasFocus(input), true);
        assert.match(await tags.getByRole('status').textContent(), /5/);
        await page.keyboard.press('Backspace');
        assert.equal(await tags.evaluate(el => el.value), 'Blazor,Un,Deux,Trois');
        assert.equal(await tags.getByRole('status').textContent(), '');
    });

    await check('BeamCard', '/interactions', async page => {
        const button = page.locator('.effect-samples .effect-controls').getByRole('button', { name: /Vérifier/ });
        await button.focus();
        for (let i = 0; i < 2; i++) {
            await page.keyboard.press('Enter');
            await page.locator('.effect-samples .beam-spinner').waitFor();
            await focused(page, 'BeamCard, busy');
            await page.locator('.effect-samples .beam-check').waitFor();
            await focused(page, 'BeamCard, done');
        }
    });

    await check('Notifications', '/interactions', async page => {
        const sample = page.locator('#notifications');
        const toasts = sample.locator('.toast');
        const action = name => sample.getByRole('button', { name, exact: true });
        const trigger = action('Simuler une erreur');
        for (const [i, button] of [action('Supprimer'), action('Passer hors ligne'), trigger].entries()) {
            await button.press('Enter');
            await toasts.nth(i).waitFor();
        }
        await page.keyboard.press('Tab');
        for (const [key, left] of [['Enter', 2], ['Escape', 1], ['Enter', 0]]) {
            assert.equal(await page.evaluate(() => document.activeElement.matches('.toast-close')), true, `${left + 1} messages`);
            await page.keyboard.press(key);
            await page.waitForFunction(left => document.querySelectorAll('#notifications .toast').length === left, left);
        }
        assert.equal(await hasFocus(trigger), true, 'the last message gives the focus back');
        // A pointer that closes a message must not leave the stack open.
        await action('Passer hors ligne').click();
        await trigger.click();
        await toasts.nth(1).waitFor();
        await toasts.first().hover();
        await toasts.first().locator('.toast-close').click();
        await toasts.nth(1).waitFor({ state: 'detached' });
        assert.equal(await toasts.first().evaluate(el => el.contains(document.activeElement)), false);
    });

    await check('Generation', '/generative', async page => {
        const prompt = page.getByLabel('Demande');
        const button = name => page.getByRole('button', { name, exact: true });
        await prompt.press('Enter');
        await button('Arrêter').waitFor();
        assert.equal(await hasFocus(prompt), true, 'prompt while generating');
        await button('Générer').waitFor();
        assert.equal(await hasFocus(prompt), true, 'prompt after generating');
        await button('Générer').press('Enter');
        await button('Arrêter').press('Enter');
        await button('Générer').waitFor();
        assert.equal(await hasFocus(button('Générer')), true, 'stop');
        // The second click of a double click lands on Stop, which has taken the place of Generate.
        await button('Générer').dblclick();
        await page.getByText('Demandes récentes (2)').waitFor();
        await button('Nouvelle conversation').press('Enter');
        await button('Nouvelle conversation').waitFor({ state: 'detached' });
        await page.waitForFunction(() => document.activeElement.matches('.gen-prompt input'));
    });

    await check('Forced colors', '/interactions', async page => {
        const drawn = async (name, locator, least = 60) => {
            await locator.scrollIntoViewIfNeeded();
            const image = await shot(locator);
            const pixels = await contrast(page, image);
            if (pixels < least) failures.push(`Forced colors, ${name}: nothing drawn (${pixels} pixels)`);
            return image;
        };
        const toggle = page.getByRole('switch', { name: 'Effets activés' });
        const track = page.locator('.page-heading .mud-switch-span');
        await drawn('menu button', page.locator('.gooey-plus-trigger').first());
        await drawn('slider', page.locator('.catalog-samples .mud-slider-input').first());
        await drawn('chart legend', page.locator('#chart-donut .motion-chart-labels i').first(), 20);
        const on = await drawn('switch on', track);
        await toggle.press('Space');
        await page.waitForTimeout(300);
        const off = await drawn('switch off', track);
        if (await contrast(page, on, off) < 60) failures.push('Forced colors, switch: same drawing on and off');
        const tabs = page.locator('.motion-preview-controls nav [role=tab]');
        const [active, other] = [await contrast(page, await shot(tabs.nth(1))), await contrast(page, await shot(tabs.nth(0)))];
        if (active < 2 * other) failures.push(`Forced colors, active tab: not told apart (${active} and ${other} pixels)`);
    }, { forcedColors: 'active' });

    assert.deepEqual(failures, []);
    console.log('Focus : contour visible, conservé après une action, déplacé par les ancres, contraste forcé');
};
