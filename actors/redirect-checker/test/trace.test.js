import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trace } from '../src/trace.js';

const B = 'http://localhost:8772';

test('follows a chain and flags it', async () => {
    const r = await trace(`${B}/a`);
    assert.equal(r.finalUrl, `${B}/c`);
    assert.equal(r.statusChain, '301 > 302 > 200');
    assert.equal(r.redirectCount, 2);
    assert.ok(r.issues.some((i) => i.includes('Chain of 2')));
    assert.ok(r.issues.some((i) => i.includes('temporary')));
});

test('detects loops and error endings', async () => {
    assert.equal((await trace(`${B}/loop1`)).loop, true);
    const g = await trace(`${B}/gone`);
    assert.equal(g.finalStatus, 404);
    assert.ok(g.issues.some((i) => i.includes('error page')));
});

test('clean single permanent redirect with expected match', async () => {
    const r = await trace(`${B}/one`, { expectedFinal: `${B}/c/` });
    assert.equal(r.matchesExpected, true);
    assert.equal(r.ok, true);
});
