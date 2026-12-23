const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');
const backToTop = document.querySelector('.back-to-top');
const yearEl = document.getElementById('year');
const motionToggles = Array.from(document.querySelectorAll('.motion-toggle'));
const consentBanner = document.querySelector('.consent-banner');
const analyticsTemplate = document.querySelector('script[data-analytics-template]');
const metricElements = Array.from(document.querySelectorAll('.metric[data-count-to]'));
let metricObserver = null;
const metricFormatters = new WeakMap();

const displayEmailAddress = 'etlgisconsulting@outlook.com';

const metricEaseOut = (t) => 1 - Math.pow(1 - t, 3);

const getMetricFormattingConfig = (metric) => {
    if (metricFormatters.has(metric)) {
        return metricFormatters.get(metric);
    }

    const decimalsAttr = metric.getAttribute('data-decimals');
    const decimalsRaw = Number(decimalsAttr);
    const decimals = Number.isFinite(decimalsRaw) ? Math.max(0, decimalsRaw) : 0;
    const locale = metric.getAttribute('data-locale') || 'en-US';
    const notation = metric.getAttribute('data-format') === 'compact' ? 'compact' : 'standard';
    const prefix = metric.getAttribute('data-prefix') || '';
    const suffix = metric.getAttribute('data-suffix') || '';

    const formatter = new Intl.NumberFormat(locale, {
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals,
        notation,
    });

    const config = { formatter, prefix, suffix };
    metricFormatters.set(metric, config);
    return config;
};

const setMetricDisplayValue = (metric, value) => {
    const valueElement = metric.querySelector('.metric-value');
    if (!valueElement) {
        return;
    }

    const { formatter, prefix, suffix } = getMetricFormattingConfig(metric);
    const safeValue = Number.isFinite(value) ? value : 0;
    valueElement.textContent = `${prefix}${formatter.format(safeValue)}${suffix}`;
};

const animateMetric = (metric) => {
    const targetValue = Number(metric.getAttribute('data-count-to'));
    if (!Number.isFinite(targetValue) || targetValue <= 0) {
        setMetricDisplayValue(metric, targetValue || 0);
        metric.dataset.metricAnimated = 'true';
        return;
    }

    const duration = 1800;
    let startTime = null;

    const step = (timestamp) => {
        if (!startTime) {
            startTime = timestamp;
        }
        const progress = Math.min((timestamp - startTime) / duration, 1);
        const eased = metricEaseOut(progress);
        setMetricDisplayValue(metric, targetValue * eased);
        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            setMetricDisplayValue(metric, targetValue);
            metric.dataset.metricAnimated = 'true';
        }
    };

    requestAnimationFrame(step);
};

const initializeMetricAnimations = (reduceMotion) => {
    if (!metricElements.length) {
        return;
    }

    if (metricObserver) {
        metricObserver.disconnect();
        metricObserver = null;
    }

    if (reduceMotion) {
        metricElements.forEach((metric) => {
            if (!metric.dataset.metricAnimated) {
                metric.dataset.metricAnimated = 'false';
            }
            const targetValue = Number(metric.getAttribute('data-count-to')) || 0;
            setMetricDisplayValue(metric, targetValue);
            metric.dataset.metricAnimated = 'true';
        });
        return;
    }

    metricElements.forEach((metric) => {
        metric.dataset.metricAnimated = 'false';
        setMetricDisplayValue(metric, 0);
    });

    metricObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) {
                return;
            }
            const metric = entry.target;
            observer.unobserve(metric);
            if (metric.dataset.metricAnimated === 'true') {
                return;
            }
            animateMetric(metric);
        });
    }, { threshold: 0.4 });

    metricElements.forEach((metric) => {
        metricObserver.observe(metric);
    });
};

let lastFocusedBeforeMenu = null;
let focusTrapHandler = null;

const focusableSelectors = [
    'a[href]',
    'area[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

const isToggleVisible = () => {
    if (!navToggle) return false;
    return window.getComputedStyle(navToggle).display !== 'none';
};

const closeMenu = ({ restoreFocus = true } = {}) => {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute('aria-expanded', 'false');
    navLinks.classList.remove('open');
    navLinks.setAttribute('aria-hidden', 'true');
    if (focusTrapHandler) {
        navLinks.removeEventListener('keydown', focusTrapHandler);
        focusTrapHandler = null;
    }
    if (restoreFocus && lastFocusedBeforeMenu) {
        lastFocusedBeforeMenu.focus();
    }
};

const openMenu = () => {
    if (!navToggle || !navLinks) return;
    lastFocusedBeforeMenu = document.activeElement;
    navToggle.setAttribute('aria-expanded', 'true');
    navLinks.classList.add('open');
    navLinks.setAttribute('aria-hidden', 'false');

    const focusableItems = Array.from(navLinks.querySelectorAll(focusableSelectors));
    if (focusableItems.length) {
        const [firstItem] = focusableItems;
        const lastItem = focusableItems[focusableItems.length - 1];
        focusTrapHandler = (event) => {
            if (event.key !== 'Tab') return;
            if (event.shiftKey && document.activeElement === firstItem) {
                event.preventDefault();
                lastItem.focus();
            } else if (!event.shiftKey && document.activeElement === lastItem) {
                event.preventDefault();
                firstItem.focus();
            }
        };
        navLinks.addEventListener('keydown', focusTrapHandler);
        firstItem.focus();
    }
};

const syncMenuForViewport = () => {
    if (!navLinks) return;
    if (!navToggle || !isToggleVisible()) {
        navLinks.classList.remove('open');
        navLinks.removeAttribute('aria-hidden');
        if (navToggle) {
            navToggle.setAttribute('aria-expanded', 'false');
        }
        if (focusTrapHandler) {
            navLinks.removeEventListener('keydown', focusTrapHandler);
            focusTrapHandler = null;
        }
        return;
    }

    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    navLinks.classList.toggle('open', expanded);
    navLinks.setAttribute('aria-hidden', expanded ? 'false' : 'true');
};

const toggleNav = () => {
    if (!navToggle) return;
    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    if (expanded) {
        closeMenu();
    } else {
        openMenu();
    }
};

syncMenuForViewport();

if (navToggle) {
    navToggle.addEventListener('click', toggleNav);
    navToggle.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            closeMenu();
        }
    });
}

if (navLinks) {
    navLinks.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
            if (isToggleVisible()) {
                closeMenu({ restoreFocus: false });
            }
        });
    });
}

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navToggle && navToggle.getAttribute('aria-expanded') === 'true') {
        closeMenu();
    }
});

window.addEventListener('resize', syncMenuForViewport);

const updateBackToTop = () => {
    if (!backToTop) return;
    if (window.scrollY > 400) {
        backToTop.classList.add('visible');
    } else {
        backToTop.classList.remove('visible');
    }
};

window.addEventListener('scroll', updateBackToTop);
updateBackToTop();

if (backToTop) {
    backToTop.addEventListener('click', (event) => {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
}

const applyMotionPreference = (preference) => {
    const reduced = preference === 'reduced';
    document.body.dataset.motion = reduced ? 'reduced' : 'animated';
    motionToggles.forEach((toggle) => {
        toggle.setAttribute('aria-pressed', reduced ? 'true' : 'false');
        toggle.textContent = reduced ? 'Enable motion' : 'Reduce motion';
    });
};

const motionPreferenceMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
const storedMotionPreference = localStorage.getItem('motion-preference');
const prefersReduced = motionPreferenceMedia.matches;
const initialPreference = storedMotionPreference || (prefersReduced ? 'reduced' : 'animated');
applyMotionPreference(initialPreference);
initializeMetricAnimations(initialPreference === 'reduced');

motionToggles.forEach((toggle) => {
    toggle.addEventListener('click', () => {
        const current = document.body.dataset.motion === 'reduced' ? 'reduced' : 'animated';
        const next = current === 'reduced' ? 'animated' : 'reduced';
        localStorage.setItem('motion-preference', next);
        applyMotionPreference(next);
        initializeMetricAnimations(next === 'reduced');
    });
});

if (!storedMotionPreference) {
    motionPreferenceMedia.addEventListener('change', (event) => {
        applyMotionPreference(event.matches ? 'reduced' : 'animated');
        initializeMetricAnimations(event.matches);
    });
}

const buildTrackingPayload = () => {
    const params = new URLSearchParams(window.location.search);
    return {
        pagePath: window.location.pathname,
        referrer: document.referrer || '',
        utmSource: params.get('utm_source') || '',
        utmMedium: params.get('utm_medium') || '',
        utmCampaign: params.get('utm_campaign') || '',
        utmTerm: params.get('utm_term') || '',
        utmContent: params.get('utm_content') || '',
    };
};

const updateHiddenTrackingFields = (form) => {
    if (!form) {
        return;
    }
    const tracking = buildTrackingPayload();
    Object.entries(tracking).forEach(([key, value]) => {
        const input = form.querySelector(`input[name="${key}"]`);
        if (input) {
            input.value = value;
        }
    });
};

const submitSecureForm = async ({ form, responseEl, endpoint, successMessage }) => {
    if (!form || !responseEl) {
        return;
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        updateHiddenTrackingFields(form);

        if (!form.checkValidity()) {
            responseEl.textContent = 'Please complete all required fields before submitting.';
            responseEl.style.color = '#e38b17';
            return;
        }

        responseEl.textContent = 'Submitting your request securely…';
        responseEl.style.color = '#0f7ae5';

        const formData = new FormData(form);
        const payload = Object.fromEntries(formData.entries());

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data?.message || 'Network response was not ok');
            }

            responseEl.textContent = successMessage(data, payload);
            responseEl.style.color = '#0f7ae5';
            form.reset();
        } catch (error) {
            responseEl.textContent = error?.message || `We were unable to submit your request automatically. Please email ${displayEmailAddress}.`;
            responseEl.style.color = '#d9423a';
        }
    });
};

const contactForm = document.getElementById('contact-form');
const formResponse = document.querySelector('.form-response');

if (contactForm && formResponse) {
    submitSecureForm({
        form: contactForm,
        responseEl: formResponse,
        endpoint: '/api/consultation',
        successMessage: (data, payload) => {
            const name = payload['full-name'] ? `, ${payload['full-name']}` : '';
            const leadId = data?.leadId ? ` Your reference ID is ${data.leadId}.` : '';
            return `Thanks${name}! We received your request and will follow up within one business day.${leadId}`;
        },
    });
}

const playbookForm = document.getElementById('playbook-form');
const playbookMessage = playbookForm ? playbookForm.querySelector('.playbook-message') : document.querySelector('.playbook-message');
const playbookDownloads = document.querySelector('.playbook-downloads');
const playbookAccessKey = 'playbook-access-granted';

const revealPlaybookDownloads = () => {
    if (!playbookDownloads) {
        return;
    }
    playbookDownloads.hidden = false;
    playbookDownloads.classList.add('playbook-downloads--visible');
};

if (localStorage.getItem(playbookAccessKey) === 'true') {
    revealPlaybookDownloads();
    if (playbookMessage) {
        playbookMessage.textContent = 'Downloads ready—feel free to grab the playbooks again.';
        playbookMessage.style.color = '#0f7ae5';
    }
}

if (playbookForm) {
    submitSecureForm({
        form: playbookForm,
        responseEl: playbookMessage,
        endpoint: '/api/playbook',
        successMessage: (data) => {
            localStorage.setItem(playbookAccessKey, 'true');
            revealPlaybookDownloads();
            const leadId = data?.leadId ? ` Reference ID ${data.leadId}.` : '';
            return `Playbooks unlocked! Downloads are ready and a copy has been emailed.${leadId}`;
        },
    });
}

const caseModalOverlays = Array.from(document.querySelectorAll('[data-case-modal]'));
const caseModalTriggers = Array.from(document.querySelectorAll('[data-case-modal-trigger]'));
const caseModalCloseButtons = Array.from(document.querySelectorAll('[data-case-modal-close]'));
const modalFocusHandlers = new WeakMap();
let activeCaseModal = null;
let lastFocusedBeforeCaseModal = null;

const closeCaseModal = () => {
    if (!activeCaseModal) {
        return;
    }

    activeCaseModal.setAttribute('aria-hidden', 'true');
    const handler = modalFocusHandlers.get(activeCaseModal);
    if (handler) {
        activeCaseModal.removeEventListener('keydown', handler);
        modalFocusHandlers.delete(activeCaseModal);
    }
    document.body.classList.remove('modal-open');

    if (lastFocusedBeforeCaseModal && typeof lastFocusedBeforeCaseModal.focus === 'function') {
        lastFocusedBeforeCaseModal.focus({ preventScroll: true });
    }

    activeCaseModal = null;
    lastFocusedBeforeCaseModal = null;
};

const openCaseModal = (modal) => {
    if (!modal || activeCaseModal === modal) {
        return;
    }

    lastFocusedBeforeCaseModal = document.activeElement;
    activeCaseModal = modal;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    const focusableElements = Array.from(modal.querySelectorAll(focusableSelectors));
    const focusTrapHandler = (event) => {
        if (event.key !== 'Tab' || focusableElements.length === 0) {
            return;
        }

        const [firstItem] = focusableElements;
        const lastItem = focusableElements[focusableElements.length - 1];

        if (event.shiftKey && document.activeElement === firstItem) {
            event.preventDefault();
            lastItem.focus();
        } else if (!event.shiftKey && document.activeElement === lastItem) {
            event.preventDefault();
            firstItem.focus();
        }
    };

    modal.addEventListener('keydown', focusTrapHandler);
    modalFocusHandlers.set(modal, focusTrapHandler);

    if (focusableElements.length) {
        focusableElements[0].focus();
    } else {
        modal.focus({ preventScroll: true });
    }
};

const openCaseModalById = (modalId) => {
    const modal = caseModalOverlays.find((element) => element.id === modalId);
    if (!modal) {
        return;
    }
    openCaseModal(modal);
};

caseModalTriggers.forEach((trigger) => {
    const targetId = trigger.getAttribute('data-case-modal-trigger');
    trigger.addEventListener('click', () => openCaseModalById(targetId));
});

caseModalCloseButtons.forEach((button) => {
    button.addEventListener('click', () => closeCaseModal());
});

caseModalOverlays.forEach((modal) => {
    modal.setAttribute('aria-hidden', modal.getAttribute('aria-hidden') || 'true');
    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            closeCaseModal();
        }
    });
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeCaseModal) {
        closeCaseModal();
    }
});

const loadAnalytics = () => {
    if (!analyticsTemplate || document.querySelector('script[data-analytics-loaded]')) {
        return;
    }
    const script = document.createElement('script');
    script.src = analyticsTemplate.getAttribute('data-src');
    script.defer = true;
    script.setAttribute('data-domain', analyticsTemplate.getAttribute('data-domain'));
    script.setAttribute('data-analytics-loaded', 'true');
    document.head.appendChild(script);
};

const setAnalyticsConsent = (status) => {
    localStorage.setItem('analytics-consent', status);
    localStorage.setItem('analytics-consent-ts', new Date().toISOString());
    if (status === 'granted') {
        loadAnalytics();
    }
    if (consentBanner) {
        consentBanner.classList.remove('visible');
    }
};

if (consentBanner) {
    const storedConsent = localStorage.getItem('analytics-consent');
    if (storedConsent === 'granted') {
        loadAnalytics();
    } else if (storedConsent !== 'denied') {
        requestAnimationFrame(() => {
            consentBanner.classList.add('visible');
        });
    }

    const acceptButton = consentBanner.querySelector('[data-consent-accept]');
    const declineButton = consentBanner.querySelector('[data-consent-decline]');
    if (acceptButton) {
        acceptButton.addEventListener('click', () => setAnalyticsConsent('granted'));
    }
    if (declineButton) {
        declineButton.addEventListener('click', () => setAnalyticsConsent('denied'));
    }
}

document.querySelectorAll('[data-analytics-preferences]').forEach((button) => {
    button.addEventListener('click', () => {
        if (consentBanner) {
            consentBanner.classList.add('visible');
        }
    });
});

window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && consentBanner?.classList.contains('visible')) {
        consentBanner.classList.remove('visible');
    }
});

const mapContainer = document.getElementById('office-map');

if (mapContainer && typeof L !== 'undefined') {
    const map = L.map(mapContainer, {
        scrollWheelZoom: false,
        maxZoom: 16,
    }).setView([30.3322, -81.6557], 10);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const hubs = [
        {
            coordinates: [35.2271, -80.8431],
            title: 'Charlotte, North Carolina',
            description: 'Mobility analytics, utility network strategy, and executive briefings.',
        },
        {
            coordinates: [30.3322, -81.6557],
            title: 'Jacksonville, Florida',
            description: 'City and county GIS modernization, public safety dashboards, and data governance.',
        },
        {
            coordinates: [38.9072, -77.0369],
            title: 'Washington, D.C.',
            description: 'Federal agency spatial governance, security alignment, and mission analytics.',
        },
    ];

    hubs.forEach(({ coordinates, title, description }) => {
        L.marker(coordinates)
            .addTo(map)
            .bindPopup(`<strong>${title}</strong><br>${description}`);
    });
}

const navigationButton = document.querySelector('[data-navigate-headquarters]');

if (navigationButton) {
    const destination = encodeURIComponent('Jacksonville, Florida');
    const defaultLabel = navigationButton.textContent;

    const openDirections = (origin) => {
        const originParam = origin ? `&origin=${origin}` : '';
        const url = `https://www.google.com/maps/dir/?api=1&destination=${destination}${originParam}`;
        window.open(url, '_blank', 'noopener');
    };

    const resetButton = () => {
        navigationButton.disabled = false;
        navigationButton.textContent = defaultLabel;
    };

    navigationButton.addEventListener('click', () => {
        navigationButton.disabled = true;
        navigationButton.textContent = 'Opening directions…';

        if (!('geolocation' in navigator)) {
            openDirections('');
            resetButton();
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const origin = `${position.coords.latitude},${position.coords.longitude}`;
                openDirections(origin);
                resetButton();
            },
            () => {
                openDirections('');
                resetButton();
            },
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 }
        );
    });
}

const chatPanels = Array.from(document.querySelectorAll('[data-chat-panel], [data-floating-chat-panel]'));
const floatingChatPanel = document.querySelector('[data-floating-chat-panel]');
const floatingChatToggle = document.querySelector('[data-chat-toggle]');
const chatOpenButtons = Array.from(document.querySelectorAll('[data-chat-open]'));
const chatCloseButtons = Array.from(document.querySelectorAll('[data-chat-close]'));
const chatPromptButtons = Array.from(document.querySelectorAll('[data-chat-prompt]'));

const assistantResponses = [
    {
        patterns: ['record', 'digit', 'scan', 'archive', 'ocr', 'metadata', 'index'],
        response: 'For records modernization, ETL GIS Consulting LLC focuses on indexing architecture, metadata schemas, OCR planning, QA standards, and retrieval workflows so records become searchable, governed, and connected to operations.',
    },
    {
        patterns: ['gis', 'map', 'spatial', 'layer', 'arcgis', 'geospatial'],
        response: 'For GIS integration, we connect records, locations, assets, and operational layers through spatial databases, map-based search, data governance, and analysis patterns that support public-sector decisions.',
    },
    {
        patterns: ['etl', 'data', 'database', 'sql', 'python', 'workflow', 'pipeline'],
        response: 'For structured data systems, we design ETL pipelines, SQL/Python workflows, taxonomies, and quality controls that move information cleanly between legacy systems, GIS platforms, and reporting needs.',
    },
    {
        patterns: ['ai', 'automation', 'automate', 'classification', 'assistant'],
        response: 'AI-integrated automation is approached practically: identify repeatable work, keep human review and governance in place, and use automation to improve classification, retrieval support, triage, and staff productivity.',
    },
    {
        patterns: ['consult', 'schedule', 'book', 'price', 'cost', 'proposal', 'procurement'],
        response: 'The recommended next step is a focused consultation. We review your goals, users, data, systems, workflow, timeline, and procurement needs, then recommend a practical path forward before any tailored proposal is prepared.',
    },
];

const getAssistantResponse = (message) => {
    const normalized = message.toLowerCase();
    const matched = assistantResponses.find((item) => item.patterns.some((pattern) => normalized.includes(pattern)));
    if (matched) {
        return matched.response;
    }
    return 'ETL GIS Consulting LLC helps government agencies, businesses, nonprofits, and entrepreneurs modernize GIS, integrate AI, automate workflows, build custom software, and improve data-driven decisions. Share your technology challenge or request a consultation for a focused review.';
};

const appendChatMessage = (messagesEl, text, type = 'assistant') => {
    if (!messagesEl || !text) {
        return;
    }
    const messageEl = document.createElement('p');
    messageEl.className = `chat-message chat-message-${type}`;
    messageEl.textContent = text;
    messagesEl.append(messageEl);
    messagesEl.scrollTop = messagesEl.scrollHeight;
};

const handleChatSubmission = (form, messageOverride = '') => {
    const input = form.querySelector('[data-chat-input]');
    const messages = form.closest('[data-chat-panel], [data-floating-chat-panel]')?.querySelector('[data-chat-messages]');
    const message = (messageOverride || input?.value || '').trim();
    if (!message) {
        return;
    }
    appendChatMessage(messages, message, 'user');
    appendChatMessage(messages, getAssistantResponse(message), 'assistant');
    if (input) {
        input.value = '';
    }
};

const openFloatingChat = () => {
    if (!floatingChatPanel || !floatingChatToggle) {
        return;
    }
    floatingChatPanel.hidden = false;
    floatingChatToggle.setAttribute('aria-expanded', 'true');
    const input = floatingChatPanel.querySelector('[data-chat-input]');
    if (input) {
        input.focus();
    }
};

const closeFloatingChat = () => {
    if (!floatingChatPanel || !floatingChatToggle) {
        return;
    }
    floatingChatPanel.hidden = true;
    floatingChatToggle.setAttribute('aria-expanded', 'false');
};

chatPanels.forEach((panel) => {
    const form = panel.querySelector('[data-chat-form]');
    if (!form) {
        return;
    }
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        handleChatSubmission(form);
    });
});

if (floatingChatToggle) {
    floatingChatToggle.addEventListener('click', () => {
        if (floatingChatPanel?.hidden) {
            openFloatingChat();
        } else {
            closeFloatingChat();
        }
    });
}

chatOpenButtons.forEach((button) => {
    button.addEventListener('click', openFloatingChat);
});

chatCloseButtons.forEach((button) => {
    button.addEventListener('click', closeFloatingChat);
});

chatPromptButtons.forEach((button) => {
    button.addEventListener('click', () => {
        const prompt = button.dataset.chatPrompt || button.textContent || '';
        const embeddedForm = document.querySelector('.embedded-chat [data-chat-form]');
        if (embeddedForm) {
            handleChatSubmission(embeddedForm, prompt);
        }
    });
});

/* =====================================================================
   Omoluabi Agent widget — the ETL front desk agent, built into the site.
   Replaces the legacy floating chat: its toggle and panel are hidden and
   every chat opener now opens the agent. The agent lives at
   omoluabi-agent.vercel.app (embed mode: no splash, visitor tabs only);
   bookings and leads land in the agent, where the owner sees them.
   ===================================================================== */
(function () {
    var AGENT_URL = 'https://omoluabi-agent.vercel.app/?embed=1';
    var CREST = 'https://omoluabi-agent.vercel.app/assets/crest.webp';

    var css = [
        '[data-chat-toggle],[data-floating-chat-panel]{display:none !important;}',
        '.oa-btn{position:fixed;right:18px;bottom:18px;z-index:9998;display:flex;align-items:center;gap:9px;',
        'background:#0b1c30;border:1px solid #d9b878;color:#f3e5c3;border-radius:999px;padding:8px 16px 8px 8px;',
        'font:600 15px/1.1 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;',
        'box-shadow:0 12px 32px rgba(2,8,18,.45);}',
        '.oa-btn img{width:38px;height:38px;border-radius:50%;display:block;}',
        '.oa-btn:hover{border-color:#f0cd8a;}',
        '.oa-panel{position:fixed;right:18px;bottom:86px;z-index:9999;width:min(392px,calc(100vw - 24px));',
        'height:min(600px,calc(100dvh - 110px));background:#0b1c30;border:1px solid rgba(217,184,120,.55);',
        'border-radius:20px;overflow:hidden;display:none;flex-direction:column;',
        'box-shadow:0 24px 60px rgba(2,8,18,.55);}',
        '.oa-panel.open{display:flex;}',
        '.oa-head{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#0e2440;color:#f3e5c3;',
        'font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;}',
        '.oa-head img{width:32px;height:32px;border-radius:50%;}',
        '.oa-head small{display:block;font-weight:500;color:#9fb1c4;font-size:12px;}',
        '.oa-x{margin-left:auto;background:transparent;border:1px solid rgba(217,184,120,.5);color:#f3e5c3;',
        'width:32px;height:32px;border-radius:50%;font-size:16px;cursor:pointer;line-height:1;}',
        '.oa-frame{flex:1;width:100%;border:0;background:#0b1c30;}',
        '@media (max-width:640px){.oa-panel{right:0;bottom:0;width:100vw;height:100dvh;border-radius:0;border:0;}',
        '.oa-btn{bottom:14px;right:14px;}}'
    ].join('');
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var btn = document.createElement('button');
    btn.className = 'oa-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Chat with the ETL GIS agent');
    btn.innerHTML = '<img src="' + CREST + '" alt="">Chat with our agent';

    var panel = document.createElement('div');
    panel.className = 'oa-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'ETL GIS Consulting agent');
    panel.innerHTML =
        '<div class="oa-head"><img src="' + CREST + '" alt=""><span>Omoluabi Agent<small>ETL GIS Consulting LLC · answers 24/7</small></span>' +
        '<button class="oa-x" type="button" aria-label="Close chat">&#10005;</button></div>' +
        '<iframe class="oa-frame" title="ETL GIS Consulting agent" data-src="' + AGENT_URL + '" allow="microphone"></iframe>';

    document.body.appendChild(btn);
    document.body.appendChild(panel);

    var frame = panel.querySelector('.oa-frame');
    var loaded = false;
    function openPanel() {
        if (!loaded) { frame.src = frame.getAttribute('data-src'); loaded = true; }
        panel.classList.add('open');
    }
    function closePanel() { panel.classList.remove('open'); }
    btn.addEventListener('click', function () {
        if (panel.classList.contains('open')) { closePanel(); } else { openPanel(); }
    });
    panel.querySelector('.oa-x').addEventListener('click', closePanel);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closePanel(); });
    // Every legacy chat opener now opens the agent instead.
    document.addEventListener('click', function (e) {
        if (e.target.closest('[data-chat-open],[data-chat-prompt]')) {
            e.preventDefault();
            e.stopPropagation();
            openPanel();
        }
    }, true);
})();
