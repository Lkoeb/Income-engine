// Extract schema.org items from a page (JSON-LD and microdata) and check them
// against the required and recommended properties Google documents for rich results.

// required: every entry must be present. An entry like 'offers|review|aggregateRating'
// means at least one of those. recommended: missing ones become warnings.
export const RULES = {
    Product: { required: ['name', 'offers|review|aggregateRating'], recommended: ['image', 'description', 'sku', 'brand'] },
    Offer: { required: ['price|priceSpecification'], recommended: ['priceCurrency', 'availability', 'url'] },
    AggregateRating: { required: ['ratingValue', 'ratingCount|reviewCount'], recommended: ['bestRating'] },
    Review: { required: ['author', 'reviewRating|reviewBody'], recommended: ['datePublished'] },
    Article: { required: ['headline'], recommended: ['image', 'datePublished', 'dateModified', 'author'] },
    NewsArticle: { required: ['headline'], recommended: ['image', 'datePublished', 'dateModified', 'author'] },
    BlogPosting: { required: ['headline'], recommended: ['image', 'datePublished', 'dateModified', 'author'] },
    Organization: { required: ['name'], recommended: ['url', 'logo', 'sameAs'] },
    LocalBusiness: { required: ['name', 'address'], recommended: ['telephone', 'openingHoursSpecification|openingHours', 'geo', 'url', 'priceRange', 'image'] },
    BreadcrumbList: { required: ['itemListElement'], recommended: [] },
    FAQPage: { required: ['mainEntity'], recommended: [] },
    Question: { required: ['name', 'acceptedAnswer'], recommended: [] },
    Recipe: { required: ['name', 'image'], recommended: ['recipeIngredient', 'recipeInstructions', 'totalTime', 'aggregateRating', 'author', 'nutrition'] },
    Event: { required: ['name', 'startDate', 'location'], recommended: ['endDate', 'image', 'description', 'offers', 'organizer', 'eventStatus'] },
    JobPosting: { required: ['title', 'description', 'datePosted', 'hiringOrganization', 'jobLocation|applicantLocationRequirements'], recommended: ['validThrough', 'employmentType', 'baseSalary'] },
    VideoObject: { required: ['name', 'thumbnailUrl', 'uploadDate'], recommended: ['description', 'duration', 'contentUrl|embedUrl'] },
    HowTo: { required: ['name', 'step'], recommended: ['image', 'totalTime'] },
    SoftwareApplication: { required: ['name', 'offers'], recommended: ['aggregateRating', 'operatingSystem', 'applicationCategory'] },
    Course: { required: ['name', 'description'], recommended: ['provider'] },
    WebSite: { required: ['name|url'], recommended: ['potentialAction'] },
    Person: { required: ['name'], recommended: [] },
};

// Types that inherit LocalBusiness rules.
const LOCAL_BUSINESS_SUBTYPES = /^(Restaurant|Store|Dentist|Physician|MedicalClinic|LegalService|Attorney|RealEstateAgent|AutoRepair|HomeAndConstructionBusiness|Plumber|Electrician|HVACBusiness|RoofingContractor|HairSalon|BeautySalon|DaySpa|HealthClub|Hotel|LodgingBusiness|FoodEstablishment|Bakery|CafeOrCoffeeShop|BarOrPub|ProfessionalService|AccountingService|FinancialService|InsuranceAgency|TravelAgency|ChildCare|DryCleaningOrLaundry|Locksmith|MovingCompany|AutoDealer|GasStation|VeterinaryCare|Optician|Pharmacy)$/;

const typesOf = (item) => {
    const t = item?.['@type'];
    return (Array.isArray(t) ? t : t ? [t] : []).map((x) => String(x).replace(/^https?:\/\/schema\.org\//, ''));
};

const has = (item, prop) => prop.split('|').some((p) => {
    const v = item[p];
    return v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);
});

export function rulesFor(type) {
    if (RULES[type]) return RULES[type];
    if (LOCAL_BUSINESS_SUBTYPES.test(type)) return RULES.LocalBusiness;
    return null;
}

// Walk an item and all nested objects, validating each typed node.
export function validate(item, path = '') {
    const results = [];
    const visit = (node, p) => {
        if (Array.isArray(node)) {
            node.forEach((n, i) => visit(n, `${p}[${i}]`));
            return;
        }
        if (!node || typeof node !== 'object') return;
        for (const type of typesOf(node)) {
            const rule = rulesFor(type);
            if (!rule) continue;
            const errors = rule.required.filter((r) => !has(node, r)).map((r) => `Missing required property "${r.replace(/\|/g, '" or "')}"`);
            const warnings = rule.recommended.filter((r) => !has(node, r)).map((r) => `Missing recommended property "${r.replace(/\|/g, '" or "')}"`);
            if (type === 'BreadcrumbList' && Array.isArray(node.itemListElement)) {
                node.itemListElement.forEach((li, i) => {
                    if (li && li.position === undefined) errors.push(`Breadcrumb item ${i + 1} has no "position"`);
                    if (li && li.name === undefined && !(li.item && li.item.name)) errors.push(`Breadcrumb item ${i + 1} has no "name"`);
                });
            }
            results.push({ type, path: p || '/', errors, warnings });
        }
        for (const [k, v] of Object.entries(node)) {
            if (k.startsWith('@')) continue;
            if (v && typeof v === 'object') visit(v, `${p}/${k}`);
        }
    };
    visit(item, path);
    return results;
}

export function extractJsonLd($) {
    const items = [];
    const parseErrors = [];
    $('script[type="application/ld+json"]').each((i, el) => {
        const raw = $(el).contents().text();
        try {
            const data = JSON.parse(raw);
            const list = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data];
            for (const it of list) items.push(it);
        } catch (e) {
            parseErrors.push(`JSON-LD block ${i + 1} is not valid JSON: ${e.message}`);
        }
    });
    return { items, parseErrors };
}

// Minimal microdata reader: builds nested objects from itemscope/itemprop.
export function extractMicrodata($) {
    const read = (el) => {
        const $el = $(el);
        const obj = {};
        const type = $el.attr('itemtype');
        if (type) obj['@type'] = type.split(/\s+/).map((t) => t.replace(/^https?:\/\/schema\.org\//, ''));
        if (obj['@type'] && obj['@type'].length === 1) obj['@type'] = obj['@type'][0];
        $el.find('[itemprop]').each((_, p) => {
            const $p = $(p);
            // only direct properties of this scope
            if ($p.parents('[itemscope]').first()[0] !== el) return;
            const name = $p.attr('itemprop');
            let value;
            if ($p.is('[itemscope]')) value = read(p);
            else value = $p.attr('content') ?? $p.attr('href') ?? $p.attr('src') ?? $p.attr('datetime') ?? $p.text().replace(/\s+/g, ' ').trim();
            for (const n of name.split(/\s+/)) {
                if (obj[n] === undefined) obj[n] = value;
                else obj[n] = [].concat(obj[n], value);
            }
        });
        return obj;
    };
    return $('[itemscope]').filter((_, el) => !$(el).is('[itemprop]')).map((_, el) => read(el)).get();
}

export function analyze($, url) {
    const { items: jsonLd, parseErrors } = extractJsonLd($);
    const microdata = extractMicrodata($);
    const checks = [
        ...jsonLd.flatMap((it) => validate(it).map((r) => ({ ...r, format: 'JSON-LD' }))),
        ...microdata.flatMap((it) => validate(it).map((r) => ({ ...r, format: 'Microdata' }))),
    ];
    const types = [...new Set([...jsonLd, ...microdata].flatMap(typesOf))];
    const errorCount = checks.reduce((n, c) => n + c.errors.length, 0) + parseErrors.length;
    const warningCount = checks.reduce((n, c) => n + c.warnings.length, 0);
    return {
        url,
        hasStructuredData: jsonLd.length + microdata.length > 0,
        types,
        formats: [jsonLd.length ? 'JSON-LD' : null, microdata.length ? 'Microdata' : null].filter(Boolean),
        errorCount,
        warningCount,
        parseErrors,
        checks,
        jsonLd,
        microdata,
    };
}
