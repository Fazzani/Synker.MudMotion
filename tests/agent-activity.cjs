const assert = require('node:assert/strict');

module.exports = async function checkAgentActivity(page, touch = false) {
    const sample = page.locator('#layout-agents');
    const board = sample.locator('.agent-board');
    const activate = locator => touch ? locator.tap() : locator.click();
    const toggle = board.locator('.agent-toggle');
    const menu = board.getByRole('button', { name: 'Actions des tâches' });
    const first = board.getByRole('article').first();
    const status = first.locator('.motion-status-text__value');
    const composer = board.locator('.motion-inline-composer');
    const field = composer.getByRole('textbox');
    const trigger = composer.getByRole('button', { name: 'Nouvelle tâche' });
    const submit = composer.getByRole('button', { name: 'Ajouter la tâche' });
    const action = async name => {
        await activate(menu);
        await activate(page.getByRole('menuitem', { name, exact: true }));
    };

    await board.scrollIntoViewIfNeeded();
    assert.equal(await first.locator('.motion-status-text').getAttribute('aria-live'), 'off');
    assert.equal(await first.getByRole('button').count(), 1);
    await first.getByRole('button', { name: 'Chat 2' }).waitFor();
    await action('Tout marquer comme lu');
    await first.getByRole('button', { name: 'Chat', exact: true }).waitFor();
    const height = await first.evaluate(el => el.offsetHeight);
    await action('Tout suspendre');
    await status.filter({ hasText: 'En pause' }).waitFor();
    assert.equal(await first.evaluate(el => el.offsetHeight), height);
    assert.equal(await status.evaluate(el => getComputedStyle(el).animationName !== 'none'), !touch);
    await action('Tout reprendre');
    await status.filter({ hasNotText: 'En pause' }).waitFor();
    const initial = await status.innerText();
    await status.filter({ hasNotText: initial }).waitFor({ timeout: 9000 });
    assert.equal(await first.evaluate(el => el.offsetHeight), height);
    await activate(first.getByRole('button', { name: 'Chat' }));
    await first.locator('.agent-messages').waitFor();
    await activate(first.getByRole('button', { name: 'Chat' }));
    await first.locator('.agent-messages').waitFor({ state: 'detached' });

    if (touch) await trigger.tap();
    else await trigger.press('Enter');
    await composer.locator('input:focus').waitFor();
    await field.fill('   ');
    assert.ok(await submit.isDisabled());
    await field.press('Enter');
    await field.fill('Brouillon');
    await field.press('Escape');
    await composer.locator('.motion-inline-composer-trigger:focus').waitFor();
    assert.equal(await board.getByRole('article').count(), 2);

    await activate(trigger);
    await composer.locator('input:focus').waitFor();
    await field.fill('  Vérifier la commande  ');
    await activate(toggle);
    await board.locator('.agent-header .motion-stack-more').filter({ hasText: '+2' }).waitFor();
    await page.waitForFunction(() => {
        const body = document.querySelector('#layout-agents .agent-body');
        return body.inert && body.offsetHeight === 0;
    });
    assert.equal(await field.evaluate(el => { el.focus(); return document.activeElement === el; }), false);
    await activate(toggle);
    // While the panel is inert the field cannot take focus, and Enter would fold it again.
    await board.locator('.agent-body:not([inert])').waitFor();
    assert.equal(await field.inputValue(), '  Vérifier la commande  ');
    if (touch) await submit.tap();
    else await field.press('Enter');
    await board.getByRole('heading', { name: 'Vérifier la commande', exact: true }).waitFor();
    await composer.locator('.motion-inline-composer-trigger:focus').waitFor();
    assert.equal(await board.getByRole('article').count(), 3);
    assert.equal(await board.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    console.log('Agents : statuts, pause, discussion, repli, brouillon et ajout', touch ? 'au toucher' : 'au clavier');
};
