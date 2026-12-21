// Email authentication and DNS checks. `dns` is injected (node:dns/promises
// compatible: resolveTxt, resolveMx) so the logic can be tested offline.

export const DKIM_SELECTORS = ['default', 'google', 'selector1', 'selector2', 'k1', 'k2', 's1', 's2', 'mail', 'dkim', 'smtp', 'mandrill', 'mxvault', 'zoho', 'protonmail', 'fm1', 'everlytickey1', 'sendgrid', 'em', 'amazonses'];

const MISSING = new Set(['ENOTFOUND', 'ENODATA', 'ENOENT', 'NXDOMAIN']);

async function txt(dns, name) {
    try {
        return (await dns.resolveTxt(name)).map((parts) => parts.join(''));
    } catch (e) {
        if (MISSING.has(e.code)) return [];
        throw e;
    }
}

export function parseSpf(records) {
    const spf = records.filter((r) => /^v=spf1(\s|$)/i.test(r));
    const issues = [];
    if (spf.length === 0) return { present: false, record: null, issues: ['No SPF record: anyone can send mail claiming to be this domain.'] };
    if (spf.length > 1) issues.push('More than one SPF record: receivers treat this as an error (permerror).');
    const record = spf[0];
    const all = (record.match(/\s([~?+-]?)all\b/i) || [])[1];
    let policy = 'none';
    if (all === '-') policy = 'fail';
    else if (all === '~') policy = 'softfail';
    else if (all === '?') policy = 'neutral';
    else if (all === '+' || all === '') policy = 'pass';
    const redirect = (record.match(/\sredirect=(\S+)/i) || [])[1] || null;
    if (redirect && policy === 'none') policy = 'redirect';
    if (policy === 'pass') issues.push('SPF ends in +all, which lets any server send as this domain.');
    if (policy === 'none') issues.push('SPF has no "all" mechanism at the end.');
    const lookups = (record.match(/\b(include:|a\b|a:|mx\b|mx:|ptr\b|ptr:|exists:|redirect=)/gi) || []).length;
    if (lookups > 10) issues.push(`SPF uses about ${lookups} DNS lookups; the limit is 10.`);
    if (/\bptr\b/i.test(record)) issues.push('SPF uses the deprecated "ptr" mechanism.');
    return { present: true, record, policy, redirect, lookupsEstimate: lookups, issues };
}

export function parseDmarc(records) {
    const dm = records.filter((r) => /^v=DMARC1/i.test(r));
    if (dm.length === 0) return { present: false, record: null, issues: ['No DMARC record: spoofed mail from this domain is not blocked and no reports are sent.'] };
    const record = dm[0];
    const tags = Object.fromEntries(record.split(';').map((t) => t.trim()).filter(Boolean).map((t) => {
        const i = t.indexOf('=');
        return [t.slice(0, i).trim().toLowerCase(), t.slice(i + 1).trim()];
    }));
    const issues = [];
    if (dm.length > 1) issues.push('More than one DMARC record: receivers ignore DMARC.');
    const policy = (tags.p || '').toLowerCase();
    if (!['none', 'quarantine', 'reject'].includes(policy)) issues.push('DMARC has no valid "p=" policy.');
    if (policy === 'none') issues.push('DMARC policy is "none": it only monitors and does not stop spoofing.');
    const pct = tags.pct ? Number(tags.pct) : 100;
    if (pct < 100) issues.push(`DMARC applies to only ${pct}% of mail.`);
    if (!tags.rua) issues.push('DMARC has no "rua" address, so no aggregate reports are received.');
    return { present: true, record, policy: policy || null, subdomainPolicy: tags.sp || null, pct, rua: tags.rua || null, issues };
}

export function parseDkim(found) {
    if (found.length === 0) {
        return { found: false, selectors: [], issues: ['No DKIM key found on common selectors (the domain may use a custom selector).'] };
    }
    const revoked = found.filter((f) => /p=\s*(;|$)/.test(f.record)).map((f) => f.selector);
    const active = found.filter((f) => !revoked.includes(f.selector)).map((f) => f.selector);
    const issues = [];
    if (revoked.length) {
        issues.push(revoked.length > 3
            ? `${revoked.length} DKIM selectors return an empty (revoked) key, likely a wildcard record that blocks DKIM signing.`
            : `DKIM selector${revoked.length > 1 ? 's' : ''} ${revoked.map((x) => `"${x}"`).join(', ')} ha${revoked.length > 1 ? 've' : 's'} an empty key (revoked).`);
    }
    if (!active.length) issues.push('No active DKIM key found on common selectors.');
    return { found: active.length > 0, selectors: active, revokedSelectors: revoked, issues };
}

export function grade(result) {
    let score = 100;
    if (!result.mx.present) score -= 10;
    if (!result.spf.present) score -= 30;
    else if (result.spf.policy === 'pass' || result.spf.policy === 'none') score -= 20;
    else if (result.spf.policy === 'neutral') score -= 10;
    if (!result.dmarc.present) score -= 35;
    else if (result.dmarc.policy === 'none') score -= 20;
    else if (result.dmarc.policy === 'quarantine') score -= 5;
    if (!result.dkim.found) score -= 10;
    if (!result.mtaSts.present) score -= 5;
    score = Math.max(0, score);
    const letter = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
    return { score, grade: letter };
}

export async function checkDomain(dns, domain, { dkimSelectors = DKIM_SELECTORS } = {}) {
    const d = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
    let mxRecords = [];
    try {
        mxRecords = (await dns.resolveMx(d)).sort((a, b) => a.priority - b.priority);
    } catch (e) {
        if (e.code === 'ENOTFOUND') throw new Error('Domain does not exist (NXDOMAIN).');
        if (!MISSING.has(e.code)) throw e;
    }
    // RFC 7505 null MX ("0 .") means the domain explicitly accepts no mail.
    const nullMx = mxRecords.length === 1 && ['', '.'].includes(mxRecords[0].exchange);
    if (nullMx) mxRecords = [];
    const mx = {
        present: mxRecords.length > 0,
        nullMx,
        records: mxRecords.map((r) => `${r.priority} ${r.exchange}`),
        provider: mxProvider(mxRecords.map((r) => r.exchange).join(' ')),
    };
    const spf = parseSpf(await txt(dns, d));
    if (spf.policy === 'redirect') {
        // Follow one redirect= so the "all" policy of the target record counts.
        const target = parseSpf(await txt(dns, spf.redirect).catch(() => []));
        spf.policy = target.present ? target.policy : 'none';
        if (!target.present) spf.issues.push(`SPF redirect target ${spf.redirect} has no SPF record.`);
        else spf.issues.push(...target.issues.filter((i) => /\+all|no "all"/.test(i)));
    }
    const dmarc = parseDmarc(await txt(dns, `_dmarc.${d}`));
    const dkimFound = [];
    await Promise.all(dkimSelectors.map(async (sel) => {
        const recs = (await txt(dns, `${sel}._domainkey.${d}`).catch(() => [])).filter((r) => /k=|p=/.test(r));
        if (recs.length) dkimFound.push({ selector: sel, record: recs[0] });
    }));
    const dkim = parseDkim(dkimFound.sort((a, b) => a.selector.localeCompare(b.selector)));
    const mtaSts = { present: (await txt(dns, `_mta-sts.${d}`)).some((r) => /^v=STSv1/i.test(r)) };
    const tlsRpt = { present: (await txt(dns, `_smtp._tls.${d}`)).some((r) => /^v=TLSRPTv1/i.test(r)) };
    const bimi = { present: (await txt(dns, `default._bimi.${d}`)).some((r) => /^v=BIMI1/i.test(r)) };

    const result = { domain: d, mx, spf, dmarc, dkim, mtaSts, tlsRpt, bimi };
    Object.assign(result, grade(result));
    result.issues = [...(mx.present ? [] : [nullMx ? 'Null MX record: the domain declares that it accepts no email.' : 'No MX records: the domain cannot receive email.']), ...spf.issues, ...dmarc.issues, ...dkim.issues];
    result.issueCount = result.issues.length;
    return result;
}

export function mxProvider(hosts) {
    const h = hosts.toLowerCase();
    if (/google\.com|googlemail\.com/.test(h)) return 'Google Workspace';
    if (/outlook\.com|protection\.outlook/.test(h)) return 'Microsoft 365';
    if (/zoho/.test(h)) return 'Zoho Mail';
    if (/protonmail|proton\.me/.test(h)) return 'Proton Mail';
    if (/mimecast/.test(h)) return 'Mimecast';
    if (/pphosted|proofpoint/.test(h)) return 'Proofpoint';
    if (/messagingengine/.test(h)) return 'Fastmail';
    if (/secureserver\.net/.test(h)) return 'GoDaddy';
    if (/amazonaws|awsapps/.test(h)) return 'Amazon WorkMail / SES';
    if (/messagelabs/.test(h)) return 'Broadcom Email Security';
    if (/barracudanetworks/.test(h)) return 'Barracuda';
    if (/yandex/.test(h)) return 'Yandex';
    if (/icloud|apple/.test(h)) return 'iCloud';
    return h ? 'Other' : null;
}
