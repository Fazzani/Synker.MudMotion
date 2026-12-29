const assert = require('node:assert/strict');

module.exports = async function checkCharts(page, reduced = false) {
    const charts = page.locator('#charts');
    const dashboard = charts.locator('.bike-dashboard');
    const button = name => dashboard.getByRole('button', { name, exact: true });
    const range = dashboard.locator('.motion-range-preview');
    const total = async () => Number((await dashboard.locator('output').textContent()).replace(/\D/g, ''));
    await dashboard.scrollIntoViewIfNeeded();
    await charts.locator('motion-reveal[data-once=true][data-revealed]').waitFor();
    assert.equal(await total(), 1867);
    // Without the rolling digits, only the exact number may take up space.
    const doubled = await charts.locator('.motion-chart-number').evaluateAll(numbers =>
        numbers.filter(el => [...el.children].filter(part => part.offsetWidth > 1).length !== 1).length);
    assert.equal(doubled, 0, `${doubled} chart numbers are not shown exactly once`);
    await dashboard.locator('[data-rank="1"]').getByText('Bastille').waitFor();
    if (reduced) await button('Semaine 2').tap();
    else await button('Semaine 2').click();
    await dashboard.locator('[data-rank="1"]').getByText('Marais').waitFor();
    assert.equal(await total(), 2232);
    assert.equal(await range.getAttribute('data-start'), '7');
    await range.locator('input').first().press('ArrowRight');
    await dashboard.locator('[data-start="8"]').waitFor();
    assert.equal(await total(), 1982);
    assert.equal(await dashboard.locator('.motion-chart-point').count(), 6);
    await range.locator('input').last().press('Home');
    await dashboard.locator('[data-start="8"][data-end="8"]').waitFor();
    assert.equal(await total(), 348);
    const plot = range.locator('.motion-range-preview__plot');
    const rail = range.locator('motion-range-controls');
    const [start, end] = await rail.locator('input').evaluateAll(inputs => inputs.map(input => input.getBoundingClientRect()));
    assert.ok(start.y >= (await plot.boundingBox()).y + (await plot.boundingBox()).height, 'The rail must sit below the plot');
    assert.ok(end.left + end.height / 2 - (start.right - start.height / 2) >= 20, 'Both handles must remain reachable on a single date');
    await button('Semaine 1').press('Enter');
    await dashboard.locator('[data-start="0"][data-end="6"]').waitFor();
    if (!reduced) {
        await range.scrollIntoViewIfNeeded();
        const box = await rail.boundingBox();
        const inputs = rail.locator('input');
        const thumb = await inputs.first().boundingBox();
        const endTrack = await inputs.last().boundingBox();
        const x = thumb.x + thumb.height / 2;
        const y = thumb.y + thumb.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + box.width * 1.6 / 13, y, { steps: 6 });
        const preview = await range.evaluate(el => parseFloat(el.style.getPropertyValue('--range-start')) * 13 / 100);
        assert.ok(Math.abs(preview - 1.6) < .05, 'Preview should follow the pointer between dates');
        assert.equal(await range.getAttribute('data-start'), '0', 'Commit on release only');
        assert.deepEqual(await inputs.last().boundingBox(), endTrack, 'Dragging the start must leave the end in place');
        await page.mouse.up();
        await dashboard.locator('[data-start="2"]').waitFor();
        const startTrack = await inputs.first().boundingBox();
        const endX = box.x + box.width * 6 / 13 + (box.x - x);
        await page.mouse.move(endX, y);
        await page.mouse.down();
        await page.mouse.move(endX + box.width * 2 / 13, y, { steps: 6 });
        assert.deepEqual(await inputs.first().boundingBox(), startTrack, 'Dragging the end must leave the start in place');
        await page.mouse.up();
        await dashboard.locator('[data-start="2"][data-end="8"]').waitFor();
        await button('Semaine 1').click();
        await dashboard.locator('[data-start="0"]').waitFor();
    }
    // Dates and values are never cut: when they don't fit, some are left out.
    await range.locator('input').last().press('End');
    await dashboard.locator('[data-start="0"][data-end="13"]').waitFor();
    const cramped = () => dashboard.locator('.bike-series .motion-chart-labels').evaluate(labels => {
        const boxes = [...labels.children].filter(el => getComputedStyle(el).visibility === 'visible').map(el => {
            // Blocks fill their column: only the text itself tells whether two labels touch.
            const rects = [];
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            while (walker.nextNode()) {
                const text = document.createRange();
                text.selectNodeContents(walker.currentNode);
                if (walker.currentNode.parentElement.offsetWidth > 1) rects.push(...text.getClientRects());
            }
            const box = { left: Math.min(...rects.map(r => r.left)), right: Math.max(...rects.map(r => r.right)) };
            return { box, lines: el.offsetHeight / parseFloat(getComputedStyle(el).lineHeight) };
        });
        const edge = labels.getBoundingClientRect();
        return boxes.length < 2 || boxes.some(({ box, lines }, i) => lines > 2.6 || box.left < edge.left - 1 || box.right > edge.right + 1 ||
            i > 0 && box.left < boxes[i - 1].box.right + 2);
    });
    await page.waitForTimeout(500);
    assert.equal(await cramped(), false, 'Labels are cut or touch each other');
    await button('Semaine 1').press('Enter');
    await dashboard.locator('[data-start="0"][data-end="6"]').waitFor();
    for (const [label, kind] of [['Barres', 'bar'], ['Courbe', 'line'], ['Aire', 'area']]) {
        await button(label).click();
        await dashboard.locator(`[data-motion-chart="${kind}"]`).waitFor();
    }
    const area = dashboard.locator('[data-motion-chart="area"]');
    const tip = area.locator('motion-chart-tip');
    const point = area.locator('.motion-chart-point').nth(3);
    if (reduced) await point.tap();
    else await point.hover();
    await tip.waitFor();
    assert.equal(await tip.textContent(), '04/06 · 313');
    assert.ok(await tip.evaluate(el => getComputedStyle(el).backdropFilter.includes('blur')));
    assert.equal(await area.locator('.motion-chart-point[data-inspected]').count(), 1);
    await area.press('ArrowRight');
    assert.equal(await tip.textContent(), '05/06 · 252');
    await area.press('Escape');
    await tip.waitFor({ state: 'hidden' });
    if (!reduced) {
        await dashboard.locator('.motion-chart-ring + .motion-chart-labels > div').first().hover();
        await dashboard.locator('.motion-chart-segment[data-inspected]').waitFor();
        // A legend number animating under the pointer must not dismiss the tip.
        await dashboard.locator('.bike-ranking .motion-chart-labels .motion-chart-number__animated').first()
            .evaluate(el => { el.textContent = el.textContent; });
        await page.evaluate(() => new Promise(requestAnimationFrame));
        assert.equal(await dashboard.locator('.motion-chart-segment[data-inspected]').count(), 1);
        assert.match(await dashboard.locator('.bike-ranking motion-chart-tip').textContent(), /Électrique.*33.*618/);
        await range.locator('.motion-range-preview__plot').hover();
        await range.locator('motion-chart-tip').waitFor();
        await charts.locator('#chart-bar .motion-chart-bar').nth(2).hover();
        await charts.locator('#chart-bar motion-chart-tip').waitFor();
        assert.match(await charts.locator('#chart-bar motion-chart-tip').textContent(), /Invalides.*118/);
    }
    assert.equal(await charts.locator('#chart-bar .motion-chart-bar').count(), 5);
    assert.equal(await charts.locator('#chart-donut .motion-chart-segment').count(), 3);
    assert.ok(await charts.locator('#chart-area .motion-chart-area').getAttribute('d'));
    assert.ok(await charts.locator('#chart-ranking .motion-ranking-chart').evaluate(el => el.clientWidth > 200));
    const reveal = charts.locator('#chart-reveal motion-reveal');
    await reveal.scrollIntoViewIfNeeded();
    await charts.locator('#chart-reveal [data-revealed]').waitFor();
    if (reduced) {
        const animated = await charts.locator('motion-reveal, .motion-chart, .motion-range-preview, .motion-ranking-chart').evaluateAll(elements =>
            elements.flatMap(el => el.getAnimations({ subtree: true })).filter(a => !a.effect.target.closest('button')));
        assert.equal(animated.length, 0);
    } else {
        await dashboard.scrollIntoViewIfNeeded();
        await charts.locator('#chart-reveal [data-revealed]').waitFor({ state: 'detached' });
        await reveal.scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('#chart-reveal motion-reveal')
            .getAnimations({ subtree: true }).some(a => a.effect.getTiming().delay === 260));
        const line = charts.locator('#chart-line');
        await line.getByRole('button', { name: 'Code', exact: true }).click();
        const editor = line.locator('textarea');
        await editor.fill(`<MotionLineChart Label="Test" Values="@([1, 23.5, -4])" Labels='@(["A", "B", "C"])' />`);
        await line.locator('[role=img][aria-label*="C -4"]').waitFor();
        assert.equal(await line.locator('.motion-chart-point').count(), 3);
        await editor.fill('<MotionLineChart Values="@([1, unknown])" />');
        await line.locator('.snippet-error:not(:empty)').waitFor();
        assert.equal(await line.locator('.motion-chart-point').count(), 3);
        await line.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await line.getByRole('button', { name: 'Masquer', exact: true }).click();
        const donut = charts.locator('#chart-donut');
        await donut.getByRole('button', { name: 'Code', exact: true }).click();
        await donut.locator('textarea').fill(`<MotionDonutChart Label="Test" Values="@([1234567, 2345678])" Labels='@(["A", "B"])' />`);
        await donut.locator('[role=img][aria-label*="B 2345678"]').waitFor();
        assert.equal(await donut.locator('.motion-chart-ring .motion-chart-number__exact').textContent(), '3580245');
        await donut.getByRole('button', { name: 'Réinitialiser le code' }).click();
        await donut.getByRole('button', { name: 'Masquer', exact: true }).click();
    }
    console.log('Graphiques, sélection de période, classement et apparition au défilement vérifiés.');
};
