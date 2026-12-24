const assert = require('node:assert/strict');

// MotionMagneticSlider: the "Curseur magnétique" example. The mobile pass also asks for reduced motion.
module.exports = async function checkMagneticSlider(page, reduced = false) {
    const sample = page.locator('#magnetic');
    await sample.scrollIntoViewIfNeeded();
    const slider = sample.getByRole('slider', { name: 'Piment' });
    const value = sample.locator('.motion-magnetic-slider-value');
    const at = () => sample.locator('.motion-magnetic-slider').evaluate(el => Number(getComputedStyle(el).getPropertyValue('--mt-slider-at')));
    const settled = async (index, name) => {
        await page.waitForFunction(({ el, target }) => Math.abs(Number(getComputedStyle(el).getPropertyValue('--mt-slider-at')) - target) < .001,
            { el: await sample.locator('.motion-magnetic-slider').elementHandle(), target: index / 3 });
        assert.equal(await slider.inputValue(), String(index));
        assert.equal(await slider.getAttribute('aria-valuetext'), name);
        assert.equal(await value.textContent(), name);
    };
    await settled(1, 'Moyen');

    if (!reduced) {
        const box = await slider.boundingBox();
        const thumb = await sample.locator('.motion-magnetic-slider-thumb').boundingBox();
        const x = stop => box.x + thumb.width / 2 + stop / 3 * (box.width - thumb.width);
        const y = box.y + box.height / 2;
        await page.mouse.move(x(1), y);
        await page.mouse.down();
        await page.mouse.move(x(1.2), y);
        // The stop holds the thumb back.
        assert.ok(await at() > 1 / 3 && await at() < 1.15 / 3, `The thumb is at ${await at()}`);
        await page.mouse.move(x(1.8), y, { steps: 4 });
        assert.equal(await value.textContent(), 'Fort');
        await page.mouse.up();
        await settled(2, 'Fort');
        // Dropped where it was taken: the thumb still goes back to its stop.
        await page.mouse.move(x(2), y);
        await page.mouse.down();
        await page.mouse.move(x(2.3), y, { steps: 3 });
        await page.mouse.up();
        await settled(2, 'Fort');
        await page.mouse.click(x(2.9), y);
        await settled(3, 'Extrême');
    }

    await slider.press('Home');
    await settled(0, 'Doux');
    await slider.press('ArrowRight');
    await settled(1, 'Moyen');
    await slider.press('End');
    await settled(3, 'Extrême');
    if (reduced) assert.equal(await sample.locator('.motion-magnetic-slider').evaluate(el => getComputedStyle(el).transitionDuration), '0s');
};
