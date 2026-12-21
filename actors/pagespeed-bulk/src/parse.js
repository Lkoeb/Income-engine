// Turns a PageSpeed Insights v5 API response into one flat, readable row.

const LAB = {
    firstContentfulPaintMs: 'first-contentful-paint',
    largestContentfulPaintMs: 'largest-contentful-paint',
    totalBlockingTimeMs: 'total-blocking-time',
    speedIndexMs: 'speed-index',
    cumulativeLayoutShift: 'cumulative-layout-shift',
    timeToInteractiveMs: 'interactive',
};

const FIELD = {
    LARGEST_CONTENTFUL_PAINT_MS: 'lcp',
    INTERACTION_TO_NEXT_PAINT: 'inp',
    CUMULATIVE_LAYOUT_SHIFT_SCORE: 'cls',
    FIRST_CONTENTFUL_PAINT_MS: 'fcp',
    EXPERIMENTAL_TIME_TO_FIRST_BYTE: 'ttfb',
};

const round = (n, d = 0) => (typeof n === 'number' ? Number(n.toFixed(d)) : null);
const score = (s) => (typeof s === 'number' ? Math.round(s * 100) : null);

export function parseResult(url, strategy, data, { maxOpportunities = 5 } = {}) {
    const lh = data.lighthouseResult || {};
    const audits = lh.audits || {};
    const cats = lh.categories || {};

    const row = {
        url,
        strategy,
        finalUrl: lh.finalDisplayedUrl || lh.finalUrl || url,
        performanceScore: score(cats.performance?.score),
        accessibilityScore: score(cats.accessibility?.score),
        bestPracticesScore: score(cats['best-practices']?.score),
        seoScore: score(cats.seo?.score),
    };

    for (const [key, id] of Object.entries(LAB)) {
        const v = audits[id]?.numericValue;
        row[key] = key === 'cumulativeLayoutShift' ? round(v, 3) : round(v);
    }

    const exp = data.loadingExperience;
    const hasField = exp && exp.metrics && Object.keys(exp.metrics).length > 0 && exp.id !== undefined;
    row.fieldDataAvailable = Boolean(hasField);
    row.coreWebVitalsAssessment = hasField ? exp.overall_category || null : null;
    for (const [metric, short] of Object.entries(FIELD)) {
        const m = hasField ? exp.metrics[metric] : undefined;
        let p = m?.percentile ?? null;
        if (p !== null && short === 'cls') p = p / 100;
        row[`field_${short}`] = p;
        row[`field_${short}_rating`] = m?.category || null;
    }

    row.topOpportunities = Object.values(audits)
        .filter((a) => a?.details?.type === 'opportunity' && (a.details.overallSavingsMs || 0) > 0)
        .sort((a, b) => b.details.overallSavingsMs - a.details.overallSavingsMs)
        .slice(0, maxOpportunities)
        .map((a) => ({ id: a.id, title: a.title, savingsMs: round(a.details.overallSavingsMs) }));

    row.checkedAt = new Date().toISOString();
    return row;
}

export function rating(score) {
    if (score === null || score === undefined) return 'unknown';
    if (score >= 90) return 'good';
    if (score >= 50) return 'needs improvement';
    return 'poor';
}
