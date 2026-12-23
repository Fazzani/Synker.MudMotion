const assert = require('node:assert/strict');

// MotionMorph with MotionDrill and MotionHighlight ("Menu à niveaux"), then with MotionStack and MotionPart ("Groupe qui se déplie").
module.exports = async function checkMorph(page, mobile = false) {
    const press = locator => (mobile ? locator.tap() : locator.click());
    const focused = async locator => page.waitForFunction(el => el === document.activeElement, await locator.elementHandle());

    const menu = page.locator('#levels');
    await menu.scrollIntoViewIfNeeded();
    const trigger = menu.locator('.motion-morph-trigger');
    const panel = menu.getByRole('dialog', { name: 'Réglages du magasin' });
    const row = name => panel.getByRole('button', { name, exact: true });
    await press(trigger);
    await focused(row('Horaires'));

    if (!mobile) {
        // One mark slides between rows.
        const mark = panel.locator('.motion-highlight-mark');
        await row('Horaires').hover();
        await panel.locator('.motion-highlight-mark[data-shown]').waitFor();
        await row('Alertes').hover();
        assert.ok(await mark.evaluate(el => el.getAnimations().some(a => a.transitionProperty === 'translate')));
        await page.waitForFunction(() => {
            const mark = document.querySelector('#levels .motion-highlight-mark').getBoundingClientRect();
            const last = [...document.querySelectorAll('#levels .store-menu-row')].at(-1).getBoundingClientRect();
            return Math.abs(mark.top - last.top) < 1 && Math.abs(mark.height - last.height) < 1;
        });
    }

    // Down one level, then back to the row it came from.
    await row('Livraisons').press('Enter');
    await focused(panel.getByRole('heading', { name: 'Livraisons' }));
    await row('Livraisons').waitFor({ state: 'detached' });
    await panel.getByText('Livrer au comptoir', { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await focused(row('Livraisons'));
    assert.equal(await trigger.getAttribute('aria-expanded'), 'true');

    // The first row had the focus since the panel opened, before the drill listened to it.
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    await press(trigger);
    await focused(row('Horaires'));
    await page.keyboard.press('Enter');
    await focused(panel.getByRole('heading', { name: 'Horaires' }));
    await page.keyboard.press('Escape');
    await focused(row('Horaires'));

    // Going back leaves a single level, at the height of the list.
    await press(row('Alertes'));
    await press(row('Retour'));
    await focused(row('Alertes'));
    await page.waitForFunction(() => {
        const drill = document.querySelector('#levels .motion-drill');
        return drill.children.length === 1 && drill.offsetHeight === drill.firstElementChild.offsetHeight && !drill.getAnimations().length;
    });
    assert.equal(await panel.locator('.store-menu-row').count(), 3);
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    await focused(trigger);

    const group = page.locator('#group');
    await group.scrollIntoViewIfNeeded();
    const stack = group.getByRole('button', { name: 'Afficher les livreurs' });
    assert.equal(await stack.locator('.motion-stack-item').count(), 3);
    assert.equal(await stack.locator('.motion-stack-more').textContent(), '+2');
    const couriers = group.getByRole('dialog', { name: 'Livreurs en tournée' });
    await press(stack);
    // Only the pictures seen in the button travel.
    if (!mobile) await page.waitForFunction(() => [...document.querySelectorAll('#group .motion-morph-panel .motion-part')].filter(part => part.getAnimations().length).length === 3);
    // Closing at once reverses the motion.
    await page.keyboard.press('Escape');
    await couriers.waitFor({ state: 'detached' });
    await focused(stack);
    await press(stack);
    await couriers.getByText('Nora', { exact: true }).waitFor();
    assert.equal(await couriers.locator('li').count(), 5);
    if (mobile) assert.equal(await couriers.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
    await page.keyboard.press('Escape');
    await couriers.waitFor({ state: 'detached' });
    console.log(mobile ? 'Panneaux : mobile et mouvement réduit' : 'Panneaux : niveaux, surbrillance, retour du focus, portraits, interruption');
};
