const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');

const origin = process.env.MOTION_LAB_URL || 'http://127.0.0.1:5187';
const screenshotDir = process.env.MOTION_LAB_SCREENSHOTS;
const catalogBeam = '.catalog-samples .beam-track';
const effectBeam = '.effect-samples .beam-track';

async function checkBeam(page, selector) {
    const angle = await page.locator(selector).evaluate(el => getComputedStyle(el).getPropertyValue('--beam-angle-playbook'));
    await page.waitForFunction(({ selector, angle }) => {
        const el = document.querySelector(selector);
        const edge = getComputedStyle(el, '::after');
        return getComputedStyle(el).getPropertyValue('--beam-angle-playbook') !== angle &&
            edge.maskImage !== 'none' && Number(edge.opacity) > .8;
    }, { selector, angle });
}

async function checkNavigation(page) {
    await page.goto(origin);
    await page.getByRole('heading', { name: 'MudMotion', exact: true, level: 1 }).waitFor();
    const focusedTitle = page.locator('h1:focus');
    assert.equal(await focusedTitle.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    const nav = page.getByRole('navigation');
    const language = page.locator('.language-picker');
    await page.locator('html[lang=en]').waitFor();
    await language.getByRole('tab', { name: 'EN', selected: true }).waitFor();
    assert.deepEqual(await nav.getByRole('tab').allTextContents(), ['Home', 'Interactions', 'Generative UI']);
    await page.getByRole('tab', { name: 'NuGet package', selected: true }).waitFor();
    const install = page.locator('#Terminal');
    assert.equal((await install.textContent()).trim(), 'dotnet add package Synker.MudMotion');
    await page.getByText(`© ${new Date().getUTCFullYear()} Synker`, { exact: true }).waitFor();

    const theme = page.locator('.theme-toggle');
    await theme.getByRole('button', { name: 'Switch to light mode' }).press('Enter');
    await page.locator('.preview-shell[data-theme=light]').waitFor();
    await page.reload();
    await page.locator('.preview-shell[data-theme=light]').waitFor();
    await theme.getByRole('button', { name: 'Switch to dark mode' }).click();
    await page.locator('.preview-shell[data-theme=dark]').waitFor();

    const interactions = nav.getByRole('tab', { name: 'Interactions', exact: true });
    await interactions.click();
    await page.waitForURL('**/interactions');
    await page.getByRole('heading', { name: 'Get Pro button', exact: true }).waitFor();
    assert.equal(await focusedTitle.evaluate(el => getComputedStyle(el).outlineStyle), 'none');
    await language.getByRole('tab', { name: 'FR' }).click();
    await page.locator('html[lang=fr]').waitFor();
    assert.equal(new URL(page.url()).pathname, '/interactions');
    await page.reload();
    await page.locator('html[lang=fr]').waitFor();
    await language.getByRole('tab', { name: 'FR', selected: true }).waitFor();
    await page.getByRole('heading', { name: 'Bouton Passer à Pro', exact: true }).waitFor();
    await nav.getByRole('tab', { name: 'Accueil' }).click();
    await page.waitForURL(origin + '/');
    await page.locator('.setup').waitFor();

    const repository = page.getByRole('link', { name: /Dépôt GitHub/ });
    assert.equal(await repository.getAttribute('href'), 'https://github.com/Fazzani/Synker.MudMotion');
    assert.equal(await repository.getAttribute('target'), '_blank');
    await repository.locator('svg').waitFor();
    assert.deepEqual(await nav.getByRole('tab').allTextContents(), ['Accueil', 'Interactions', 'Generative UI']);
    assert.equal(await page.locator('.interaction-sample').count(), 0);
    const nuget = page.getByRole('tab', { name: 'Paquet NuGet' });
    await page.getByRole('tab', { name: 'Paquet NuGet', selected: true }).waitFor();
    assert.equal((await install.textContent()).trim(), 'dotnet add package Synker.MudMotion');
    await page.getByRole('tab', { name: 'Projet local' }).click();
    await install.waitFor({ state: 'detached' });
    await page.locator('#local-project').waitFor();
    await nuget.click();
    await install.waitFor();
    const blocks = page.locator('.setup-code pre');
    assert.equal(await blocks.count(), 6);
    assert.ok(await blocks.evaluateAll(items => items.every(block => {
        const code = block.querySelector('code');
        const copy = block.querySelector('snippet-copy');
        const button = copy.querySelector('button').getBoundingClientRect();
        return copy.dataset.source === code.id && button.left >= code.getBoundingClientRect().right &&
            button.right <= block.getBoundingClientRect().right && button.height <= button.width + 1;
    })));

    await nav.getByRole('tab', { name: 'Interactions', exact: true }).click();
    await page.waitForURL('**/interactions');
    await page.locator('.core-samples .interaction-sample').first().waitFor();
    await repository.waitFor();
    await nav.getByRole('tab', { name: 'Accueil' }).click();
    await page.waitForURL(origin + '/');
    await page.locator('.setup').waitFor();
    await page.goBack();
    await nav.getByRole('tab', { name: 'Interactions', selected: true }).waitFor();
    await page.getByRole('heading', { name: 'Interactions', exact: true, level: 1 }).waitFor();
    const notify = name => page.locator('#notifications').getByRole('button', { name, exact: true }).click();
    const toast = page.locator('#notifications [data-severity][data-id]');
    await notify('Exporter');
    await toast.getByText('Export en cours…').waitFor();
    const id = await toast.getAttribute('data-id');
    await toast.getByText('Export prêt').waitFor();
    assert.equal(await toast.getAttribute('data-id'), id);
    await page.mouse.move(0, 0);
    await toast.waitFor({ state: 'detached' });
    await notify('Enregistrer');
    await notify('Enregistrer');
    await page.locator('#notifications .toast[data-count="2"]').waitFor();
    assert.equal(await toast.count(), 1);
    assert.equal(await toast.evaluate(el => getComputedStyle(el.parentElement).position), 'fixed');
    await notify('Passer hors ligne');
    await notify('Supprimer');
    await toast.nth(2).waitFor();
    assert.equal(await toast.count(), 3);
    await toast.getByText('Annuler', { exact: true }).click();
    await toast.getByText('Brouillon restauré').waitFor();
    await notify('Simuler une erreur');
    await page.locator('#notifications [role=alert]').getByText('Échec de l’envoi').waitFor();
    await page.reload();
    await page.locator('#notifications').waitFor();
    for (const section of ['core-samples', 'catalog-samples', 'effect-samples']) {
        const samples = page.locator(`.${section} .interaction-sample`);
        await samples.first().waitFor();
        const count = await samples.count();
        assert.equal(await samples.locator('h2').count(), count);
        assert.equal(await samples.locator('.interaction-stage').count(), count);
        assert.equal(await samples.locator('.snippet-panel').count(), count);
    }
    assert.equal(await page.getByRole('heading', { name: 'Transitions MudBlazor', exact: true }).count(), 0);
    console.log('Navigation : accueil, installation, choix et persistance de la langue et du thème');
}

async function checkCatalog(page) {
    const catalog = page.locator('.catalog-samples');
    const outlinedSample = catalog.locator('.interaction-sample').filter({ has: page.getByRole('heading', { name: 'Bouton contour', exact: true }) });
    const textSample = catalog.locator('.interaction-sample').filter({ has: page.getByRole('heading', { name: 'Bouton texte', exact: true }) });
    const filledSample = catalog.locator('.interaction-sample').filter({ has: page.getByRole('heading', { name: 'Bouton plein', exact: true }) });
    const contour = outlinedSample.getByRole('button', { name: 'Contour', exact: true });
    await contour.click();
    await outlinedSample.getByText('Activations : 1', { exact: true }).waitFor();
    await checkBeam(page, catalogBeam);
    await outlinedSample.getByText('Désactiver le bouton', { exact: true }).click();
    await contour.and(page.locator('button:disabled')).waitFor();
    await outlinedSample.getByText('Désactiver le bouton', { exact: true }).click();

    const effectsSwitch = page.getByText('Effets activés', { exact: true });
    await effectsSwitch.click();
    await textSample.locator('.component-catalog:not(.catalog-effects)').waitFor();
    const text = textSample.getByRole('button', { name: 'Texte', exact: true });
    await text.press('Enter');
    await textSample.getByText('Activations : 1', { exact: true }).waitFor();
    const activeEffects = button => button.evaluate(el => el.getAnimations({ subtree: true })
        .filter(a => a.animationName?.startsWith('motion-')).map(a => a.animationName));
    assert.deepEqual(await activeEffects(text), []);
    await effectsSwitch.click();
    await textSample.locator('.component-catalog.catalog-effects').waitFor();
    for (const count of [2, 3]) {
        await text.press('Enter');
        await textSample.getByText(`Activations : ${count}`, { exact: true }).waitFor();
        assert.ok((await activeEffects(text)).includes('motion-text-shimmer'));
        assert.equal(await text.evaluate(el => el === document.activeElement), true);
    }
    const filled = filledSample.getByRole('button', { name: 'Plein', exact: true });
    await filled.click();
    await filledSample.getByText('Activations : 1', { exact: true }).waitFor();
    assert.ok((await activeEffects(filled)).includes('motion-shimmer-sweep'));

    const shimmer = catalog.locator('.shimmer-text-sample');
    await shimmer.getByRole('button').click();
    await shimmer.locator('[data-shimmer-state=playing]').waitFor();
    assert.equal(await shimmer.locator('.beam-track').count(), 0);
    await shimmer.getByRole('button').click();
    await shimmer.locator('[data-shimmer-state=paused]').waitFor();
    assert.equal(await shimmer.locator('.text-shimmer').evaluate(el => getComputedStyle(el).animationPlayState), 'paused');

    // MotionFields uses outlined controls. Hosts can also opt in with underlined inputs.
    const underlineShadow = await catalog.locator('.catalog-inputs').evaluate(container => {
        const field = document.createElement('input');
        field.className = 'mud-input mud-input-text mud-input-underline';
        field.style.transition = 'none';
        container.append(field);
        field.focus();
        const shadow = getComputedStyle(field).boxShadow;
        field.remove();
        return shadow;
    });
    assert.equal(underlineShadow, 'none');

    await catalog.getByLabel('Nom du point de vente').fill('Boutique test');
    await catalog.getByText('Boutique test · Lyon', { exact: true }).waitFor();
    await catalog.getByLabel('Ville', { exact: true }).click();
    const menu = page.locator('.motion-gallery-menu.mud-popover-open');
    await menu.waitFor();
    assert.equal(await catalog.locator('.catalog-inputs .mud-input:focus-within').evaluate(el =>
        getComputedStyle(el, '::after').backgroundColor), 'rgba(0, 0, 0, 0)');
    assert.equal(await menu.evaluate(element => {
        const [x, y] = getComputedStyle(element).transformOrigin.split(' ').map(Number.parseFloat);
        const flip = element.dataset.mudpopoverFlip || '';
        return (x > 0) === flip.includes('left') && (y > 0) === flip.includes('top');
    }), true);
    await menu.getByText('Nantes', { exact: true }).click();
    await catalog.getByText('Boutique test · Nantes', { exact: true }).waitFor();
    await catalog.getByText('Afficher la ville dans l’aperçu', { exact: true }).click();
    await catalog.getByText('Boutique test', { exact: true }).waitFor();

    await catalog.getByRole('tab', { name: 'Contact', exact: true }).click();
    await catalog.getByText('Accueil au rez-de-chaussée.', { exact: true }).waitFor();
    const tabs = catalog.locator('.catalog-tabs');
    await tabs.and(page.locator('.motion-tabs-forward')).waitFor();
    assert.equal(await tabs.getByRole('tabpanel').evaluate(el => getComputedStyle(el).animationName),
        'motion-panel-enter');
    await catalog.getByRole('tab', { name: 'Contact', exact: true }).press('ArrowLeft');
    const access = catalog.getByRole('tab', { name: 'Accès', exact: true });
    await page.waitForFunction(el => el === document.activeElement, await access.elementHandle());
    await access.press('Enter');
    await catalog.getByText('Entrée côté place du Marché.', { exact: true }).waitFor();
    await tabs.and(page.locator('.motion-tabs-backward')).waitFor();
    for (let index = 0; index < 4; index++) {
        await catalog.getByRole('button', { name: 'Avancer de 25 %' }).click();
    }
    await catalog.getByText('Aperçu prêt', { exact: true }).waitFor();
    await catalog.getByRole('button', { name: 'Réinitialiser', exact: true }).click();
    await catalog.getByText('Progression de l’aperçu : 0 %', { exact: true }).waitFor();

    const bodyColor = () => page.locator('main').evaluate(el => getComputedStyle(el).color);
    const backdrop = () => page.locator('body').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
    const darkBackdrop = await backdrop();
    assert.match(darkBackdrop, /radial-gradient/);
    const dark = await bodyColor();
    const theme = page.locator('.theme-toggle');
    await theme.getByRole('button', { name: 'Passer au thème clair' }).click();
    await page.waitForFunction(oldColor => getComputedStyle(document.querySelector('main')).color !== oldColor, dark);
    assert.notEqual(await backdrop(), darkBackdrop);
    assert.equal(await page.locator('.interaction-sample .snippet-error:not(:empty)').count(), 0);
    const pill = catalog.locator('.mud-tab-slider');
    await page.waitForFunction(() => {
        const tab = document.querySelector('.catalog-samples .catalog-tabs [role=tab][aria-selected=true]').getBoundingClientRect();
        const slider = document.querySelector('.catalog-samples .catalog-tabs .mud-tab-slider').getBoundingClientRect();
        const track = document.querySelector('.catalog-samples .mud-tabs-tabbar').getBoundingClientRect();
        return Math.abs(tab.x - slider.x) < 2 && Math.abs(tab.width - slider.width) < 2 &&
            Math.abs(track.top + track.height / 2 - slider.top - slider.height / 2) < 1;
    });
    assert.equal(await pill.isVisible(), true);
    await theme.getByRole('button', { name: 'Passer au thème sombre' }).click();
    await page.waitForFunction(oldColor => getComputedStyle(document.querySelector('main')).color === oldColor, dark);
    console.log('Composants : variantes, désactivation, saisie, sélection, onglets, progression, thème clair/sombre');
}

async function checkNativeTabs(page) {
    const sample = page.locator('.catalog-samples .interaction-sample').filter({
        has: page.getByRole('heading', { name: 'Onglets', exact: true })
    });
    const editor = sample.locator('.snippet-panel');
    await editor.getByRole('button', { name: 'Code', exact: true }).click();
    await editor.getByRole('textbox').fill(`
<MotionTabs KeepPanelsAlive="true" LazyLoadPanels="true" ActivePanelIndex="1">
    <MudTabPanel Text="Alpha">Contenu alpha</MudTabPanel>
    <MudTabPanel Text="Bravo">Contenu bravo</MudTabPanel>
    <MudTabPanel Text="Charlie">Contenu charlie</MudTabPanel>
    <MudTabPanel Text="Delta">Contenu delta</MudTabPanel>
</MotionTabs>`);

    const nativeTabs = sample.locator('.motion-tabs-native');
    const panels = nativeTabs.locator('[role=tabpanel]');
    const bravo = nativeTabs.getByText('Contenu bravo', { exact: true });
    await nativeTabs.getByRole('tab', { name: 'Bravo', selected: true }).waitFor();
    await bravo.waitFor();
    assert.equal(await nativeTabs.getByRole('tab').count(), 4);
    assert.equal(await panels.count(), 1);
    await nativeTabs.getByRole('tab', { name: 'Delta', exact: true }).click();
    await nativeTabs.getByText('Contenu delta', { exact: true }).waitFor();
    await bravo.waitFor({ state: 'hidden' });
    assert.equal(await bravo.count(), 1);
    assert.equal(await panels.count(), 2);
    await nativeTabs.getByRole('tab', { name: 'Bravo', exact: true }).press('Enter');
    await bravo.waitFor();
    assert.equal(await panels.count(), 2);
    assert.equal(await editor.locator('.snippet-error').textContent(), '');

    await editor.getByRole('button', { name: 'Réinitialiser le code' }).click();
    await sample.locator('.catalog-tabs').getByRole('tab', { name: 'Contact', exact: true }).waitFor();
    await editor.getByRole('button', { name: 'Masquer', exact: true }).click();
}

async function checkEffects(page) {
    const effects = page.locator('.effect-samples');
    // A visitor scrolling to the last row should still see the beam before clicking.
    await checkBeam(page, effectBeam);
    await effects.getByRole('button', { name: 'Vérifier l’adresse', exact: true }).click();
    await effects.getByText('Vérification en cours…', { exact: true }).waitFor();
    await effects.getByText('Adresse vérifiée', { exact: true }).waitFor();
    await checkBeam(page, effectBeam);
    await effects.getByRole('button', { name: 'Vérifier à nouveau', exact: true }).click();
    await effects.getByText('Vérification en cours…', { exact: true }).waitFor();
    await effects.getByText('Adresse vérifiée', { exact: true }).waitFor();
    await checkBeam(page, effectBeam);

    const northernPin = effects.getByRole('button', { name: 'Lyon Nord', exact: true });
    await northernPin.press('Enter');
    await effects.locator('.glass-copy').getByText('Lyon Nord', { exact: true }).waitFor();
    const sheet = effects.locator('.glass-card');
    const lens = sheet.locator('motion-glass .lg-inner');
    assert.match(await lens.evaluate(el => getComputedStyle(el).backdropFilter), /url\(/);
    assert.equal(await lens.evaluate(el => getComputedStyle(el).borderRadius === getComputedStyle(el.closest('.glass-card')).borderRadius), true);
    const refraction = sheet.locator('feDisplacementMap');
    const atRest = el => Number(el.dataset.rest) > 0 && el.getAttribute('scale') === el.dataset.rest;
    await page.waitForFunction(atRest, await refraction.elementHandle());
    await sheet.locator('.glass-copy').click();
    await page.waitForFunction(el => Number(el.getAttribute('scale')) > Number(el.dataset.rest), await refraction.elementHandle());
    await page.waitForFunction(atRest, await refraction.elementHandle());
    await effects.getByText('Effet verre', { exact: true }).click();
    await effects.locator('.glass-card[data-glass=off]').waitFor();
    assert.equal(await lens.count(), 0);
    await effects.getByText('Effet verre', { exact: true }).click();
    await effects.getByRole('button', { name: 'Fermer la fiche' }).press('Escape');
    await sheet.waitFor({ state: 'hidden' });
    assert.equal(await northernPin.evaluate(el => el === document.activeElement), true);
    await effects.getByRole('button', { name: 'Lyon Centre', exact: true }).click();
    await sheet.waitFor();
    await lens.waitFor();
    assert.equal(await sheet.locator('feDisplacementMap').count(), 1);

    const effectsSwitch = page.getByText('Effets activés', { exact: true });
    await effectsSwitch.click();
    await lens.waitFor({ state: 'detached' });
    assert.equal(await page.locator(effectBeam).evaluate(el => getComputedStyle(el).animationName), 'none');
    await effectsSwitch.click();
    await lens.waitFor();

    if (screenshotDir) {
        await page.screenshot({ path: path.join(screenshotDir, 'interactions-mudblazor.png'), fullPage: true });
    }
    console.log('Effets : vérification et rejeu, sélection et fermeture carte, surface opaque');
}

async function checkReducedMotion(browser) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
        isMobile: true,
        hasTouch: true
    });
    page.setDefaultTimeout(8000);
    await page.goto(`${origin}/interactions`);
    await page.locator('html[lang=en]').waitFor();
    await page.locator('.language-picker').getByRole('tab', { name: 'FR' }).tap();
    await page.locator('html[lang=fr]').waitFor();
    await page.getByRole('heading', { name: 'Interactions', exact: true, level: 1 }).waitFor();
    await require('./actions.cjs')(page, true);
    await require('./native-motion.cjs')(page, true);
    await require('./charts.cjs')(page, true);
    await require('./combobox.cjs')(page, true);
    await require('./morph.cjs')(page, true);
    await require('./avatars.cjs')(page, true);
    await require('./lists.cjs')(page, true);
    await require('./tag-input.cjs')(page, true);
    await require('./morph-button.cjs')(page, true);
    await require('./magnetic-slider.cjs')(page, true);
    await require('./layouts.cjs')(page, true);
    await require('./agent-activity.cjs')(page, true);
    await page.getByRole('button', { name: 'Vérifier l’adresse', exact: true }).tap();
    await page.getByText('Adresse vérifiée', { exact: true }).waitFor();
    assert.equal(await page.locator(effectBeam).evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await page.locator('.effect-samples .glass-card').evaluate(el => getComputedStyle(el).translate), 'none');
    await page.locator('.glass-copy').tap();
    assert.equal(await page.locator('motion-glass').evaluate(el => getComputedStyle(el).scale), 'none');
    assert.equal(await page.locator('feDisplacementMap[data-rest]').count(), 0);
    const tabs = page.locator('.catalog-samples .catalog-tabs');
    await tabs.getByRole('tab', { name: 'Contact', exact: true }).tap();
    await tabs.getByText('Accueil au rez-de-chaussée.', { exact: true }).waitFor();
    assert.equal(await tabs.getByRole('tabpanel').evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await tabs.locator('.mud-tab-slider').evaluate(el => getComputedStyle(el).transitionProperty), 'none');
    await page.getByRole('button', { name: 'Contour', exact: true }).tap();
    assert.equal(await page.locator(catalogBeam).evaluate(el => getComputedStyle(el).animationName), 'none');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
    await page.close();
    console.log('Mobile et mouvement réduit : parcours fonctionnel, faisceau sans déplacement, aucun débordement');
}

(async () => {
    const browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' });
    try {
        const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'no-preference' });
        page.setDefaultTimeout(8000);
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await require('./catalog.cjs')(origin);
        await checkNavigation(page);
        await require('./actions.cjs')(page);
        await checkCatalog(page);
        await require('./control-states.cjs')(page);
        await require('./combobox.cjs')(page);
        await require('./morph.cjs')(page);
        await require('./avatars.cjs')(page);
        await require('./lists.cjs')(page);
        await require('./tag-input.cjs')(page);
        await require('./morph-button.cjs')(page);
        await require('./magnetic-slider.cjs')(page);
        await require('./layouts.cjs')(page);
        await require('./agent-activity.cjs')(page);
        await require('./native-motion.cjs')(page);
        await checkNativeTabs(page);
        await require('./surfaces.cjs')(browser);
        await checkEffects(page);
        await require('./charts.cjs')(page);
        await require('./interactions.cjs')(page);
        await checkReducedMotion(browser);
        await require('./generative.cjs')(browser, origin);
        await require('./focus.cjs')(browser, origin);
        await require('./contrast.cjs')(browser, origin);
        await require('./regressions.cjs')(browser, origin);
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
