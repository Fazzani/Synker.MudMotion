const assert = require('node:assert/strict');

const sampleByTitle = (page, title) => page.locator('.interaction-sample')
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) });

async function editSample(page, sample, code, check) {
    const input = sample.locator('textarea');
    await sample.getByRole('button', { name: 'Code', exact: true }).click();
    const original = await input.inputValue();
    try {
        await input.fill(code);
        await check(sample.locator('.interaction-stage'));
        assert.equal(await sample.locator('.snippet-error').textContent(), '');
    } finally {
        await sample.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await page.waitForFunction(({ id, original }) => document.getElementById(id).value === original,
            { id: await input.getAttribute('id'), original });
        await sample.getByRole('button', { name: 'Masquer', exact: true }).click();
    }
}

async function checkNativeControls(page, reduced) {
    const stage = sampleByTitle(page, 'Contrôles natifs').locator('.interaction-stage');
    const checkbox = stage.getByRole('checkbox', { name: 'Ouvert le dimanche' });
    // This observer is created after the module's observer, so it runs while the pop is still playing.
    const popCount = () => page.evaluate(() => window.__motionPop);
    await page.evaluate(() => {
        window.__motionPop = null;
        new MutationObserver(changes => {
            const control = changes.map(change => change.target).find(el => el.classList?.contains('mud-ripple-checkbox'));
            if (control) window.__motionPop = control.querySelector('svg').getAnimations().length;
        }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    });
    await checkbox.focus();
    await checkbox.press('Space');
    await stage.locator('.mud-checkbox .mud-checkbox-false').waitFor();
    assert.equal(await popCount(), reduced ? 0 : 1);
    assert.ok(await checkbox.evaluate(el => el === document.activeElement));
    await checkbox.press('Space');
    await stage.locator('.mud-checkbox .mud-checkbox-true').waitFor();

    await stage.getByRole('radio', { name: 'Lille' }).check();
    await stage.locator('.mud-radio .mud-checked').filter({ has: page.locator('input') }).last().waitFor();

    const field = stage.getByRole('textbox', { name: 'Nom du responsable' });
    await field.fill('Lyon');
    await field.fill('');
    await field.blur();
    await stage.getByText('Saisissez un nom.', { exact: true }).waitFor();
    const box = stage.locator('.mud-input.mud-input-error');
    assert.equal(await box.evaluate(el => getComputedStyle(el).animationName), reduced ? 'none' : 'motion-field-reject');
    await field.fill('Lyon');
    await field.blur();
    await box.waitFor({ state: 'detached' });

    if (!reduced) {
        // MotionScope Effects="false" stops the pop and settles native surfaces at once.
        await page.getByText('Effets activés', { exact: true }).click();
        await stage.locator('.motion-scope[data-motion-effects="off"]').waitFor();
        await page.evaluate(() => { window.__motionPop = null; });
        await checkbox.click();
        await page.waitForFunction(() => window.__motionPop !== null);
        assert.equal(await popCount(), 0);
        assert.equal(await stage.locator('.mud-input').evaluate(el => getComputedStyle(el).getPropertyValue('--mt-duration-enter').trim()), '0s');
        await page.getByText('Effets activés', { exact: true }).click();
        await stage.locator('.motion-scope[data-motion-effects="on"]').waitFor();
        await checkbox.click();
    }
}

async function checkPresence(page, reduced) {
    const stage = sampleByTitle(page, 'Entrée et sortie').locator('.interaction-stage');
    const toggle = stage.getByRole('button', { name: /le message$/ });
    const presence = stage.locator('.motion-presence');
    const message = stage.getByText('Les livraisons sont suspendues les jours fériés.', { exact: true });
    await message.waitFor();
    assert.equal(await presence.getAttribute('data-enter'), null);

    await toggle.click();
    await stage.locator('.motion-presence[data-state="exiting"][inert]').waitFor();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await toggle.textContent(), 'Afficher le message');
    await presence.waitFor({ state: 'detached' });

    await toggle.click();
    if (!reduced) {
        // Hold the opening frame while Chrome commits both words.
        await presence.evaluate(el => {
            const rows = el.getAnimations().find(a => a.transitionProperty === 'grid-template-rows');
            rows.pause();
            rows.currentTime = 0;
            const field = document.createElement('textarea');
            el.querySelector('.motion-presence-content').prepend(field);
            field.focus();
        });
        const cdp = await page.context().newCDPSession(page);
        for (const text of ['café ', 'noir']) {
            await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
            await cdp.send('Input.insertText', { text });
        }
        await cdp.detach();
        assert.equal(await presence.locator('textarea').inputValue(), 'café noir');
        await presence.evaluate(el => {
            el.querySelector('textarea').remove();
            el.getAnimations().forEach(a => a.play());
        });
    }
    await stage.locator('.motion-presence[data-state="visible"][data-enter="true"]').waitFor();
    await message.waitFor();

    // Showing the message again during the exit keeps the same element and reverses it.
    await toggle.click();
    await stage.locator('.motion-presence[data-state="exiting"]').waitFor();
    await toggle.click();
    await stage.locator('.motion-presence[data-state="visible"]:not([inert])').waitFor();
    await page.waitForTimeout(400);
    assert.equal(await presence.count(), 1);
    assert.equal(await presence.evaluate(el => getComputedStyle(el).opacity), '1');
    assert.ok(await toggle.evaluate(el => el === document.activeElement));
    if (reduced) assert.equal(await presence.evaluate(el => getComputedStyle(el).scale), 'none');
}

async function checkDrivenStates(page) {
    const spinner = sampleByTitle(page, 'Du cercle à la coche');
    await editSample(page, spinner, `
        <SpinnerToCheck Busy="true" Effects="true" />
        <SpinnerToCheck Succeeded="false" ErrorLabel="Adresse introuvable" Effects="true" />
        <SpinnerToCheck Succeeded="true" Effects="true" />`, async stage => {
        // Wait for the edited preview: the original example renders a single spinner.
        await stage.locator('.motion-spinner-check').nth(2).waitFor();
        const [busy, failed, done] = await stage.locator('.motion-spinner-check').all();
        assert.equal(await busy.getAttribute('data-state'), 'running');
        assert.ok(await busy.getByRole('button').isDisabled());
        assert.equal(await failed.getAttribute('data-state'), 'error');
        await failed.getByRole('status').getByText('Adresse introuvable', { exact: true }).waitFor();
        await failed.locator('.motion-spinner-check-cross').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)));
        assert.equal(await failed.locator('.motion-spinner-check-cross').evaluate(el => getComputedStyle(el).opacity), '1');
        assert.equal(await failed.locator('.motion-spinner-check-stroke').evaluate(el => getComputedStyle(el).opacity), '0');
        assert.equal(await done.getAttribute('data-state'), 'complete');
        await done.getByRole('status').getByText('Vérification terminée', { exact: true }).waitFor();
    });

    const thinking = sampleByTitle(page, 'Étapes de préparation');
    await editSample(page, thinking, `
        <ThinkingStates Busy="true" Step="1" Effects="true" />
        <ThinkingStates Step="1" Succeeded="false" Effects="true" />`, async stage => {
        await stage.locator('.motion-thinking').nth(1).waitFor();
        const [running, failed] = await stage.locator('.motion-thinking').all();
        assert.equal(await running.getAttribute('data-state'), 'running');
        await running.getByRole('status').getByText('Vérification', { exact: true }).waitFor({ state: 'attached' });
        assert.ok(await running.getByRole('button').isDisabled());
        assert.equal(await failed.getAttribute('data-state'), 'error');
        await failed.getByRole('status').getByText('Échec de la préparation', { exact: true }).waitFor({ state: 'attached' });
    });
}

module.exports = async function checkNativeMotion(page, reduced = false) {
    await checkNativeControls(page, reduced);
    await checkPresence(page, reduced);
    if (!reduced) await checkDrivenStates(page);
    console.log(`Contrôles natifs, présence et états pilotés vérifiés, mouvement ${reduced ? 'réduit' : 'actif'}.`);
};
