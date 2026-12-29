// One check per defect that was fixed once. Each runs on its own page, a few at a time.
const assert = require('node:assert/strict');

const inOrder = page => page.locator('.bike-dashboard .motion-ranking-chart__row').evaluateAll(rows => rows.map(row => row.dataset.rank).join());

const checks = {
    async 'the ranking is read in order after a change'({ page }) {
        const dashboard = page.locator('.bike-dashboard');
        await dashboard.getByRole('button', { name: 'Semaine 2' }).click();
        await dashboard.locator('[data-rank="1"]').getByText('Marais').waitFor();
        await page.waitForFunction(() => [...document.querySelectorAll('.bike-dashboard .motion-ranking-chart__row')]
            .every((row, i) => row.dataset.rank === String(i + 1)), null, { timeout: 2500 }).catch(() => {});
        assert.equal(await inOrder(page), '1,2,3,4');
    },
    async 'a cancelled touch restores the range'({ page }) {
        const range = page.locator('.bike-dashboard .motion-range-preview');
        await range.scrollIntoViewIfNeeded();
        const thumb = await range.locator('input').last().boundingBox();
        const rail = await range.locator('motion-range-controls').boundingBox();
        const y = thumb.y + thumb.height / 2;
        const x = rail.x + rail.width * 6 / 13;
        const touch = await page.context().newCDPSession(page);
        const send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points });
        const before = await range.locator('.motion-range-preview__bounds').innerText();
        await send('touchStart', [{ x, y }]);
        for (let i = 1; i <= 5; i++) await send('touchMove', [{ x: x - i * 12, y }]);
        assert.notEqual(await range.locator('.motion-range-preview__bounds').innerText(), before, 'The drag did not start');
        await send('touchCancel', []);
        await page.waitForTimeout(200);
        assert.equal(await range.locator('.motion-range-preview__bounds').innerText(), before);
    },
    async 'the effects switch keeps code and values'({ page }) {
        const like = page.locator('.interaction-sample').filter({ has: page.locator('#like-button') });
        await like.getByRole('button', { name: 'Code', exact: true }).click();
        const code = '<LikeButton Effects="false">Un</LikeButton>\n<LikeButton Effects="true">Deux</LikeButton>\n<GetProButton>Trois</GetProButton>';
        const editor = page.locator('.interaction-sample textarea:visible');
        await editor.fill(code);
        const pro = page.getByRole('button', { name: 'Trois', exact: true });
        await pro.waitFor();
        const slider = page.locator('#magnetic input[type=range]');
        await slider.press('End');
        const lille = page.getByRole('radio', { name: 'Lille' });
        await lille.press('Space');
        const effects = page.locator('.page-heading').getByRole('switch');
        await effects.press('Space');
        await page.locator('#magnetic [data-effects=off]').waitFor();
        assert.equal(await pro.getAttribute('data-effects'), 'false', 'An example without Effects stays animated');
        await effects.press('Space');
        await page.locator('#magnetic [data-effects=on]').waitFor();
        assert.equal(await editor.inputValue(), code);
        assert.equal(await slider.inputValue(), '3');
        assert.equal(await lille.isChecked(), true);
    },
    async 'Home and End reach the limits of a folded panel'({ page }) {
        const sample = page.locator('.interaction-sample').filter({ has: page.locator('.resizer-example') });
        const handle = sample.getByRole('separator');
        for (const [key, width] of [['Home', '88'], ['End', '192']]) {
            await sample.getByRole('button', { name: 'Replier', exact: true }).click();
            await sample.getByText('Replié', { exact: true }).waitFor();
            await handle.press(key);
            await sample.getByRole('button', { name: 'Replier', exact: true }).waitFor();
            await page.waitForTimeout(200);
            assert.equal(await handle.getAttribute('aria-valuenow'), width, key);
        }
    },
    async 'the menu keeps its choices'({ page }) {
        const menu = page.locator('#levels');
        await menu.getByRole('button', { name: 'Réglages du magasin' }).first().click();
        const row = page.getByRole('button', { name: 'Livraisons', exact: true });
        const box = page.getByRole('checkbox', { name: 'Livrer au comptoir' });
        await row.click();
        await box.press('Space');
        await page.keyboard.press('Escape');
        await box.waitFor({ state: 'detached' });
        await row.click();
        await box.waitFor();
        assert.equal(await box.isChecked(), false);
    },
    async 'a pasted task is sent on a slow network'({ page }) {
        const composer = page.locator('#layout-agents .motion-inline-composer');
        await composer.getByRole('button', { name: 'Nouvelle tâche' }).press('Enter');
        await composer.locator('input:focus').waitFor();
        await page.keyboard.insertText('Tâche collée');
        await page.keyboard.press('Enter');
        await page.locator('#layout-agents').getByRole('article').filter({ hasText: 'Tâche collée' }).waitFor({ timeout: 4000 });
    },
    async 'a card moves while the page is selected'({ page, errors }) {
        const board = page.locator('.motion-board').first();
        const card = board.getByRole('group', { name: 'Vérifier la signalétique', exact: true });
        const done = board.locator('[data-column]').last();
        await done.scrollIntoViewIfNeeded();
        await page.evaluate(() => getSelection().selectAllChildren(document.body));
        const from = await card.boundingBox(), to = await done.boundingBox();
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
        await page.mouse.down();
        await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
        await page.mouse.up();
        await done.getByText('Vérifier la signalétique', { exact: true }).waitFor({ timeout: 3000 }).catch(() => {});
        assert.deepEqual(errors, []);
        assert.equal(await done.getByText('Vérifier la signalétique', { exact: true }).count(), 1);
    },
    async 'loading bars stay still with reduced motion'({ page }) {
        const bars = root => page.locator(root).evaluate(el => el.getAnimations({ subtree: true })
            .filter(a => a.effect.target.closest('.mud-progress-linear')).length);
        assert.equal(await page.locator('#combobox .motion-combobox-progress').count(), 2);
        assert.equal(await bars('#combobox'), 0);
        await page.goto(new URL('/generative', page.url()).href);
        await page.locator('[data-id=chart]').waitFor();
        await page.getByRole('button', { name: 'Générer' }).click();
        await page.locator('.gen-result .mud-progress-linear').waitFor();
        assert.equal(await bars('.gen-result'), 0);
    },
    async 'long texts and sizes stay inside a phone'({ page }) {
        await page.setViewportSize({ width: 320, height: 800 });
        const sample = page.locator('.interaction-sample').filter({ has: page.locator('#like-button') });
        await sample.getByRole('button', { name: 'Code', exact: true }).click();
        const editor = page.locator('.interaction-sample textarea:visible');
        for (const [code, ready] of [
            [`<ThinkingStates Inline="true" Step="0" FirstState="${'Analyse des commandes en retard '.repeat(3)}" />`, '.motion-status-text'],
            ['<MotionMascot Size="600" />', '.motion-mascot canvas[style]'],
            ['<TableBooking Label="Réserver une table en terrasse au premier étage" />', '.table-booking']
        ]) {
            await editor.fill(code);
            const stage = editor.locator('xpath=ancestor::section').locator('.interaction-stage');
            await stage.scrollIntoViewIfNeeded();
            await stage.locator(ready).waitFor();
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320, code);
        }
        const label = page.locator('.motion-morph-button', { hasText: 'terrasse' }).locator('[data-for=idle] > span');
        assert.equal(await label.evaluate(el => getComputedStyle(el).textOverflow), 'ellipsis');
    },
    async 'initials are not covered by the next portrait'({ page }) {
        const covered = await page.locator('.motion-avatar-group').first().evaluate(group => {
            const faces = [...group.querySelectorAll('.motion-avatar-face')];
            return faces.slice(0, -1).filter((face, i) => {
                const text = document.createRange();
                text.selectNodeContents(face);
                // The ring around the next portrait is 2 px wide.
                return face.textContent.trim() && text.getBoundingClientRect().right > faces[i + 1].getBoundingClientRect().left - 2;
            }).map(face => face.textContent.trim());
        });
        assert.deepEqual(covered, []);
    },
    async 'the active tab ignores case and a final slash'({ page, origin }) {
        for (const path of ['/generative/', '/Generative']) {
            await page.goto(origin + path);
            await page.getByRole('heading', { level: 1, name: 'Generative UI' }).waitFor();
            const tabs = page.getByRole('navigation', { name: 'Navigation principale' });
            assert.equal(await tabs.getByRole('tab', { name: 'Generative UI' }).getAttribute('aria-selected'), 'true', path);
            await tabs.getByRole('tab', { name: 'Interactions' }).click();
            await page.waitForURL('**/interactions');
        }
    },
    async 'the saved theme is the first one shown'({ page }) {
        assert.deepEqual(await page.evaluate(() => window.themes), ['light']);
    },
    async 'a lost connection is explained in French'({ page, cut }) {
        await cut();
        const dialog = page.getByRole('dialog', { name: 'Connexion interrompue' });
        await dialog.waitFor({ timeout: 6000 });
        assert.match(await dialog.innerText(), /reprend/);
    },
    async 'every control of the lists has a name'({ page }) {
        await page.locator('#combobox input').first().waitFor();
        const unnamed = await page.locator('#combobox button').evaluateAll(buttons =>
            buttons.filter(button => !button.ariaLabel && !button.textContent.trim()).length);
        assert.equal(unnamed, 0);
        assert.equal(await page.getByRole('radiogroup', { name: 'Ville du magasin' }).count(), 1);
    }
};

const slow = new Set(['a pasted task is sent on a slow network']);
const still = new Set(['loading bars stay still with reduced motion', 'long texts and sizes stay inside a phone']);

module.exports = async function checkRegressions(browser, origin) {
    const failures = [];
    const queue = Object.entries(checks);
    const work = async () => {
        for (let next; (next = queue.shift());) {
            const [name, check] = next;
            const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, hasTouch: name.includes('touch'),
                reducedMotion: still.has(name) ? 'reduce' : 'no-preference' });
            await context.addCookies([
                { name: '.AspNetCore.Culture', value: encodeURIComponent('c=fr|uic=fr'), url: origin },
                { name: 'preview-theme', value: 'light', url: origin }
            ]);
            const page = await context.newPage();
            page.setDefaultTimeout(8000);
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.addInitScript(() => {
                window.themes = [];
                new MutationObserver(() => {
                    const theme = document.querySelector('.preview-shell')?.dataset.theme;
                    if (theme && window.themes.at(-1) !== theme) window.themes.push(theme);
                }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-theme'] });
            });
            let offline = false, socket;
            await page.routeWebSocket('**/_blazor**', ws => {
                if (offline) return ws.close();
                socket = ws;
                const server = ws.connectToServer();
                const later = send => slow.has(name) ? message => setTimeout(() => send(message), 60) : send;
                ws.onMessage(later(message => server.send(message)));
                server.onMessage(later(message => ws.send(message)));
            });
            const cut = async () => {
                offline = true;
                await page.route('**/_blazor/**', route => route.abort());
                await socket.close({ code: 1011 });
            };
            try {
                await page.goto(origin + '/interactions');
                await page.getByRole('heading', { level: 1 }).waitFor();
                await page.waitForFunction(() => document.activeElement !== document.body);
                await check({ page, origin, errors, cut });
            } catch (error) {
                failures.push(`${name}: ${error.message.split('\n').slice(0, 9).join(' ')}`);
            }
            await context.close();
        }
    };
    await Promise.all([work(), work(), work()]);
    assert.deepEqual(failures, []);
    console.log(`Régressions : ${Object.keys(checks).length} défauts corrigés vérifiés`);
};
