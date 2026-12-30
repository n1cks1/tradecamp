// Only the opt-in local build connects to the self-hosted dashboard.
if (import.meta.env.MODE === 'analytics' && location.origin === 'http://127.0.0.1:5173') {
    const websiteId = import.meta.env.VITE_SEENTICS_WEBSITE_ID;
    // The Cashflow form uses GET. Do not send URLs containing form data.
    const hasEmail = new URLSearchParams(location.search).has('email');
    if (websiteId && !hasEmail) {
        const script = document.createElement('script');
        script.src = '/trackers/seentics.min.js';
        script.dataset.websiteId = websiteId;
        script.dataset.apiHost = location.origin;
        script.dataset.captureConsole = 'off';
        script.dataset.captureNetwork = 'off';
        script.referrerPolicy = 'no-referrer';
        document.head.append(script);
    }
}
