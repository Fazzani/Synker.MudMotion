const assert = require('node:assert/strict');

// MotionCombobox: the linked project and repository fields of the "Liste avec recherche" example.
module.exports = async function checkCombobox(page, mobile = false) {
    const sample = page.locator('#combobox');
    await sample.scrollIntoViewIfNeeded();
    const project = sample.getByRole('combobox', { name: 'Projet Azure DevOps' });
    const repository = sample.getByRole('combobox', { name: 'Dépôt' });
    const list = page.locator('.motion-combobox-popover.mud-popover-open');
    const options = list.getByRole('option');
    const status = sample.locator('.motion-combobox-status');
    const summary = sample.locator('.repository-picker-summary');
    const focused = locator => locator.evaluate(el => el === document.activeElement);
    const open = async locator => (mobile ? locator.tap() : locator.click());

    // The example loads the repositories for 700 ms: too short to observe on a busy machine.
    const editor = sample.locator('.snippet-panel');
    const code = editor.getByRole('textbox');
    await editor.getByRole('button', { name: 'Code', exact: true }).click();
    const original = await project.elementHandle();
    await code.fill((await code.inputValue()).replace('<RepositoryPicker', '<RepositoryPicker LoadDelayMs="3000"'));
    await page.waitForFunction(el => !el.isConnected, original);
    await editor.getByRole('button', { name: 'Masquer', exact: true }).click();

    // Opening shows every option and announces their count.
    await open(project);
    await page.waitForFunction(() => document.querySelectorAll('.motion-combobox-popover.mud-popover-open [role=option]').length === 3);
    assert.equal(await project.getAttribute('aria-expanded'), 'true');
    assert.equal(await project.getAttribute('aria-controls'), await list.getByRole('listbox').getAttribute('id'));
    await status.filter({ hasText: '3 résultats' }).waitFor({ state: 'attached' });

    // Home and End move the active option.
    await project.press('End');
    await page.waitForFunction(el => el.getAttribute('aria-activedescendant') === document.querySelector('.motion-combobox-popover.mud-popover-open [role=option]:last-child').id,
        await project.elementHandle());
    await list.locator('[role=option][aria-selected=true]').filter({ hasText: 'Céleste Données' }).waitFor();
    await project.press('Home');
    await list.locator('[role=option][aria-selected=true]').filter({ hasText: 'Atlas Commerce' }).waitFor();

    // The filter ignores case and accents, and highlights the matching part.
    await project.pressSequentially('CELESTE');
    await page.waitForFunction(() => document.querySelectorAll('.motion-combobox-popover.mud-popover-open [role=option]').length === 1);
    await options.locator('mark').filter({ hasText: /^Céleste$/ }).waitFor();
    await status.filter({ hasText: '1 résultat' }).waitFor({ state: 'attached' });

    // Keyboard only: filter, Enter to pick, Tab to the dependent field while its list loads.
    await project.fill('');
    await status.filter({ hasText: '3 résultats' }).waitFor({ state: 'attached' });
    assert.ok(await focused(project));
    await project.pressSequentially('bor');
    await options.filter({ hasText: 'Boréal Logistique' }).locator('mark').filter({ hasText: /^Bor$/ }).waitFor();
    await project.press('Enter');
    await page.waitForFunction(el => el.value === 'Boréal Logistique', await project.elementHandle());
    assert.equal(await project.getAttribute('aria-expanded'), 'false');
    assert.ok(await focused(project));
    await project.press('Tab');
    assert.ok(await focused(repository));
    await sample.locator('.motion-combobox-progress:not(.motion-combobox-idle)').waitFor();
    await list.getByText('Chargement…', { exact: true }).waitFor();
    // The parent replaces Items: the open list updates and focus stays in the field.
    await page.waitForFunction(() => document.querySelectorAll('.motion-combobox-popover.mud-popover-open [role=option]').length === 5);
    assert.ok(await focused(repository));
    assert.equal(await repository.getAttribute('aria-expanded'), 'true');
    await status.filter({ hasText: '5 résultats' }).waitFor({ state: 'attached' });

    const repositoryMatch = options.filter({ hasText: 'étiquettes-transport' });
    await repository.pressSequentially('etiq');
    await repositoryMatch.locator('mark').filter({ hasText: /^étiq$/ }).waitFor();
    if (!mobile) {
        // Later keystrokes replace the options without replaying their entrance.
        await page.waitForTimeout(500);
        await repository.press('Backspace');
        await repositoryMatch.locator('mark').filter({ hasText: /^éti$/ }).waitFor();
        assert.equal(await repositoryMatch.evaluate(el => getComputedStyle(el).animationName), 'none');
    }

    // No match: EmptyText in the list and in the live region.
    await repository.fill('zzz');
    await list.getByText('Aucun résultat', { exact: true }).waitFor();
    await status.filter({ hasText: 'Aucun résultat' }).waitFor({ state: 'attached' });

    // Escape closes, then clears. Focus stays in the field.
    await repository.press('Escape');
    await list.waitFor({ state: 'detached' });
    assert.equal(await repository.inputValue(), 'zzz');
    await repository.press('Escape');
    await page.waitForFunction(el => el.value === '', await repository.elementHandle());
    assert.ok(await focused(repository));

    // AllowFreeText keeps a name that is not in the list. Tab leaves without picking an option.
    await repository.pressSequentially('nouveau-dépôt');
    await list.getByText('Aucun résultat', { exact: true }).waitFor();
    await repository.press('Tab');
    await summary.filter({ hasText: 'Boréal Logistique · nouveau-dépôt' }).waitFor();
    assert.equal(await focused(repository), false);

    // A pointer choice returns focus to the field. The parent clears the repository.
    await open(project);
    await options.filter({ hasText: 'Atlas Commerce' }).click();
    await page.waitForFunction(el => el.value === 'Atlas Commerce', await project.elementHandle());
    assert.ok(await focused(project));
    await summary.filter({ hasText: 'Atlas Commerce · aucun dépôt' }).waitFor();

    if (mobile) {
        await open(repository);
        await options.first().waitFor();
        assert.ok(await repository.evaluate(el => Number.parseFloat(getComputedStyle(el).fontSize) >= 16));
        assert.ok(await options.evaluateAll(items => items.every(item => item.getBoundingClientRect().height >= 44)));
        assert.ok(await list.evaluate(el => {
            const box = el.getBoundingClientRect();
            return box.left >= 0 && box.right <= innerWidth && box.height <= innerHeight * .5;
        }));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        assert.equal(await options.first().evaluate(el => getComputedStyle(el).animationName), 'none');
        assert.equal(await list.evaluate(el => getComputedStyle(el).translate), 'none');
        await repository.press('Escape');
        await editor.getByRole('button', { name: 'Code', exact: true }).click();
        await editor.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await editor.getByRole('button', { name: 'Masquer', exact: true }).click();
        console.log('Liste avec recherche (mobile, mouvement réduit) : toucher, cibles de 44 px, police de 16 px, liste dans l’écran, sans mouvement');
        return;
    }

    // Motion: the list fades in with staggered options while it opens; reduced motion keeps a short fade only.
    // The entrance ends after 450 ms, so it is recorded from before the list opens.
    const entrance = await page.evaluateHandle(() => {
        const seen = {};
        document.addEventListener('animationstart', event => {
            if (event.target.matches('.motion-combobox-popover.mud-popover-open [role=option]')) seen.name ??= event.animationName;
        });
        return seen;
    });
    await open(repository);
    await options.first().waitFor();
    assert.ok(await list.evaluate(el => el.classList.contains('motion-combobox-animated')));
    await page.waitForFunction(seen => seen.name === 'motion-combobox-option-in', entrance);
    await repository.press('Escape');
    await list.waitFor({ state: 'detached' });
    const savedMotion = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    try {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await open(repository);
        await options.first().waitFor();
        assert.equal(await options.first().evaluate(el => getComputedStyle(el).animationName), 'none');
        assert.equal(await list.evaluate(el => getComputedStyle(el).transitionDuration), '0.08s');
        await repository.press('Escape');
        await list.waitFor({ state: 'detached' });
    } finally {
        await page.emulateMedia({ reducedMotion: savedMotion ? 'reduce' : 'no-preference' });
    }

    // Effects="false" from the page switch: native MudAutocomplete without the added motion.
    const effectsSwitch = page.getByText('Effets activés', { exact: true });
    await effectsSwitch.click();
    await sample.locator('.motion-combobox:not(.motion-combobox-effects)').first().waitFor();
    await open(project);
    await options.first().waitFor();
    assert.equal(await list.evaluate(el => el.classList.contains('motion-combobox-animated')), false);
    assert.equal(await options.first().evaluate(el => getComputedStyle(el).animationName), 'none');
    await project.press('Escape');
    await list.waitFor({ state: 'detached' });
    await effectsSwitch.click();
    await sample.locator('.motion-combobox.motion-combobox-effects').first().waitFor();

    // MotionScope Effects="false" overrides the component, in an edited example with literal Items.
    await editor.getByRole('button', { name: 'Code', exact: true }).click();
    await code.fill(`
<MotionScope Effects="false">
    <MotionCombobox Label="Ville" Items='@(["Orléans", "Évry", "Lyon"])' EmptyText="Aucune ville" Effects="true" />
</MotionScope>`);
    const city = sample.getByRole('combobox', { name: 'Ville' });
    await open(city);
    await city.pressSequentially('evr');
    await options.filter({ hasText: 'Évry' }).waitFor();
    assert.equal(await list.evaluate(el => el.classList.contains('motion-combobox-animated')), false);
    assert.equal(await sample.locator('.motion-combobox-effects').count(), 0);
    await city.press('Escape');
    assert.equal(await editor.locator('.snippet-error').textContent(), '');
    await editor.getByRole('button', { name: 'Réinitialiser le code' }).click();
    await project.waitFor();
    await editor.getByRole('button', { name: 'Masquer', exact: true }).click();
    console.log('Liste avec recherche : filtre sans accents, clavier seul, Début/Fin, Échap, saisie libre, Items rechargés sans perte du focus, mouvement réduit, Effects="false" et MotionScope');
};
