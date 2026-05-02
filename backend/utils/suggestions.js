export function generateSuggestions(metrics, audit) {
    const suggestions = [];
    const { lcp, cls, fid, ttfb } = metrics;

    if (lcp !== null && lcp > 2500) {
        suggestions.push("Reduce Largest Contentful Paint by optimizing hero images, deferring non-critical resources, and using responsive image sizes.");
    }
    if (cls !== null && cls > 0.1) {
        suggestions.push("Fix layout shifts by reserving image dimensions, loading fonts properly, and avoiding dynamically injected content above the fold.");
    }
    if (fid !== null && fid > 100) {
        suggestions.push("Improve input responsiveness by splitting JavaScript bundles, deferring unused code, and reducing main-thread work.");
    }
    if (ttfb !== null && ttfb > 600) {
        suggestions.push("Improve server response time (TTFB) with caching, CDN edge delivery, and smaller payloads.");
    }

    const opportunities = [];
    if (audit?.audits) {
        const audits = audit.audits;
        if (audits["largest-contentful-paint"]?.score < 0.9) {
            opportunities.push("Lighthouse recommends optimizing text and image rendering for faster LCP.");
        }
        if (audits["unused-javascript"]?.score < 0.9) {
            opportunities.push("Remove or lazy-load unused JavaScript to reduce bundle size.");
        }
        if (audits["offscreen-images"]?.score < 0.9) {
            opportunities.push("Lazy-load offscreen images to reduce initial load cost.");
        }
    }

    return [...suggestions, ...opportunities].slice(0, 6);
}
