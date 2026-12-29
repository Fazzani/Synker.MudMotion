// Static server rendering and enhanced navigation, in the host of tests/Ssr. Build it in Release first.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');

async function checkRelease(url) {
    for (let i = 0; i < 5; i++) assert.equal((await fetch(url)).status, 200);
    // The services are released after the response, so give the last request a moment.
    let probe;
    for (let i = 0; i < 20; i++) {
        probe = await (await fetch(url + '/probe')).json();
        if (probe.created === probe.disposed) break;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.deepEqual(probe, { created: 5, disposed: 5 });
}

async function checkTags(page, url) {
    await page.goto(url);
    const tags = page.locator('motion-tag-input');
    const input = tags.getByRole('combobox', { name: 'Tags' });
    const chips = () => tags.locator('.motion-tag-chip').evaluateAll(rows => rows.map(row => row.firstChild.data));
    const field = () => tags.locator('input[type=hidden]').inputValue();
    const choices = () => input.evaluate(el => [...el.list.options].map(option => option.value));
    const next = async (link, step) => {
        await page.getByRole('link', { name: link }).click();
        await page.getByRole('heading', { name: `Step ${step}`, exact: true }).waitFor();
        await page.evaluate(() => new Promise(requestAnimationFrame));
    };
    await tags.getByRole('listitem').waitFor();
    await page.evaluate(() => { window.sameDocument = true; });
    await input.fill('Design');
    await input.press('Enter');

    await next('Next step', 1);
    assert.equal(await page.evaluate(() => window.sameDocument), true, 'the navigation was not enhanced');
    assert.deepEqual(await chips(), ['Blazor', 'Design']);
    assert.equal(await field(), 'Blazor,Design');
    assert.deepEqual(await choices(), ['Mobile', 'Web']);
    await tags.getByRole('button', { name: 'Remove tag Design' }).click();
    assert.equal(await field(), 'Blazor');

    // New tags from the server replace the ones on screen.
    await next('Other tags', 2);
    assert.deepEqual(await chips(), ['Mobile']);
    assert.equal(await field(), 'Mobile');
    assert.deepEqual(await choices(), ['Design', 'Web']);
}

(async () => {
    const root = path.join(__dirname, 'Ssr');
    const app = spawn(process.env.DOTNET_BIN || 'dotnet', [path.join(root, 'bin/Release/net10.0/Ssr.dll'), '--urls', 'http://127.0.0.1:0'],
        { cwd: root });
    app.stderr.pipe(process.stderr);
    let browser, log = '';
    try {
        const url = await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('Server startup timed out\n' + log)), 15000);
            app.once('exit', code => reject(new Error(`Server stopped (${code})\n${log}`)));
            app.stdout.on('data', data => {
                log += data;
                const address = log.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
                if (address) { clearTimeout(timer); resolve(address[1]); }
            });
        });
        const failures = [];
        const check = async (name, run) => { try { await run(); console.log('Static SSR:', name); } catch (error) { failures.push(error); } };
        await check('request services released', () => checkRelease(url));
        browser = await chromium.launch(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: 'chrome' });
        const page = await browser.newPage();
        page.setDefaultTimeout(8000);
        await check('tags kept across enhanced navigation', () => checkTags(page, url));
        assert.equal(log.match(/^fail:[^]*?\n.*\n.*/m)?.[0], undefined);
        if (failures.length) throw new AggregateError(failures, failures.map(error => error.message).join('\n'));
    } finally {
        await browser?.close();
        app.kill();
    }
})().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});
