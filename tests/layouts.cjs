const assert = require('node:assert/strict');

async function touchDrag(page, source, x, y, { hold, ready, cancel = false } = {}) {
    const start = await source.boundingBox();
    assert.ok(start);
    const viewport = page.viewportSize();
    assert.ok(x >= 0 && x < viewport.width && y >= 0 && y < viewport.height, `Touch destination outside the viewport: ${x}, ${y}`);
    const cdp = await page.context().newCDPSession(page);
    const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    try {
        await send('touchStart', [{ x: start.x + start.width / 2, y: start.y + start.height / 2 }]);
        if (hold) await hold.waitFor();
        await send('touchMove', [{ x, y }]);
        if (ready) await ready.waitFor();
        await send(cancel ? 'touchCancel' : 'touchEnd', []);
    } finally {
        await cdp.detach();
    }
}

module.exports = async function checkLayouts(page, touch = false) {
    const resizer = page.locator('#layout-resizer');
    const handle = resizer.getByRole('separator', { name: 'Largeur du panneau' });
    const output = resizer.locator('output');
    const board = page.locator('#layout-board');
    const todo = board.getByRole('region', { name: 'À faire', exact: true });
    const done = board.getByRole('region', { name: 'Terminé', exact: true });
    const card = board.getByRole('group', { name: 'Vérifier la signalétique', exact: true });
    const tree = page.locator('#layout-tree');
    const sketch = tree.getByRole('link', { name: 'Croquis', exact: true });
    const prep = tree.getByRole('button', { name: 'Préparation', exact: true });
    const delivery = tree.getByRole('button', { name: 'Livraison', exact: true });
    const swap = page.locator('#layout-swap');
    const toggle = swap.getByRole('button', { name: 'Afficher les détails', exact: true });

    if (touch) {
        await handle.scrollIntoViewIfNeeded();
        const from = await handle.boundingBox();
        assert.ok(from.width >= 44);
        await touchDrag(page, handle, from.x + from.width / 2 + 25, from.y + from.height / 2);
        await output.filter({ hasText: /^161 px$/ }).waitFor();
        const second = await handle.boundingBox();
        await touchDrag(page, handle, second.x + second.width / 2 - 23, second.y + second.height / 2, { cancel: true });
        assert.equal(await handle.getAttribute('aria-valuenow'), '161');
        await resizer.getByRole('button', { name: 'Replier', exact: true }).tap();
        await output.filter({ hasText: /^Replié$/ }).waitFor();
        await resizer.getByRole('button', { name: 'Déplier', exact: true }).tap();
        await output.filter({ hasText: /^161 px$/ }).waitFor();

        await board.locator('.motion-board').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const lane = await done.boundingBox();
        await touchDrag(page, card, lane.x + lane.width / 2, lane.y + 105, {
            hold: board.locator('.drag-preview'), ready: done.and(board.locator('.destination')),
        });
        await done.getByText('Vérifier la signalétique', { exact: true }).waitFor();
        assert.equal(await board.locator('.drag-preview').count(), 0);

        await prep.tap();
        await sketch.waitFor({ state: 'hidden' });
        await prep.tap();
        // The reopened branch can still move the drop row as Blazor renders it.
        await sketch.waitFor();
        await sketch.tap({ trial: true });
        await delivery.tap({ trial: true });
        // The trial taps can scroll one row out of view. Center both before measuring the gesture.
        await tree.locator('.motion-tree').evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        const row = await delivery.locator('..').boundingBox();
        await touchDrag(page, sketch, row.x + row.width / 2, row.y + row.height / 2, {
            hold: page.locator('.motion-tree-row.copy'), ready: delivery.locator('..').and(tree.locator('.motion-tree-row.inside')),
        });
        await tree.getByRole('list', { name: 'Livraison', exact: true }).getByRole('link', { name: 'Croquis', exact: true }).waitFor();

        await toggle.tap();
        await swap.getByText('Gare centrale', { exact: true }).waitFor();
        assert.equal(await swap.locator('.motion-swap').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
        await swap.getByRole('button', { name: 'Afficher le résumé' }).tap();
    } else {
        await handle.press('End');
        await output.filter({ hasText: /^192 px$/ }).waitFor();
        await handle.press('Home');
        await output.filter({ hasText: /^88 px$/ }).waitFor();
        await handle.press('Shift+ArrowRight');
        await output.filter({ hasText: /^128 px$/ }).waitFor();
        await handle.press('Enter');
        await output.filter({ hasText: /^136 px$/ }).waitFor();
        assert.equal(await handle.evaluate(el => el === document.activeElement), true);

        await card.press('Alt+ArrowRight');
        await done.getByText('Vérifier la signalétique', { exact: true }).waitFor();
        await page.waitForFunction(() => document.activeElement?.dataset.card === 'signs');
        assert.equal(await done.locator('.column-count').textContent(), '2');
        await card.press('Alt+ArrowLeft');
        await todo.getByText('Vérifier la signalétique', { exact: true }).waitFor();

        await prep.press('ArrowLeft');
        await sketch.waitFor({ state: 'hidden' });
        await prep.press('ArrowRight');
        await sketch.waitFor();
        await sketch.press('Alt+ArrowUp');
        await tree.getByRole('status').or(tree.locator('[aria-live]')).getByText('Croquis déplacé').waitFor();
        assert.equal(await tree.getByRole('list', { name: 'Préparation', exact: true }).getByRole('link').first().textContent(), 'Croquis');
        await page.waitForFunction(el => el === document.activeElement, await sketch.elementHandle()).catch(async () =>
            assert.fail(`The focus left the moved item for ${await page.evaluate(() => document.activeElement.outerHTML.slice(0, 200))}`));

        // Alt + Left is also the browser's Back: it stays intercepted while the server answers the first press.
        assert.deepEqual(await sketch.evaluate(el => [1, 2].map(() => {
            const event = new KeyboardEvent('keydown', { key: 'ArrowLeft', altKey: true, bubbles: true, cancelable: true });
            el.dispatchEvent(event);
            return event.defaultPrevented;
        })), [true, true]);

        await toggle.press('Space');
        await swap.getByText('Gare centrale', { exact: true }).waitFor();
        const back = swap.getByRole('button', { name: 'Afficher le résumé' });
        assert.equal(await back.evaluate(el => el === document.activeElement), true);
        await back.press('Enter');
    }
    await swap.getByText('Trajet prévu jeudi.', { exact: true }).waitFor();
    console.log(touch ? 'Panneaux : glissements tactiles et mouvement réduit' : 'Panneaux : clavier, déplacement et retour du focus');
};
