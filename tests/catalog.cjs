// Checks the machine-readable catalog served for AI agents.
// The server answers 500 when a public component lacks [MotionCatalog] or a parameter lacks an XML summary.
// Run with CATALOG_WRITE=1 to refresh src/Synker.MudMotion/components.json, which ships in the NuGet package.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const committedPath = path.join(__dirname, '../src/Synker.MudMotion/components.json');

async function fetchText(origin, route) {
    const response = await fetch(origin + route);
    const body = await response.text();
    assert.equal(response.status, 200, `${route} answered ${response.status}:\n${body}`);
    return body;
}

module.exports = async function checkCatalog(origin) {
    const json = await fetchText(origin, '/components.json');
    const catalog = JSON.parse(json);
    assert.ok(catalog.components.length >= 24);
    const tags = catalog.components.find(c => c.name === 'MotionTagInput');
    assert.match(tags.need, /tag input.*suggestions.*chips/i);
    assert.ok(tags.demo.endsWith('/interactions#tag-input'));
    for (const component of catalog.components) {
        assert.ok(component.need && component.trigger, `${component.name} needs a need and a trigger`);
        assert.ok(component.parameters.some(p => p.name === 'Effects') || component.name === 'MotionScope' || component.name === 'CopyCodeButton',
            `${component.name} should expose Effects`);
        for (const parameter of component.parameters) assert.ok(parameter.description, `${component.name}.${parameter.name}`);
    }

    if (process.env.CATALOG_WRITE === '1') {
        fs.writeFileSync(committedPath, json);
        console.log(`components.json rewritten with ${catalog.components.length} components.`);
    } else {
        const committed = fs.readFileSync(committedPath, 'utf8').replaceAll('\r\n', '\n');
        assert.equal(committed, json, 'src/Synker.MudMotion/components.json is stale: run the tests with CATALOG_WRITE=1 and commit the file.');
    }

    const llms = await fetchText(origin, '/llms.txt');
    assert.match(llms, /^# MudMotion\n\n> /);
    for (const component of catalog.components) assert.ok(llms.includes(component.name), `llms.txt misses ${component.name}`);
    for (const { name, parameters } of catalog.components) {
        const entry = llms.split('\n- ').find(text => text.startsWith(`[${name}]`) || text.startsWith(`${name}:`));
        for (const parameter of parameters.filter(p => p.required)) {
            assert.ok(entry.includes(`\`${parameter.name}\` (`), `llms.txt misses ${name}.${parameter.name}`);
        }
    }
    console.log(`Catalogue : ${catalog.components.length} composants documentés dans components.json et llms.txt.`);
};
