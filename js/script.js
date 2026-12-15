(function () {
  // Always reload onto the top of the home page: without this, the browser
  // restores whatever scroll position was last recorded (possibly deep into
  // a different view) before this script gets a chance to pick the active
  // view, so a refresh could visibly land mid-page.
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  if (!window.location.hash) {
    window.scrollTo(0, 0);
  }

  var navItems = document.querySelectorAll('.header-link[data-view]');
  var views = document.querySelectorAll('.view');

  function showView(name, anchorId) {
    views.forEach(function (view) {
      var isNowActive = view.dataset.viewPanel === name;
      view.classList.toggle('is-active', isNowActive);
      if (isNowActive) {
        // A sweep-reveal container inside this view may have started out
        // hidden (display: none), which the IntersectionObserver can miss
        // when the view later becomes visible. Re-check its geometry now;
        // reading getBoundingClientRect() right after the class toggle
        // forces the browser to lay out synchronously, so this sees the
        // up-to-date (now visible) geometry without waiting on rAF.
        view.querySelectorAll('.expertise-pills, .stats-sweep, .journey, .illu-eye').forEach(function (el) {
          if (el.__sweepCheck) el.__sweepCheck();
        });
      }
    });
    navItems.forEach(function (item) {
      var isActive = item.dataset.view === name;
      item.classList.toggle('is-active', isActive);
      if (isActive) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });

    // A link to a whole view starts at the top: scrolling to the section itself
    // would slide its title under the sticky header.
    if (anchorId && anchorId !== 'view-' + name) {
      var target = document.getElementById(anchorId);
      if (target) target.scrollIntoView();
    } else {
      window.scrollTo(0, 0);
    }
  }

  navItems.forEach(function (item) {
    item.addEventListener('click', function () {
      showView(item.dataset.view);
    });
  });

  document.querySelectorAll('[data-nav]').forEach(function (el) {
    el.addEventListener('click', function (e) {
      e.preventDefault();
      showView(el.dataset.nav, el.dataset.anchor);
    });
  });

  // Email links: copy the address to the clipboard instead of triggering
  // the OS "choose a mail app" dialog. Falls back to mailto: if the
  // clipboard API is unavailable or denied.
  document.querySelectorAll('a[href^="mailto:"]').forEach(function (link) {
    var originalHTML = null;
    var revertTimer = null;
    link.addEventListener('click', function (e) {
      e.preventDefault();
      var email = link.href.replace('mailto:', '').split('?')[0];
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        window.location.href = link.href;
        return;
      }
      // Remember the label shown right now (it depends on the language).
      if (!link.classList.contains('is-copied')) originalHTML = link.innerHTML;
      navigator.clipboard.writeText(email).then(function () {
        clearTimeout(revertTimer);
        link.textContent = document.documentElement.lang === 'en' ? 'Email copied!' : 'E-mail copié !';
        link.classList.add('is-copied');
        revertTimer = setTimeout(function () {
          link.innerHTML = originalHTML;
          link.classList.remove('is-copied');
        }, 1600);
      }, function () {
        window.location.href = link.href;
      });
    });
  });

  // Reveals a container's children one by one, sweeping up from the
  // bottom, once the container scrolls into view.
  function sweepUpReveal(container, itemSelector, staggerMs) {
    if (!container) return;
    if (!('IntersectionObserver' in window)) {
      container.classList.add('is-visible');
      return;
    }
    var items = Array.prototype.slice.call(container.querySelectorAll(itemSelector));
    items.forEach(function (item, i) {
      item.style.animationDelay = (i * staggerMs) + 'ms';
      // Once the reveal animation finishes, drop it entirely so it stops
      // holding the transform/opacity and normal hover transitions (e.g.
      // the card lift) work again.
      item.addEventListener('animationend', function () {
        item.classList.add('reveal-done');
      });
    });
    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -10% 0px' });
    observer.observe(container);

    // The container can start out inside a hidden `.view` (display: none),
    // so it has no geometry when first observed and the transition to
    // visible later doesn't reliably re-fire the observer. showView() calls
    // this once its view becomes active, as a manual fallback check.
    container.__sweepCheck = function () {
      if (container.classList.contains('is-visible')) return;
      var rect = container.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) {
        container.classList.add('is-visible');
        observer.unobserve(container);
      }
    };
  }

  sweepUpReveal(document.querySelector('.expertise-pills'), '.pill', 90);
  sweepUpReveal(document.querySelector('.stats-sweep'), '.stat-card', 120);

  // Explorer's itinerary: the drawings trace themselves once on screen.
  var journey = document.querySelector('.journey');
  if (journey && 'IntersectionObserver' in window) {
    journey.classList.add('is-armed');
    sweepUpReveal(journey, '.no-item', 0);
  }

  // The eye's outline traces itself the same way.
  var eye = document.querySelector('.illu-eye');
  if (eye && 'IntersectionObserver' in window) {
    eye.classList.add('is-armed');
    sweepUpReveal(eye, '.no-item', 0);
  }

  // Deep link on load, e.g. index.html#view-cv: scroll to the view/anchor
  // matching the hash. The hash is stripped immediately so the browser's
  // own native fragment-scroll never fights this controlled nav.
  var initialAnchor = window.location.hash.slice(1);
  if (initialAnchor) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
    var initialTarget = document.getElementById(initialAnchor);
    var initialPanel = initialTarget && initialTarget.closest('[data-view-panel]');
    if (initialPanel) showView(initialPanel.dataset.viewPanel, initialAnchor);
  }

  document.querySelectorAll('img.photo').forEach(function (img) {
    img.addEventListener('error', function () {
      var placeholder = document.createElement('div');
      placeholder.className = 'photo is-placeholder';
      placeholder.textContent = img.dataset.placeholder || img.alt || 'Image';
      img.replaceWith(placeholder);
    }, { once: true });
  });

  // Projects page: sector filters and result count.
  var projectRows = document.querySelectorAll('.project-row');
  var filterButtons = document.querySelectorAll('.project-filters .filter-btn');
  var projectCount = document.getElementById('project-count');

  function updateProjectCount() {
    if (!projectCount) return;
    var n = document.querySelectorAll('.project-row:not([hidden])').length;
    var word = document.documentElement.lang === 'en' ? 'project' : 'projet';
    projectCount.textContent = n + ' ' + word + (n > 1 ? 's' : '');
  }

  filterButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var filter = btn.dataset.filter;
      projectRows.forEach(function (row) {
        row.hidden = filter !== 'all' && row.dataset.sector !== filter;
      });
      filterButtons.forEach(function (other) {
        var isActive = other === btn;
        other.classList.toggle('is-active', isActive);
        other.setAttribute('aria-pressed', String(isActive));
      });
      updateProjectCount();
    });
  });

  // Home page shortcuts: open the Projects page already filtered.
  document.querySelectorAll('.hero-filters .filter-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      showView('projets');
      var match = document.querySelector('.project-filters [data-filter="' + btn.dataset.goto + '"]');
      if (match) match.click();
    });
  });

  // Language toggle (FR default, EN dictionary). Original French markup is
  // captured once as the source of truth, so switching back to FR never
  // needs its own dictionary entries.
  var TRANSLATIONS_EN = {
    'jt-cafe': 'Café',
    'jt-cafe-verb': 'Observe',
    'jt-museum': 'Museum',
    'jt-museum-verb': 'Get inspired',
    'jt-food': 'World cuisine',
    'jt-food-verb': 'Taste',
    'jt-metro': 'Metro',
    'jt-metro-verb': 'Get around',
    'jt-funicular': 'Funicular',
    'jt-funicular-verb': 'Step back',
    'jt-shop': 'Shop',
    'jt-shop-verb': 'Touch',
    'sk1-tag': 'Discovery',
    'sk1-title': 'User research',
    'sk1-text': 'Interviews, surveys, tests and synthesis to frame the right problem.',
    'sk2-tag': 'Strategy',
    'sk2-title': 'Product vision',
    'sk2-text': 'Turning a business goal into journeys, priorities and a roadmap.',
    'sk3-tag': 'Design',
    'sk3-title': 'UX, UI and prototyping',
    'sk3-text': 'From complex flows to detailed interfaces and testable Figma prototypes.',
    'sk4-tag': 'System',
    'sk4-title': 'Design system',
    'sk4-text': 'Components, states and rules, with a shared contribution model.',
    'sk5-tag': 'Collaboration',
    'sk5-title': 'Facilitation',
    'sk5-text': 'Workshops and trade-offs with PMs, developers and business teams.',
    'sk6-tag': 'Innovation',
    'sk6-title': 'AI and new uses',
    'sk6-text': 'Conversational assistant, embedded finance, in-vehicle HMI.',
    'journey-nature': 'NATURE',
    'journey-nature-sub': 'Listening to living things',
    'jt-nature': 'Nature',
    'jt-nature-verb': 'Breathe',
    'jk-cafe': 'Usage',
    'jl-cafe': 'Café — Usage: EBP Hubbix Bâtiment case study',
    'jk-museum': 'Inspiration',
    'jl-museum': 'Museum — Inspiration: Cegid case study',
    'jk-food': 'Diversity',
    'jl-food': 'World cuisine — Diversity: CEP Paritaire case study',
    'jk-metro': 'Journeys',
    'jl-metro': 'Metro — Journeys: Embedded finance case study',
    'jk-motorshow': 'Automotive',
    'jl-motorshow': 'Paris Motor Show — Automotive: Automotive & Mobility case study',
    'jk-funicular': 'Mobility',
    'jl-funicular': 'Funicular — Mobility: City Moov case study',
    'jk-shop': 'Luxury',
    'jl-shop': 'Shop — Luxury: Hermès case study',
    'jk-nature': 'Ecology',
    'jl-nature': 'Nature — Ecology: City Moov case study',
    'journey-label': 'Explorer’s notebook: café, Paris Motor Show, museum, funicular, world cuisine, shop, metro, nature',
    'journey-cafe': 'CAFÉ',
    'journey-cafe-sub': 'Observing habits',
    'journey-cafe-sub2': 'first-hand',
    'journey-museum': 'MUSEUM',
    'journey-museum-sub': 'Drawing inspiration',
    'journey-museum-sub2': 'from the state of the art',
    'journey-museum-sub3': 'and sparking ideas',
    'journey-food': 'WORLD CUISINE',
    'journey-food-sub': 'Tasting other cultures',
    'journey-bowl': 'the bowl',
    'journey-chopsticks': 'chopsticks',
    'journey-metro': 'METRO',
    'journey-metro-sub': 'Getting around the city',
    'journey-problem': 'The problem:',
    'journey-problem2': 'Where are we going?',
    'journey-motorshow': 'Paris Motor Show',
    'journey-anticipate': 'Anticipate',
    'journey-funicular': 'FUNICULAR',
    'journey-funicular-sub': 'Seeing things from above',
    'journey-shop': 'SHOP',
    'journey-shop-sub': 'Touching the materials',
    'filter-total': '10 projects',
    'filter-all': 'See all',
    'filter-label': 'You are hiring for',
    'filter-luxury': 'Fashion &amp; luxury',
    'filter-mobility': 'Mobility',
    'filter-tech': 'Tech &amp; software',
    'pr-agent-cat': 'Software · AI',
    'pr-agent-desc': 'User research and product leadership to bring an AI assistant into the EBP Open Line suite.',
    'pr-agent-title': 'EBP AI Assistant',
    'pr-auto-cat': 'Mobility · HMI',
    'pr-auto-desc': 'A digital cockpit for an electric vehicle, designed for calmer driving.',
    'pr-cegid-cat': 'Brand &amp; design system',
    'pr-cegid-desc': 'Testing art directions to steer the redesign of the brand and its design system.',
    'pr-cep-desc': 'A responsive multi-audience site and journey redesign for two institutional organisations.',
    'pr-citymoov-cat': 'Mobility · MaaS',
    'pr-citymoov-desc': 'A shared-mobility prototype designed for the ecological transition and accessibility.',
    'pr-finance-desc': 'Business account activation journey and co-design of a business chatbot.',
    'pr-hermes-cat': 'Luxury · E-commerce',
    'pr-hermes-desc': 'Exploring the visual codes and experience of luxury through Hermès.',
    'pr-hubbix-cat': 'SaaS · Construction',
    'pr-hubbix-desc': 'Invoicing software designed for tradespeople, from discovery to continuous improvement.',
    'pr-openline-cat': 'Legacy software',
    'pr-openline-desc': 'Improving a legacy product screen by screen, without being able to rebuild it.',
    'pr-openline-year': 'Since 2022',
    'pr-yij-desc': 'A complete redesign of a youth information site, from user research to WordPress development.',
    'projets-intro': 'Ten projects, from business SaaS to AI, from mobility to luxury. Each title opens its case study.',
    'illu-bino-label': 'A pair of binoculars looking up, then left and right',
    'illu-bino-eyebrow': 'Observe',
    'illu-bino-caption': 'Seeing beyond the screen.',
    'illu-eye-label': 'Line drawing of an eye that blinks and looks left, then right',
    'illu-eye-eyebrow': 'Observe',
    'illu-eye-caption': 'Seeing, before designing.',
    'illu-frame-label': 'Designing a frame in Figma: the frame is drawn, the mockup takes shape, a button gets selected',
    'illu-frame-name': '# Home — Desktop',
    'illu-frame-button': 'Button · 110 × 34',
    'illu-frame-eyebrow': 'Design',
    'illu-frame-caption': 'From sketch to frame.',
    'projets-title': 'Seamless <em>work.</em>',
    'nav-accueil': 'Home',
    'nav-cv': 'Resume',
    'nav-projets': 'Projects',
    'nav-method': 'Method',
    'nav-studio': 'Studio',
    'nav-contact': 'Contact me',
    'method-eyebrow': 'Method',
    'method-quote': '“Find the right problem, bring the right solution, evaluate it and optimise it.”',
    'method-s1-title': 'Identify',
    'method-s1-text': 'Discovery, user interviews and usage data analysis.',
    'method-s2-title': 'Design',
    'method-s2-text': 'Wireframes and prototypes, consistent with the design system.',
    'method-s3-title': 'Evaluate',
    'method-s3-text': 'User testing and an Early Adopter programme before launch.',
    'method-s4-title': 'Optimise',
    'method-s4-text': 'Continuous improvement after launch, based on observed usage.',
    'offscreen-eyebrow': 'Off screen',
    'offscreen-couture': 'Sewing',
    'offscreen-peinture': 'Painting',
    'offscreen-musees': 'Museums',
    'badge-available': 'Available for new projects',
    'hero-eyebrow': 'Product Designer · Explorer',
    'hero-title': 'Shaping the<br>experiences <em>of<br>tomorrow.</em>',
    'hero-text': "6 years of experience leading SaaS products end-to-end — from discovery to launch — for French and international product teams, from invoicing SaaS to AI agent integration.",
    'stats-lead': 'A Product Designer who connects user needs, product and business.',
    'stat1-value': '6 years',
    'stat1-label': 'of product experience, from discovery to post-launch',
    'stat2-label': 'of the product cycle owned end-to-end',
    'stat3-label': 'collaboration with cross-functional teams',
    'about-eyebrow': 'About',
    'about-p1': "A product-management-minded Product Designer, I work across the full product lifecycle: understanding the problem in discovery, design, through to continuous post-launch improvement. I've had the chance to collaborate with cross-functional French and international teams, and to lead AI projects — integrating a conversational agent, redesigning design processes.",
    'expertise-eyebrow': 'Expertise',
    'pill-ux-design': 'UX Design',
    'pill-prototyping': 'Prototyping',
    'pill-workshop': 'Workshop facilitation',
    'pill-accessibility': 'Accessibility',
    'project-types-eyebrow': 'Project types',
    'feat-finance-title': 'Embedded finance',
    'end-before': "Let's explore",
    'end-accent': "what's next",
    'end-after': 'together.',

    'cv-title': 'Background',
    'cv-intro': 'A product-management-minded Product Designer with 6 years of experience across the full product lifecycle — discovery, design, continuous improvement — in service of the product roadmap and business goals.',
    'cv-experience-eyebrow': 'Professional experience',

    'exp1-title': 'Product Designer — Invoicing, Embedded Finance, AI',
    'exp1-b1': 'Lead UX/UI design for the Hubbix Bâtiment (SaaS) and Open Line Bâtiment (on-premise / SaaS) invoicing software.',
    'exp1-b2': 'Structure wireframes and prototypes in line with the design system, in service of MVP priorities.',
    'exp1-b3': 'Coordinate cross-functional product teams to roll out e-invoicing and embedded finance.',
    'exp1-b4': 'Facilitate a Design Sprint and apply Design Thinking to kick off the Hubbix Bâtiment project.',
    'exp1-b5': 'Interview and test users, including for the integration of a new AI assistant.',
    'exp1-b6': 'Support the product team through the 3-week Early Adopter Program before launch.',
    'exp1-b7': 'Collaborate with developers, business consultants, POs, PMs, and PMMs (design reviews, agile ceremonies).',
    'exp1-b8': 'Analyze usage data to ground design decisions and maximize journey efficiency.',
    'exp1-b9': "Launched the company's first Mobile UI Kit: documented responsive components for cross-platform consistency.",

    'exp2-employer': 'Freelance &amp; employed',
    'exp2-title': 'UI/UX Web Designer / Graphic Designer',
    'exp2-b1': 'Created and redesigned WordPress (Elementor) sites for Yvelines Info Jeunes, CEP Paritaire IDF, Crésus IDF, Onlytravaux, and others.',
    'exp2-b2': 'Designed communication materials: brochures, flyers, booklets, social media posts, logos.',

    'exp3-title': 'Communications Officer',
    'exp3-b1': 'Created and managed print and digital communication materials.',
    'exp3-b2': 'Coordinated institutional and event communication projects.',

    'skills-eyebrow': 'Key skills',
    'skill-research-items': 'Interviews, user testing, data analysis, personas, user journeys',
    'skill-design-name': 'Design &amp; Prototyping',
    'skill-method-name': 'Methodologies',
    'skill-analytics-items': 'Maze, Dovetail, Microsoft Clarity, heatmaps, data-driven analysis, Claude, ChatGPT, Gemini',
    'skill-frontend-name': 'Front-end (basics)',
    'skill-a11y-items': 'WCAG best practices, inclusive design',
    'skill-languages-name': 'Languages',
    'skill-languages-items': 'French (native) · English (B1) · Spanish (A1)',
    'education-eyebrow': 'Education',
    'edu1-title': "O'clock — Full-stack JavaScript Web Developer",
    'edu2-title': 'Marcorel — BTS Graphic &amp; Web UX-UI Design',
    'edu3-title': "Université Rennes II — Master's &amp; Bachelor's in Information &amp; Communication",






    'tag-ia': 'AI',
    'tag-coord': 'Cross-functional coordination',

    'hubbix-tag': 'SaaS · Building-trade invoicing',
    'hubbix-h1': 'Context &amp; problem',
    'hubbix-t1': 'Build invoicing software tailored to the building trade (SMBs, craftspeople). Existing tools were too complex, lacked usability, and wasted time on administrative tasks.',
    'hubbix-h2': 'Role &amp; methodology',
    'hubbix-t2': 'UX/UI Designer across 100% of the product cycle: 10 user interviews, SaaS benchmark, wireframes and flows, 5 user tests, early-adopter program, UX analytics (Microsoft Clarity, Heap), agile methodology with PO/PM/devs/marketing.',
    'hubbix-h3': 'Solutions',
    'hubbix-t3': 'A clear, prioritized dashboard, journey-based navigation (quote → validation → invoicing), a sober and professional UI, and contributions to the design system (buttons, forms, alerts).',
    'hubbix-s1': 'clients (June 2025)',
    'hubbix-s2': 'average time / invoice',
    'hubbix-s3': 'user tests',
    'hubbix-intro': "Product Designer on a 0→1 project: from discovery to launch, then continuous improvement of a business SaaS for construction-sector SMEs. Owning the full UX/UI scope, I defined the UX strategy, led user research, designed ~50 responsive screens, ran testing and the Early Adopters program, supported 13 people through delivery, and progressively introduced a data-driven UX approach.",
    'hubbix-case-study-link': 'Read the full case study →',

    'tag-agilite': 'Agility',

    'finance-title': 'EBP — Embedded finance',
    'finance-h1': 'Objective',
    'finance-t1': 'Integrate embedded banking services accessible without leaving the app, letting craftspeople and shopkeepers connect their invoicing software to a business account.',
    'finance-h2': 'Contribution',
    'finance-t2': 'Prototyped the business account activation journey, its funding, and the invoice payment flow.',
    'finance-h3': 'Impact',
    'finance-t3': 'Supported the team dedicated to the Embedded Finance project during convergence workshops, worked closely with business consultants, and delivered the journeys within 1 week. Presented the finalized journeys to management.',

    'cegid-title': 'Cegid — Brand &amp; Design System redesign',
    'cegid-h1': 'Approach',
    'cegid-t1': '6 designer groups each proposed a prototype embodying the new Cegid brand. After research and design, the 6 final prototypes were tested with 100 testers with the help of a panel provider.',
    'cegid-h2': 'Results',
    'cegid-t2': 'Compared the projects against established criteria (color, usability...) to identify friction points and appealing elements, and to steer design decisions group-wide.',


    'pill-mobilite': 'Mobility',

    'auto-h1': 'Vision',
    'auto-t1': "A Product Designer specialized in UX/UI, I design digital experiences with a particular interest in automotive and new mobility.",
    'auto-t1b': "I'm interested in the transformation of the vehicle into a software-defined platform: in-vehicle interfaces, connected services, e-mobility, and new forms of interaction between humans, the vehicle, and its environment.",
    'auto-t1c': "In the age of agentic AI, I want to explore a central question: how do you design automotive experiences that are intelligent, contextual, and personalized — without sacrificing the user's understanding, control, and trust?",
    'auto-t1d': "Through my cockpit HMI and EV charging projects, I experiment with these new use cases and think through experience continuity between the vehicle, the smartphone, and mobility services.",
    'auto-t1e': "I'm now looking to bring this approach to teams shaping the next generation of automotive and mobility experiences.",
    'auto-usecases-title': 'Exploring the driving experience in the software-defined vehicle era',
    'auto-h2': 'Use case 1: Cockpit EV — driver cluster &amp; central screen',
    'auto-t2': 'An animated HMI prototype for an electric vehicle: left driver screen and central screen designed as two distinct information planes, with Eco / Comfort / Sport drive modes, navigation, energy and charging management, climate, and media.',
    'auto-h3': 'Hierarchy — one layer of information per plane',
    'auto-t3': 'The left screen carries driving only: speed, lane, energy. Everything else lives on the central screen. A 2px rule separates the planes without adding ornament.',
    'auto-h4': 'Color — green never decorates',
    'auto-t4': "The accent (Clean-Tech green, consistent with E-Orizon's Eleckar network) is reserved for the active mode, the route, and alerts. Modes are distinguished by typography and density, not by color dressing.",
    'auto-h5': 'Grid — six tiles, never more',
    'auto-t5': 'Customization happens within a closed 3×2 grid: the user picks the content, the system keeps the rhythm and the touch targets.',
    'auto-h6': 'Energy — the useful number, not the raw one',
    'auto-t6': 'Range is expressed in kilometers and state of charge on arrival. Instant consumption stays secondary, shown as a histogram.',

    'tag-automobile': 'Automotive',
    'cockpit-link': 'View the animated prototype →',

    'eorizon-h0': 'Designing a seamless electric vehicle charging experience',
    'eorizon-questions-intro': 'This project led me to ask questions such as:',
    'eorizon-q1': 'How to reduce range anxiety?',
    'eorizon-q2': 'How to make charging predictable?',
    'eorizon-q3': 'How to connect the mobile experience to the in-vehicle experience?',
    'eorizon-q4': "How to anticipate the driver's needs?",
    'eorizon-t0': "A mobile app prototype for electric mobility: from planning a long-distance trip to arrival, accounting for battery, subscription network, chargers available along the route, and charging budget — 7 screens, for a one-way Paris → Arcachon trip.",
    'eorizon-h1': 'Subscription network, visible priority',
    'eorizon-t1': "The subscription network (Eleckar) is highlighted along the route and on the map, with the subscriber rate set apart from the public rate — the user sees at a glance where they pay less.",
    'eorizon-h2': 'The budget follows the whole trip',
    'eorizon-t2': 'An estimated amount at departure, updated live while driving, checked against the actual cost on arrival — never a surprise.',
    'eorizon-h3': 'Continuous recalculation, never frozen',
    'eorizon-t3': "Actual consumption, wind, temperature, and charger availability recalculate the route continuously; a delay of more than 20 minutes automatically pushes back the charger reservation.",
    'eorizon-h4': 'Compare before you stop',
    'eorizon-t4': "Before each stop, alternative providers are compared by total cost of the detour, not just the price per kWh.",
    'eorizon-link': 'View the E-Orizon prototype →',
    'prototype-back': '← Back to portfolio',

    'tag-uxwriting': 'UX Writing',

    'tag-responsive': 'Responsive',

    'tag-luxe': 'Luxury',

    'tools-eyebrow': 'Tools',
    'lightbox-hint': 'Double-click to zoom — Esc to close',
    'exp1-period': '09/2022 – Present',
    'automobile-title': 'Automotive &amp; Mobility',
    'doc-title': 'Edwine Mathieu — Senior Product Designer',
    'meta-description': 'Portfolio of Edwine Mathieu, Senior Product Designer — SaaS, Embedded Finance, AI.'
  };

  var LANG_KEY = 'site-lang';
  var i18nEls = document.querySelectorAll('[data-i18n]');
  var frContent = new Map();
  i18nEls.forEach(function (el) {
    var attr = el.getAttribute('data-i18n-attr');
    frContent.set(el, attr ? el.getAttribute(attr) : el.innerHTML);
  });

  var langButtons = document.querySelectorAll('.lang-btn');

  function applyLanguage(lang) {
    i18nEls.forEach(function (el) {
      var key = el.dataset.i18n;
      var attr = el.getAttribute('data-i18n-attr');
      var value = (lang === 'en' && TRANSLATIONS_EN[key]) ? TRANSLATIONS_EN[key] : frContent.get(el);
      if (attr) {
        el.setAttribute(attr, value);
      } else {
        el.innerHTML = value;
      }
    });
    document.documentElement.lang = lang;
    langButtons.forEach(function (btn) {
      var isActive = btn.dataset.lang === lang;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    updateProjectCount();
  }

  langButtons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyLanguage(btn.dataset.lang);
    });
  });

  var savedLang = 'en';
  try { savedLang = localStorage.getItem(LANG_KEY) || 'en'; } catch (e) {}
  if (savedLang === 'en') {
    applyLanguage('en');
  }
})();
