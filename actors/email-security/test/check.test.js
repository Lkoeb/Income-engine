import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDomain, parseSpf, parseDmarc } from '../src/check.js';

const fakeDns = (zone) => ({
    async resolveTxt(name) {
        if (!zone[name]) { const e = new Error('nf'); e.code = 'ENOTFOUND'; throw e; }
        return zone[name].map((r) => [r]);
    },
    async resolveMx(name) {
        if (!zone[`MX ${name}`]) { const e = new Error('nd'); e.code = 'ENODATA'; throw e; }
        return zone[`MX ${name}`];
    },
});

test('a well configured domain grades A', async () => {
    const dns = fakeDns({
        'MX good.com': [{ priority: 1, exchange: 'aspmx.l.google.com' }],
        'good.com': ['v=spf1 include:_spf.google.com -all', 'google-site-verification=x'],
        '_dmarc.good.com': ['v=DMARC1; p=reject; rua=mailto:d@good.com'],
        'google._domainkey.good.com': ['v=DKIM1; k=rsa; p=MIIB'],
        '_mta-sts.good.com': ['v=STSv1; id=1'],
    });
    const r = await checkDomain(dns, 'https://www.good.com/', { dkimSelectors: ['google', 'default'] });
    assert.equal(r.domain, 'good.com');
    assert.equal(r.mx.provider, 'Google Workspace');
    assert.equal(r.spf.policy, 'fail');
    assert.equal(r.dmarc.policy, 'reject');
    assert.deepEqual(r.dkim.selectors, ['google']);
    assert.equal(r.grade, 'A');
    assert.equal(r.issueCount, 0);
});

test('a bare domain grades F with clear issues', async () => {
    const r = await checkDomain(fakeDns({}), 'bare.com', { dkimSelectors: ['default'] });
    assert.equal(r.grade, 'F');
    assert.ok(r.issues.some((i) => i.includes('No SPF')));
    assert.ok(r.issues.some((i) => i.includes('No DMARC')));
    assert.ok(r.issues.some((i) => i.includes('No MX')));
});

test('spf and dmarc edge cases', () => {
    assert.equal(parseSpf(['v=spf1 +all']).policy, 'pass');
    assert.equal(parseSpf(['v=spf1 a mx']).policy, 'none');
    assert.ok(parseSpf(['v=spf1 -all', 'v=spf1 ~all']).issues[0].includes('More than one'));
    const d = parseDmarc(['v=DMARC1; p=none; pct=50']);
    assert.equal(d.policy, 'none');
    assert.equal(d.pct, 50);
    assert.equal(d.issues.length, 3);
});
