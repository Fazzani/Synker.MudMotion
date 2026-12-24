const assert = require('node:assert/strict');

module.exports = async function checkAvatars(page, mobile = false) {
    const group = page.getByRole('group', { name: 'Équipe de livraison' });
    const buttons = group.getByRole('button');
    await group.scrollIntoViewIfNeeded();
    assert.equal(await buttons.count(), 5);
    assert.equal(await buttons.first().locator('.motion-avatar-face').innerText(), 'IM');
    const more = group.getByRole('button', { name: '+2 autres personnes' });
    assert.equal(await more.locator('.motion-avatar-face').innerText(), '+2');
    const center = buttons.nth(2);
    const name = group.locator('.motion-avatar-name').nth(2);
    if (mobile) {
        await center.tap();
        await name.waitFor();
        assert.equal(await center.locator('.motion-avatar-face').evaluate(el => getComputedStyle(el).transform), 'none');
        await more.tap();
        await group.getByRole('list').waitFor();
        assert.deepEqual(await group.getByRole('listitem').allTextContents(), ['Léa Barry', 'Alex Gomez']);
        await more.tap();
        await group.getByRole('list').waitFor({ state: 'hidden' });
        await center.tap();
        await name.waitFor();
        await page.touchscreen.tap(10, 10);
        await name.waitFor({ state: 'hidden' });
    } else {
        const portrait = buttons.nth(1).locator('img');
        await portrait.waitFor();
        assert.ok(await portrait.evaluate(el => el.naturalWidth > 0));
        await portrait.dispatchEvent('error');
        await buttons.nth(1).getByText('NP').waitFor();
        await center.hover();
        await name.waitFor();
        await page.waitForFunction(group => {
            const tops = Array.from(group.querySelectorAll('.motion-avatar-face'), el => el.getBoundingClientRect().top);
            return tops[2] < tops[1] && tops[1] < tops[0] && tops[2] < tops[3] && tops[3] < tops[4];
        }, await group.elementHandle());
        await name.hover();
        assert.ok(await name.isVisible());
        await page.keyboard.press('Escape');
        await name.waitFor({ state: 'hidden' });
        await page.mouse.move(0, 0);
        await name.waitFor({ state: 'hidden' });
        await buttons.nth(1).focus();
        await page.keyboard.press('Tab');
        await name.waitFor();
        await buttons.first().hover();
        await group.locator('.motion-avatar-name').first().waitFor();
        await page.mouse.move(0, 0);
        await name.waitFor();
        await page.keyboard.press('Escape');
        await name.waitFor({ state: 'hidden' });
        assert.ok(await center.evaluate(el => el === document.activeElement));
        await page.keyboard.press('Enter');
        await name.waitFor();
        await page.keyboard.press('Tab');
        await name.waitFor({ state: 'hidden' });

        // A clipped container at the viewport's edge must not cut off the names.
        await group.evaluate(el => { el.style.cssText = 'position:fixed;top:0;left:0;overflow:hidden;z-index:2000'; });
        try {
            await more.hover();
            await group.getByRole('list').waitFor();
            await more.click();
            const list = group.getByRole('list');
            await list.waitFor();
            const bounds = await list.boundingBox();
            assert.ok(bounds.x >= 0 && bounds.y >= 44);
            assert.ok(await list.evaluate(el => el.matches(':popover-open') && el.getBoundingClientRect().right <= innerWidth));
        } finally {
            await group.evaluate(el => el.removeAttribute('style'));
        }
    }
};
