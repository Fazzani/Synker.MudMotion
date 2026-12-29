const assert = require('node:assert/strict');

module.exports = async function checkGenerative(browser, origin) {
    const page = await browser.newPage({ viewport: { width: 1240, height: 900 } });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const button = name => page.getByRole('button', { name, exact: true });
    const chart = page.locator('[data-id=chart]');
    const editor = page.locator('#gen-json');
    await page.goto(origin);
    await page.getByRole('tab', { name: 'Generative UI' }).click();
    await page.waitForURL('**/generative');
    await chart.locator('[data-motion-chart=line]').waitFor();
    const schema = await (await page.request.get(origin + '/generative/schema.json')).json();
    assert.equal(schema.properties.components.maxItems, 64);
    assert.ok(schema.properties.components.items.oneOf.some(item => item.properties.type.const === 'SummaryMetrics'));
    const doc = JSON.parse(await editor.inputValue());
    await button('Compare with last week').press('Enter');
    await page.locator('[data-id=prior]').waitFor();
    await button('Hide comparison').click();
    await page.locator('[data-id=prior]').waitFor({ state: 'detached' });
    await editor.fill(JSON.stringify({ ...doc, components: [...doc.components, doc.components[0]] }));
    await button('Apply JSON').click();
    await page.getByRole('alert').waitFor();
    assert.equal(await chart.count(), 1);
    const existing = await chart.elementHandle();
    doc.components.reverse();
    doc.components.at(-1).props.text = '<img src=x>';
    await editor.fill(JSON.stringify(doc));
    await button('Apply JSON').click();
    await page.getByText('<img src=x>', { exact: true }).waitFor();
    assert.equal(await page.locator('.gen-result img').count(), 0);
    assert.ok(await existing.evaluate(el => el.isConnected));
    // A document close to the 24,000-byte limit is applied, and a longer one gets an answer. Ideograms take three bytes.
    const long = { ...doc, components: [...doc.components, ...Array.from({ length: 21 }, (_, i) =>
        ({ id: `long-${i}`, type: 'Text', props: { text: 'a'.repeat(1000) } }))] };
    await editor.fill(JSON.stringify(long));
    await button('Apply JSON').click();
    await page.getByText('26 components', { exact: true }).waitFor();
    await editor.fill('\u6f22'.repeat(24000));
    await button('Apply JSON').click();
    await page.getByRole('alert').getByText('Document too large.').waitFor();
    assert.equal(await page.locator('[data-id^=long-]').count(), 21);
    await button('Business Analytics').click();
    await chart.locator('[data-motion-chart=donut]').waitFor();
    await button('DevOps Assistant').click();
    await chart.locator('.motion-ranking-chart').waitFor();
    await page.getByLabel('Prompt').fill('bar chart');
    await button('Generate').click();
    await button('Stop').waitFor();
    await chart.locator('[data-motion-chart=bar]').waitFor();
    await button('Generate').waitFor();
    await button('Generate').click();
    await button('Stop').click();
    await button('API Monitoring').click();
    await chart.locator('[data-motion-chart=line]').waitFor();
    // The suggested prompt stays valid on every turn, and brings its own chart back.
    const generated = count => page.getByText(`Recent prompts (${count})`, { exact: true }).waitFor();
    const suggested = await page.getByLabel('Prompt').inputValue();
    await button('Generate').click();
    await generated(1);
    await page.getByLabel('Prompt').fill('bar chart');
    await button('Generate').click();
    await generated(2);
    await chart.locator('[data-motion-chart=bar]').waitFor();
    await page.getByLabel('Prompt').fill(suggested);
    await button('Generate').click();
    await generated(3);
    await chart.locator('[data-motion-chart=line]').waitFor();
    assert.equal(await page.getByRole('alert').count(), 0);
    await button('Switch to light mode').click();
    await page.locator('[data-theme=light]').waitFor();
    assert.deepEqual(errors, []);

    const visit = async lang => {
        const next = await browser.newPage({ viewport: { width: 1240, height: 900 }, reducedMotion: 'reduce' });
        next.setDefaultTimeout(7500);
        await next.context().addCookies([{ name: '.AspNetCore.Culture', value: encodeURIComponent(`c=${lang}|uic=${lang}`), url: origin }]);
        await next.goto(origin + '/generative');
        await next.locator('[data-id=chart] [data-motion-chart=line]').waitFor();
        await next.waitForFunction(() => document.activeElement !== document.body);
        const alert = next.getByRole('alert');
        return { next, alert,
            press: name => next.getByRole('button', { name, exact: true }).click(),
            json: next.locator('#gen-json'),
            ask: async (prompt, refused) => {
                await next.locator('.gen-prompt input').fill(prompt);
                await next.locator('.gen-prompt button').click();
                if (refused) await alert.getByText(refused).waitFor();
                else {
                    await next.waitForFunction(() => document.querySelector('.gen-prompt input').readOnly);
                    await next.waitForFunction(() => !document.querySelector('.gen-prompt input').readOnly);
                    assert.equal(await alert.count(), 0, prompt);
                }
            } };
    };

    // The simulator does what was asked, or says that it can't.
    {
        const { next, ask, press } = await visit('en');
        const kind = id => next.locator(`[data-id=${id}] [data-motion-chart]`).getAttribute('data-motion-chart');
        await ask('bar chart');
        await ask('compare');
        assert.deepEqual([await kind('chart'), await kind('prior')], ['bar', 'bar']);
        await ask('area');
        assert.deepEqual([await kind('chart'), await kind('prior')], ['area', 'area']);
        await ask('hide the comparison');
        await next.locator('[data-id=prior]').waitFor({ state: 'detached' });
        await next.getByRole('button', { name: 'Compare with last week', exact: true }).waitFor();
        await ask('hide the comparison', 'No comparison to hide');
        assert.equal(await next.locator('[data-id=prior]').count(), 0);
        await ask('pie chart', 'Try');
        await ask('Montre les ventes par partenaire', 'Try');
        assert.equal(await kind('chart'), 'area');
        await next.close();
    }

    // The last date picked wins, and the other one follows in the form as in the table.
    {
        const { next, ask } = await visit('en');
        await ask('table');
        await next.locator('[data-id=pick] .mud-input-control').first().click();
        await next.locator('.mud-popover-open').getByText('Fri', { exact: true }).click();
        const end = next.locator('[data-id=search]').getByRole('combobox');
        await end.fill('Tue');
        await end.press('Enter');
        await next.waitForFunction(() => document.querySelectorAll('[data-id=rows] tbody tr').length === 1);
        await next.locator('[data-id=rows] tbody').getByText('Tue', { exact: true }).waitFor();
        await next.waitForFunction(() => document.querySelector('[data-id=pick] input').value === 'Tue' ||
            document.querySelector('[data-id=pick] .mud-input-slot').textContent.trim() === 'Tue');
        assert.equal(await end.inputValue(), 'Tue');
        await next.close();
    }

    // An unapplied draft stays in the editor until it is applied or discarded.
    {
        const { next, alert, ask, press, json } = await visit('en');
        await ask('bar chart');
        const draft = '{ "draft": true }';
        await json.fill(draft);
        await ask('pizza', 'Try');
        assert.equal(await json.inputValue(), draft);
        await press('Compare with last week');
        await next.locator('[data-id=prior]').waitFor();
        assert.equal(await json.inputValue(), draft);
        await press('Discard changes');
        await next.waitForFunction(() => document.querySelector('#gen-json').value.includes('"prior"'));
        await next.waitForFunction(() => document.activeElement.id === 'gen-json');
        await next.close();
    }

    // The compare button follows the document, whoever removed the comparison. Half a surrogate pair is refused.
    {
        const { next, alert, press, json } = await visit('en');
        await press('Compare with last week');
        await next.locator('[data-id=prior]').waitFor();
        const doc = JSON.parse(await json.inputValue());
        doc.components = doc.components.filter(component => component.id !== 'prior');
        await json.fill(JSON.stringify(doc));
        await press('Apply JSON');
        await next.locator('[data-id=prior]').waitFor({ state: 'detached' });
        await next.getByRole('button', { name: 'Compare with last week', exact: true }).waitFor();
        await json.fill('{"version":"1.0","id":"api","components":[{"id":"a","type":"Text","props":{"text":"\\ud800"}}]}');
        await press('Apply JSON');
        await alert.getByText('Unicode').waitFor();
        await next.close();
    }
    const reply = await page.request.post(origin + '/generative/ag-ui?scenario=api', { headers: { 'content-type': 'application/json' },
        data: '{"threadId":"t","runId":"r","messages":[{"role":"user","content":"\\ud800"}]}' });
    assert.equal(reply.status(), 400);

    // Errors are translated and say where to look.
    {
        const { next, alert, press, json } = await visit('fr');
        const text = await json.inputValue();
        await json.fill(text.replace(',', ''));
        await press('Appliquer le JSON');
        await alert.getByText('ligne 3').waitFor();
        await json.fill(text.replace('"id": "metrics"', '"id": "title"'));
        await press('Appliquer le JSON');
        await alert.getByText('« title »').waitFor();
        await next.close();
    }
    await page.close();

    const mobile = await browser.newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, reducedMotion: 'reduce' });
    mobile.setDefaultTimeout(7500);
    await mobile.goto(origin + '/generative');
    await mobile.locator('.language-picker').getByRole('tab', { name: 'FR' }).tap();
    await mobile.locator('html[lang=fr] .gen').waitFor();
    await mobile.getByRole('button', { name: 'Comparer à la semaine précédente' }).tap();
    await mobile.locator('[data-id=prior]').waitFor();
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await mobile.close();
    console.log('Generative UI · scenarios, validation, identity, stream, keyboard, touch and reduced motion');
};
