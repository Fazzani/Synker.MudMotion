const assert = require('node:assert/strict');

module.exports = async function checkMorphButton(page, mobile = false) {
    const press = button => mobile ? button.tap() : button.press('Enter');
    const sample = page.locator('.interaction-sample').filter({ has: page.locator('.table-booking') });
    await sample.scrollIntoViewIfNeeded();
    const [book, send] = [0, 1].map(index => sample.locator('.motion-morph-button').nth(index));
    const statuses = sample.locator('.motion-morph-button-status');
    const state = (button, value) => button.and(page.locator(`[data-state=${value}]`)).waitFor();
    const box = button => button.evaluate(el => [el.offsetWidth, el.offsetHeight]);
    const [wide, height] = await box(book);
    const place = () => book.evaluate(el => el.parentElement.offsetWidth);
    assert.equal(await place(), wide);
    assert.ok(wide > height * 2);
    assert.equal(height, mobile ? 44 : 40);
    assert.deepEqual(await box(send), [height, height]);
    assert.equal(await send.getAttribute('title'), 'Envoyer la carte');

    // Records the widths from inside the page: the shape passes through sizes in between, unless motion is reduced.
    await book.evaluate(button => {
        window.widths = new Set();
        const start = performance.now();
        (function record() {
            window.widths.add(button.offsetWidth);
            if (performance.now() - start < 900) requestAnimationFrame(record);
        })();
    });
    await press(book);
    await state(book, 'busy');
    assert.equal(await book.getAttribute('aria-busy'), 'true');
    if (!mobile) assert.equal(await book.evaluate(el => el === document.activeElement), true);
    await press(book);
    await page.waitForFunction(() => { const el = document.querySelector('.table-booking .motion-morph-button'); return el.offsetWidth === el.offsetHeight; });
    // Neighbours do not move: the place of the button stays.
    assert.equal(await place(), wide);
    await state(book, 'done');
    await statuses.first().getByText('Réservée', { exact: true }).waitFor({ state: 'attached' });
    assert.equal(await book.getAttribute('aria-label'), 'Réservée');
    const widths = await page.evaluate(() => window.widths.size);
    assert.ok(mobile ? widths === 2 : widths > 5, `${widths} widths`);
    await state(book, 'idle');
    await page.waitForFunction(wide => document.querySelector('.table-booking .motion-morph-button').offsetWidth === wide, wide);

    // Without an icon, the space before the words closes too: the button is still a disc.
    const root = book.locator('xpath=..');
    await root.evaluate(el => el.dataset.icon = 'off');
    await press(book);
    await state(book, 'busy');
    await page.waitForTimeout(500);
    assert.deepEqual(await box(book), [height, height]);
    await state(book, 'done');
    await state(book, 'idle');
    await root.evaluate(el => el.dataset.icon = 'on');

    // The compact variant never changes size, and a failure draws the cross.
    await sample.getByText('Simuler un échec', { exact: true }).click();
    await press(send);
    await state(send, 'busy');
    assert.deepEqual(await box(send), [height, height]);
    await state(send, 'error');
    await statuses.nth(1).getByText('Carte non envoyée', { exact: true }).waitFor({ state: 'attached' });
    assert.deepEqual(await box(send), [height, height]);
    await state(send, 'idle');
    await sample.getByText('Simuler un échec', { exact: true }).click();
    console.log(`Bouton qui se transforme${mobile ? ' (mouvement réduit)' : ''} : anneau, résultat, échec et variante compacte`);
};
