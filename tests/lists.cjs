const assert = require('node:assert/strict');

module.exports = async function checkLists(page, mobile = false) {
    const press = button => mobile ? button.tap() : button.click();
    const sample = page.locator('.interaction-sample').filter({ has: page.locator('.guest-list') });
    const list = sample.getByRole('list', { name: 'Invités' });
    await list.scrollIntoViewIfNeeded();
    const rows = sample.locator('.motion-presence');
    const names = () => rows.locator('.guest > span').allTextContents();
    const all = ['Inès Morel', 'Noa Petit', 'Mila Chen', 'Sam Roy'];
    const settled = expected => page.waitForFunction(expected => {
        const rows = [...document.querySelectorAll('.guest-list .motion-presence')];
        return rows.length === expected.length && rows.every((row, i) => row.dataset.state === 'visible' && row.innerText.includes(expected[i]));
    }, expected);
    assert.deepEqual(await names(), all);
    assert.equal(await sample.locator('.motion-presence[data-enter]').count(), 0);

    // Records the leaving row from inside the page: the exit is shorter than a round trip.
    await sample.evaluate(root => {
        window.leaving = [];
        window.leavingObserver = new MutationObserver(() => root.querySelectorAll('.motion-presence[data-state=exiting]').forEach(row =>
            window.leaving.push([[...row.parentElement.children].indexOf(row), row.inert, row.getAttribute('aria-hidden'), row.innerText.trim()].join())));
        window.leavingObserver.observe(root, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
    });
    const undo = sample.getByRole('button', { name: 'Annuler', exact: true });
    await press(sample.getByRole('button', { name: 'Retirer Noa Petit' }));
    await settled(['Inès Morel', 'Mila Chen', 'Sam Roy']);
    assert.equal(await page.evaluate(() => window.leaving[0]), '1,true,true,Noa Petit');
    assert.ok(await undo.evaluate(el => el === document.activeElement));
    await press(undo);
    await settled(all);

    // Two neighbours leave together, then both come back in order.
    await press(sample.getByRole('button', { name: 'Retirer Inès Morel' }));
    await press(sample.getByRole('button', { name: 'Retirer Noa Petit' }));
    await settled(['Mila Chen', 'Sam Roy']);
    await press(undo);
    await press(undo);
    await settled(all);

    // A double click reaches the server before the row is inert: it removes one guest, and one undo restores it.
    await sample.getByRole('button', { name: 'Retirer Noa Petit' }).evaluate(button => { button.click(); button.click(); });
    await settled(['Inès Morel', 'Mila Chen', 'Sam Roy']);
    await press(undo);
    await settled(all);

    // Undone before the end of its exit, a row reverses in the wrapper it already had.
    const kept = await sample.evaluate(async root => {
        const row = root.querySelectorAll('.motion-presence')[2];
        const button = name => [...root.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim().toLowerCase() === name.toLowerCase());
        const exiting = new Promise(resolve => new MutationObserver((_, observer) => {
            if (row.dataset.state === 'exiting') { observer.disconnect(); resolve(); }
        }).observe(row, { attributes: true }));
        button('Retirer Mila Chen').click();
        await exiting;
        button('Annuler').click();
        await new Promise(resolve => setTimeout(resolve, 400));
        return row.isConnected && row.dataset.state === 'visible' && row === root.querySelectorAll('.motion-presence')[2];
    });
    assert.equal(kept, true);
    await page.evaluate(() => { window.leavingObserver.disconnect(); delete window.leavingObserver; delete window.leaving; });

    // The edge of the panel passes through shapes in between, unless motion is reduced.
    const shapes = await page.getByRole('button', { name: 'Panneau latéral', exact: true }).evaluate(async button => {
        const path = button.querySelector('.motion-morph-icon-path');
        const seen = new Set([getComputedStyle(path).d]);
        button.click();
        for (const start = performance.now(); performance.now() - start < 600;) {
            await new Promise(requestAnimationFrame);
            seen.add(getComputedStyle(path).d);
        }
        return { count: seen.size, open: button.getAttribute('aria-expanded') };
    });
    assert.equal(shapes.open, 'false');
    assert.ok(mobile ? shapes.count === 2 : shapes.count > 4, `${shapes.count} shapes`);

    // The three icons share one place: the button is as wide as a plain icon button.
    const places = await page.locator('.motion-copy').first().evaluate(button =>
        [...button.querySelectorAll('svg')].map(icon => `${icon.parentElement.offsetLeft + icon.clientLeft} ${getComputedStyle(icon).gridArea} ${button.offsetWidth === button.offsetHeight}`));
    assert.equal(places.length, 3);
    assert.equal(new Set(places).size, 1, places.join(' | '));
    assert.ok(places[0].endsWith('true'), places[0]);

    // Keep the user's clipboard intact while exercising both outcomes. Blazor caches the function it found, so one stub serves both.
    const copy = page.getByRole('button', { name: 'Copier le code de réservation' });
    const status = page.locator('.motion-copy-status');
    await page.evaluate(() => {
        window.copiedText = [];
        Object.defineProperty(navigator, 'clipboard', { configurable: true,
            value: { writeText: async text => { if (window.copyDenied) throw new Error('denied'); window.copiedText.push(text); } } });
    });
    try {
        if (mobile) await copy.tap();
        else await copy.press('Enter');
        await status.getByText('Copié', { exact: true }).waitFor({ state: 'attached' });
        assert.deepEqual(await page.evaluate(() => window.copiedText), ['RIDGE-2048']);
        await page.waitForFunction(() => {
            const opacity = name => Number(getComputedStyle(document.querySelector(name)).opacity);
            return opacity('.motion-copy-done') > .99 && opacity('.motion-copy-idle') < .01;
        });
        if (mobile) assert.equal(await copy.locator('.motion-copy-done').evaluate(el => getComputedStyle(el).transitionProperty), 'none');
        else assert.ok(await copy.evaluate(el => el === document.activeElement));
        await page.locator('.motion-copy[data-state=idle]').waitFor();
        await page.evaluate(() => { window.copyDenied = true; });
        await press(copy);
        await status.getByText('Copie refusée', { exact: true }).waitFor({ state: 'attached' });
        await page.locator('.motion-copy[data-state=idle]').waitFor();
    } finally {
        await page.evaluate(() => { delete navigator.clipboard; delete window.copiedText; delete window.copyDenied; });
    }
};
