const assert = require('node:assert/strict');

async function checkSnippets(page, gallery) {
    assert.equal(await page.getByRole('link', { name: 'Éditeur' }).count(), 0);
    assert.equal(await gallery.locator('.transitions-panel').count(), 0);
    const allSamples = gallery.locator('.interaction-sample');
    const samples = gallery.locator('.core-samples .interaction-sample');
    assert.equal(await allSamples.count(), 48);
    assert.equal(await gallery.locator('.layout-samples .interaction-sample').count(), 5);
    assert.equal(await gallery.locator('.chart-samples .interaction-sample').count(), 7);
    assert.equal(await gallery.locator('.action-samples .interaction-sample').count(), 8);
    assert.equal(await samples.count(), 11);
    assert.equal(await gallery.locator('.catalog-samples .interaction-sample').count(), 15);
    assert.equal(await gallery.locator('.effect-samples .interaction-sample').count(), 2);

    for (const sample of await allSamples.all()) {
        const title = await sample.locator(':scope > h2').textContent();
        const panel = sample.locator('.snippet-panel');
        const input = panel.getByRole('textbox', { name: `Code de ${title}`, exact: true });
        await sample.locator('.interaction-stage').waitFor();
        await panel.getByRole('button', { name: 'Code', exact: true }).click();
        await input.waitFor();
        const original = await input.inputValue();
        assert.match(original, /^\s*<\w+\b[\s\S]*\bEffects="true"/);
        await input.fill('<GetProButton Effects="false">Test ' + title.replaceAll('&', '&amp;') + '</GetProButton>');
        await sample.getByRole('button', { name: `Test ${title}`, exact: true }).waitFor();
        await panel.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await page.waitForFunction(({ id, original }) => document.getElementById(id).value === original,
            { id: await input.getAttribute('id'), original });
        assert.equal(await panel.locator('.snippet-error').textContent(), '');
        await panel.getByRole('button', { name: 'Masquer', exact: true }).click();
        await input.waitFor({ state: 'hidden' });
    }

    const changes = [
        ['Color.Error', 'Color.Success', '.notification-count.mud-theme-success'],
        ['Tirer un nombre', 'Relancer', 'button:has-text("Relancer")'],
        ['Icône de fermeture', 'Fermer le menu', '[aria-label="Fermer le menu"]'],
        ['J’aime', 'Favori', 'button:has-text("Favori")'],
        ['Déposer ici', 'Arrivée', '[data-physics-target]:has-text("Arrivée")'],
        ['Belvédère', 'Sommet', 'strong:has-text("Sommet")'],
        ['Limit="4"', 'Limit="3"', '.motion-avatar-face:has-text("+3")'],
        ['Label="Invités"', 'Label="Participants"', '[role=list][aria-label="Participants"]'],
        ['Copier le code de réservation', 'Copier le numéro', '[aria-label="Copier le numéro"]'],
        ['Panneau latéral', 'Explorateur', '[aria-label="Explorateur"]'],
        ['Réserver une table', 'Réserver un vélo', '.motion-morph-button:has-text("Réserver un vélo")']
    ];
    for (const [index, [from, to, selector]] of changes.entries()) {
        const sample = samples.nth(index);
        await sample.getByRole('button', { name: 'Code', exact: true }).click();
        const input = sample.locator('textarea');
        const code = await input.inputValue();
        assert.ok(code.includes(from));
        await input.fill(code.replace(from, to));
        await sample.locator('.interaction-stage').locator(selector).waitFor();
        assert.equal(await sample.locator('.snippet-error').textContent(), '');
    }
    const like = samples.nth(3);
    const button = like.getByRole('button', { name: 'Favori', exact: true });
    await button.click();
    await like.locator('#like-button[aria-pressed=true]').waitFor();
    const input = like.locator('textarea');
    const filled = (await input.inputValue()).replace('Variant.Outlined', 'Variant.Filled');
    await input.fill(filled);
    await button.and(like.locator('.mud-button-filled')).waitFor();

    const replacement = '<MorphIconButton Label="Basculer" Effects="true" />';
    await input.fill(replacement);
    const changedComponent = like.getByRole('button', { name: 'Basculer', exact: true });
    await changedComponent.press('Enter');
    await changedComponent.and(like.locator('[aria-pressed=true]')).waitFor();

    // Keep the user's clipboard intact while exercising both browser outcomes.
    await page.evaluate(() => {
        window.copiedSnippets = [];
        Object.defineProperty(navigator, 'clipboard', { configurable: true,
            value: { writeText: async text => { window.copiedSnippets.push(text); } } });
    });
    const copy = like.getByRole('button', { name: 'Copier le code' });
    try {
        await copy.press('Enter');
        await like.getByText('Copié', { exact: true }).waitFor();
        assert.deepEqual(await page.evaluate(() => window.copiedSnippets), [replacement]);
        await copy.click();
        await page.waitForFunction(() => window.copiedSnippets.length === 2);
        assert.deepEqual(await page.evaluate(() => window.copiedSnippets), [replacement, replacement]);
        await like.locator('snippet-copy[data-state=idle]').waitFor();
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied'); }; });
        await copy.click();
        await like.getByText('Copie refusée').waitFor();
    } finally {
        await page.evaluate(() => { delete navigator.clipboard; delete window.copiedSnippets; });
    }

    for (const invalid of ['<LikeButton', '<script>test</script>', '<LikeButton OnClick="Unknown" />']) {
        await input.fill(invalid);
        await like.locator('.snippet-error:not(:empty)').waitFor();
        assert.ok(await changedComponent.isVisible());
    }
    // One attribute must not make the server render thousands of elements.
    for (const [accepted, refused, message] of [
        ['<MudRating MaxValue="20" />', '<MudRating MaxValue="21" />', '20 étoiles'],
        ['<MudSlider TickMarks="true" Max="1000" Step="10" />', '<MudSlider TickMarks="true" Max="1000" Step="9" />', '100 graduations']
    ]) {
        await input.fill(accepted);
        await like.locator('.snippet-error:empty').waitFor({ state: 'attached' });
        await input.fill(refused);
        await like.locator('.snippet-error').getByText(message).waitFor();
    }
    await like.getByRole('button', { name: 'Réinitialiser le code' }).click();
    await like.getByRole('button', { name: 'J’aime', exact: true }).waitFor();
    assert.equal(await like.locator('.snippet-error').textContent(), '');
    assert.ok(await samples.nth(5).getByText('Sommet', { exact: true }).isVisible());
    console.log('Exemples éditables : texte, paramètres, balise, événements, copie, erreur et réinitialisation vérifiés.');
}

module.exports = async function checkInteractions(page) {
    await page.getByRole('tab', { name: 'Interactions', exact: true, selected: true }).waitFor();
    const gallery = page.locator('main.interactions');
    await gallery.getByRole('heading', { name: 'Interactions', exact: true }).waitFor();
    const core = gallery.locator('.core-samples');
    assert.equal(await core.locator('.interaction-sample h2').count(), 11);

    const notify = gallery.getByRole('button', { name: 'Ajouter une notification' });
    assert.equal(await notify.locator('.notification-ring, .notification-arrive').count(), 0);
    const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    for (const count of [2, 3]) {
        await notify.press('Enter');
        await gallery.getByText(`${count} notifications`, { exact: true }).waitFor();
        assert.equal(await gallery.locator('.notification-count').textContent(), String(count));
        for (const name of ['notification-ring', 'notification-arrive']) {
            assert.equal(await notify.locator(`.${name}`).evaluate(el => getComputedStyle(el).animationName), reduced ? 'none' : name);
        }
        assert.ok(await notify.evaluate(el => el === document.activeElement));
    }

    const spin = gallery.getByRole('button', { name: 'Tirer un nombre' });
    const drum = gallery.locator('.counter-drum');
    const counter = core.locator('.interaction-sample').filter({ has: page.locator('.counter-sample') });
    const checkNumber = async expected => {
        await counter.locator('output .mud-sr-only').filter({ hasText: new RegExp(`^${expected}$`) }).waitFor();
        const digits = await drum.evaluateAll(elements => elements.map(el => Number(el.style.getPropertyValue('--step')) % 10).join(''));
        assert.equal(digits, expected);
    };
    await checkNumber('12500');
    const draw = async () => {
        const previous = await drum.first().getAttribute('style');
        await spin.press('Enter');
        await page.waitForFunction(oldStyle =>
            document.querySelector('.counter-drum').getAttribute('style') !== oldStyle, previous);
    };
    await draw();
    await draw();
    await page.waitForFunction(() => Array.from(document.querySelectorAll('.counter-drum'))
        .every(el => el.getAnimations().every(animation => animation.playState === 'finished')));
    const drawn = await gallery.locator('output[aria-label="Numéro tiré"] .mud-sr-only').textContent();
    assert.match(drawn, /^\d{3}$/);
    await checkNumber(drawn);

    await counter.getByRole('button', { name: 'Code', exact: true }).click();
    const editor = counter.locator('textarea');
    for (const [parameters, expected] of [
        ['Value="2147483647"', '2147483647'],
        ['Value="42"', '042'],
        ['Value="42" MinDigits="5"', '00042'],
        ['Value="42" MinDigits="1"', '42'],
        ['Value="-1" MinDigits="0"', '0'],
        ['Value="0" MinDigits="100"', '0000000000']
    ]) {
        await editor.fill(`<SpinningCounter ${parameters} ButtonText="" />`);
        await checkNumber(expected);
        assert.ok(await counter.locator('output').evaluate(el => el.offsetWidth > 0 && el.offsetWidth <= el.parentElement.clientWidth));
    }
    await counter.getByRole('button', { name: 'Réinitialiser le code' }).click();
    await checkNumber('12500');
    await counter.getByRole('button', { name: 'Masquer', exact: true }).click();

    const morph = gallery.locator('#icon-morph-button');
    const shape = gallery.locator('.icon-morph-path');
    const menuPath = await shape.getAttribute('d');
    await morph.press('Enter');
    await gallery.locator('#icon-morph-button[aria-pressed="true"]').waitFor();
    assert.notEqual(await shape.getAttribute('d'), menuPath);
    await morph.press('Enter');
    await gallery.locator('#icon-morph-button[aria-pressed="false"]').waitFor();
    assert.equal(await shape.getAttribute('d'), menuPath);

    const like = gallery.getByRole('button', { name: 'J’aime', exact: true });
    for (const pressed of [true, false, true]) {
        await like.press('Space');
        await gallery.locator(`#like-button[aria-pressed="${pressed}"]`).waitFor();
    }
    await page.waitForFunction(() => document.querySelector('#like-button').getAnimations({ subtree: true })
        .every(animation => animation.playState === 'finished'));

    const tile = gallery.locator('[data-physics-tile]');
    await tile.scrollIntoViewIfNeeded();
    const start = await tile.boundingBox();
    const destination = await gallery.locator('[data-physics-target]').boundingBox();
    assert.ok(start && destination);
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, { steps: 8 });
    await gallery.locator('[data-physics-drag][data-hover-target]').waitFor();
    await page.mouse.up();
    await gallery.locator('[data-physics-drag][data-placed="true"] [data-physics-tile]:not([data-moving])').waitFor();
    await gallery.getByText('Image déposée', { exact: true }).waitFor();
    assert.ok(Math.abs((await tile.boundingBox()).x - destination.x) < 1);
    await tile.press('Enter');
    await gallery.locator('[data-physics-drag][data-placed="false"] [data-physics-tile]:not([data-moving])').waitFor();
    await gallery.getByText('Image dans la zone de départ', { exact: true }).waitFor();
    assert.ok(Math.abs((await tile.boundingBox()).x - start.x) < 1);

    const tilt = gallery.locator('[data-physics-tilt]');
    const tiltCard = gallery.locator('[data-physics-tilt-card]');
    const tiltAngle = () => tiltCard.evaluate(el => el.style.getPropertyValue('--physics-rotate-y'));
    await tilt.press('ArrowRight');
    await gallery.locator('[data-physics-tilt][data-tilting="true"]').waitFor();
    assert.equal(await tiltAngle(), '13deg');
    await tilt.press('ArrowLeft');
    assert.equal(await tiltAngle(), '-13deg');
    await tilt.press('Escape');
    await gallery.locator('[data-physics-tilt]:not([data-tilting])').waitFor();
    assert.equal(await tiltAngle(), '');

    const effectsSwitch = gallery.getByText('Effets activés', { exact: true });
    await effectsSwitch.click();
    await core.locator('[data-effects="false"]:has(> .notification-bell)').waitFor();
    const agents = gallery.locator('#layout-agents');
    await agents.locator('.motion-inline-composer[data-effects=off]').waitFor();
    const activity = agents.locator('.motion-status-text__value').first();
    assert.equal(await activity.evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await agents.locator('.agent-ring').evaluate(el => getComputedStyle(el).animationName), 'none');
    await notify.press('Enter');
    await gallery.getByText('4 notifications', { exact: true }).waitFor();
    await draw();
    await morph.press('Enter');
    await gallery.locator('#icon-morph-button[aria-pressed="true"] [data-motion="off"]').waitFor();
    await like.press('Space');
    await gallery.locator('#like-button[aria-pressed="false"][data-motion="off"]').waitFor();
    await tile.press('Space');
    await gallery.locator('[data-physics-drag][data-placed="true"] [data-physics-tile]:not([data-moving])').waitFor();
    await tilt.press('ArrowRight');
    assert.equal(await tiltCard.evaluate(el => getComputedStyle(el).transform), 'none');
    await tilt.press('Escape');
    await effectsSwitch.click();
    await core.locator('[data-effects="true"]:has(> .notification-bell)').waitFor();
    console.log('Interactions: notification, compteur, icône, cœur, glisser-déposer et inclinaison vérifiés.');
    await checkSnippets(page, gallery);
};
