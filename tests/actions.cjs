const assert = require('node:assert/strict');

module.exports = async function checkActions(page, reduced = false) {
    const area = page.locator('.action-samples');
    const pro = area.getByRole('button', { name: 'Passer à Pro', exact: true });
    await pro.press('Enter');
    await pro.locator('.motion-pro-flash').waitFor({ state: 'attached' });
    const orbit = await pro.locator('.motion-pro-light').evaluate(el => getComputedStyle(el, '::before').animationName);
    assert.equal(orbit, reduced ? 'none' : 'pro-orbit');
    if (!reduced) {
        await pro.hover();
        await page.waitForFunction(() => getComputedStyle(document.querySelector('.motion-pro-light')).opacity === '1');
    }

    const menu = area.locator('.gooey-plus');
    const trigger = menu.locator('.gooey-plus-trigger');
    await trigger.press('Enter');
    await menu.locator('[aria-expanded=true]').waitFor();
    await page.keyboard.press('Tab');
    await menu.locator('.gooey-plus-action:focus').waitFor();
    await page.keyboard.press('Escape');
    await menu.locator('[aria-expanded=false]:focus').waitFor();
    if (reduced) await trigger.tap();
    else await trigger.click();
    await menu.getByRole('button', { name: 'Partager' }).click();
    await menu.locator('.gooey-plus-status').getByText('Partager').waitFor();
    await menu.locator('[aria-expanded=false]:focus').waitFor();

    const burst = area.getByRole('button', { name: 'Lancer les confettis' });
    await burst.press('Enter');
    await burst.press('Enter');
    await area.locator('.confetti-status').getByText(/2/).waitFor();
    if (!reduced) {
        assert.equal(await area.locator('.confetti-piece').count(), 28);
        assert.equal(await area.locator('.confetti-piece').first().evaluate(el => getComputedStyle(el).animationName), 'motion-confetti');
    }
    const poses = area.getByRole('region', { name: 'États de la mascotte' });
    assert.equal(await area.locator('.motion-mascot').count(), 1);
    const mascot = poses.locator('.motion-mascot');
    await mascot.scrollIntoViewIfNeeded();
    await mascot.locator('canvas').waitFor();
    assert.equal(await mascot.getAttribute('aria-hidden'), 'true');
    await mascot.and(page.locator(`[data-motion-effects=on][data-animating=${!reduced}]`)).waitFor();
    const selectState = poses.getByRole('combobox', { name: 'État de la mascotte' });
    assert.ok(Math.abs((await poses.boundingBox()).width - (await area.boundingBox()).width) < 2);
    const preview = await mascot.boundingBox();
    const control = await selectState.boundingBox();
    assert.ok(page.viewportSize().width < 768 ? preview.y < control.y : preview.x + preview.width < control.x);
    await selectState.press('Enter');
    await page.locator('.mud-popover-open').getByText('En attente', { exact: true }).waitFor();
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');
    await poses.locator('[data-mascot-state=idle]').waitFor();
    for (const [label, state] of [['Endormie', 'sleeping'], ['Erreur', 'error'], ['Au travail', 'working'], ['Réussite', 'success']]) {
        await selectState.click();
        await page.locator('.mud-popover-open').getByText(label, { exact: true }).click();
        await poses.locator(`[data-mascot-state=${state}]`).waitFor();
    }
    await poses.getByRole('status').filter({ hasText: 'Réussite' }).waitFor();
    for (const [label, option] of [['Forme', 'Étoile'], ['Texture', 'Plastique'], ['Couleur', 'Principale']]) {
        await poses.getByRole('combobox', { name: label, exact: true }).click();
        await page.locator('.mud-popover-open').getByText(option, { exact: true }).click();
    }
    await mascot.and(page.locator('[data-shape=star][data-texture=plastic][data-color=primary]')).waitFor();
    await poses.getByRole('slider').press('End');
    await poses.getByText('Taille · 160 px').waitFor();
    await poses.getByRole('button', { name: 'Code', exact: true }).click();
    const code = await poses.locator('textarea').inputValue();
    for (const value of ['MascotState.Success', 'MascotShape.Star', 'MascotTexture.Plastic', 'Color.Primary', 'Size="160"']) {
        assert.ok(code.includes(value));
    }
    // A control changes its own attribute and leaves the rest of the edited code alone.
    const editor = poses.locator('textarea');
    await editor.fill(code + '\n<LikeButton>Mon ajout</LikeButton>');
    await poses.getByRole('button', { name: 'Mon ajout' }).waitFor();
    await selectState.click();
    await page.locator('.mud-popover-open').getByText('Erreur', { exact: true }).click();
    await poses.locator('[data-mascot-state=error]').waitFor();
    assert.equal(await poses.getByRole('button', { name: 'Mon ajout' }).count(), 1, 'The edited code was replaced');
    assert.match(await editor.inputValue(), /MascotState\.Error[^]*Mon ajout/);
    await poses.getByRole('button', { name: 'Réinitialiser le code' }).click();
    await poses.getByRole('button', { name: 'Mon ajout' }).waitFor({ state: 'detached' });
    await poses.getByRole('button', { name: 'Masquer', exact: true }).click();
    await selectState.click();
    await page.locator('.mud-popover-open').getByText('Au travail', { exact: true }).click();
    await poses.locator('[data-mascot-state=working]').waitFor();
    const animate = poses.getByRole('switch', { name: 'Animer la mascotte' });
    const effects = page.locator('.page-heading').getByRole('switch');
    for (const toggle of [animate, effects]) {
        await toggle.click();
        await mascot.scrollIntoViewIfNeeded();
        await mascot.and(page.locator('[data-motion-effects=off][data-animating=false]')).waitFor();
        await toggle.click();
        await mascot.scrollIntoViewIfNeeded();
        await mascot.and(page.locator(`[data-motion-effects=on][data-animating=${!reduced}]`)).waitFor();
    }
    const matrix = area.locator('.matrix-dot-loader');
    const dots = matrix.locator('.matrix-dot');
    assert.equal(await dots.count(), 16);
    const patterns = new Set();
    for (let index = 0; index < 4; index++) {
        await matrix.getByRole('button', { name: 'Démarrer' }).click();
        await matrix.getByText('Chargement en cours…').waitFor();
        patterns.add(await dots.evaluateAll(nodes => nodes.map(el => el.style.getPropertyValue('--matrix-delay')).join(',')));
        assert.equal(await dots.first().evaluate(el => getComputedStyle(el).animationName), reduced ? 'none' : 'motion-matrix-pulse');
        await matrix.getByRole('button', { name: 'Arrêter' }).click();
    }
    assert.equal(patterns.size, 4);
    {
        const sample = area.locator('.interaction-sample').filter({ has: page.locator('.matrix-dot-loader') });
        await sample.getByRole('button', { name: 'Code', exact: true }).click();
        const input = sample.locator('textarea');
        await input.fill((await input.inputValue()).replace('Pattern="0"', 'Pattern="0" Loading="true" Failed="true" ShowControls="false"'));
        const failed = sample.locator('.matrix-dot-loader[data-failed=true][data-loading=false]');
        await failed.getByText('Échec du chargement').waitFor();
        assert.equal(await failed.getByRole('button').count(), 0);
        assert.equal(await failed.evaluate(el => getComputedStyle(el).minBlockSize), '0px');
        assert.equal(await failed.locator('.matrix-dot').first().evaluate(el => getComputedStyle(el).animationName), 'none');
        await sample.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await sample.getByRole('button', { name: 'Masquer', exact: true }).click();
    }

    const spinner = area.locator('.motion-spinner-check');
    const thinking = area.locator('.motion-thinking');
    for (const widget of [spinner, thinking]) {
        const run = widget.getByRole('button');
        await run.click();
        await widget.and(area.locator('[data-state=running]')).waitFor();
        await run.click();
        await widget.and(area.locator('[data-state=idle]')).waitFor();
        await run.click();
    }
    await thinking.locator('.motion-thinking-current').getByText('Vérification des données').waitFor();
    await spinner.getByText('Vérification terminée').waitFor();
    await thinking.locator('.motion-thinking-current').getByText('Assemblage du résultat').waitFor();
    await thinking.locator('.motion-thinking-current').getByText('Aperçu prêt').waitFor();
    if (!reduced) {
        const sample = area.locator('.interaction-sample').filter({ has: page.locator('.confetti-burst') });
        await sample.getByRole('button', { name: 'Code', exact: true }).click();
        const input = sample.locator('textarea');
        await input.fill((await input.inputValue()).replace('ParticleCount="28"', 'ParticleCount="12"'));
        await sample.locator('.confetti-status').getByText(/0/).waitFor();
        await burst.click();
        await sample.locator('.confetti-piece').first().waitFor({ state: 'attached' });
        assert.equal(await sample.locator('.confetti-piece').count(), 12);
        await sample.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await sample.getByRole('button', { name: 'Masquer', exact: true }).click();
    }
    console.log(`Motte, six autres interactions et quatre motifs vérifiés, mouvement ${reduced ? 'réduit' : 'actif'}.`);
};
