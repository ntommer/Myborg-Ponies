/* ============================================================
   MYBORG PONIES - Interactive Functionality
   "Friendship Is Firmware"
   ============================================================ */

document.addEventListener('DOMContentLoaded', function() {
    generateStarfield();
    initSmoothScrolling();
    initNavToggle();
    initFormHandlers();
    initVisitorCounter();
    initEasterEggs();
    loadSiteContent();
});

/* --- Data Fetching --- */
// Works with both the Node.js server (/api/) and static file hosting (/data/)
function fetchData(name) {
    return fetch('/api/' + name)
        .then(function(res) {
            if (!res.ok) throw new Error('API not available');
            return res.json();
        })
        .catch(function() {
            // Fallback: load directly from JSON files (for static hosting)
            return fetch('/data/' + name + '.json')
                .then(function(res) { return res.json(); })
                .catch(function() {
                    // Final fallback: try relative path
                    return fetch('data/' + name + '.json')
                        .then(function(res) { return res.json(); })
                        .catch(function() { return name === 'site-config' ? {} : []; });
                });
        });
}

function loadSiteContent() {
    Promise.all([
        fetchData('characters'),
        fetchData('stories'),
        fetchData('gallery'),
        fetchData('merch'),
        fetchData('site-config')
    ]).then(function(results) {
        renderCharacters(results[0]);
        renderStories(results[1]);
        renderGallery(results[2]);
        renderMerch(results[3]);
        applySiteConfig(results[4]);
        // Initialize animations after content is loaded
        initCharacterInteractions();
        initFadeInAnimations();
    });
}

/* --- Render Characters --- */
function renderCharacters(characters) {
    var grid = document.getElementById('characters-grid');
    if (!grid || !characters || !characters.length) return;

    grid.innerHTML = characters.map(function(c) {
        return '<div class="character-card" data-character="' + escAttr(c.id) + '">' +
            '<div class="character-image-wrapper">' +
                '<img src="' + escAttr(c.image) + '" alt="' + escAttr(c.alt || c.name) + '" loading="lazy">' +
                '<div class="character-overlay">' +
                    '<p>' + escHtml(c.description) + '</p>' +
                '</div>' +
            '</div>' +
            '<div class="character-name">' + escHtml(c.name) + '</div>' +
        '</div>';
    }).join('');
}

/* --- Render Stories --- */
var storyDataMap = {};

function renderStories(stories) {
    var container = document.getElementById('stories-container');
    if (!container || !stories || !stories.length) return;

    // Build the story data lookup for the modal reader
    stories.forEach(function(s) {
        storyDataMap[s.id] = s;
    });

    container.innerHTML = stories.map(function(s) {
        var tagsHtml = (s.tags || []).map(function(t) {
            return '<span class="tag">' + escHtml(t) + '</span>';
        }).join('');

        return '<div class="story-card" data-date="' + escAttr(s.date) + '" data-likes="' + (s.likes || 0) + '" data-title="' + escAttr(s.title) + '">' +
            '<div class="story-meta">' +
                '<span class="story-date">' + escHtml(s.dateDisplay || s.date) + '</span>' +
                '<span class="story-likes">&#x2764; ' + (s.likes || 0) + '</span>' +
            '</div>' +
            '<h3 class="story-title">' + escHtml(s.title) + '</h3>' +
            '<div class="story-tags">' + tagsHtml + '</div>' +
            '<p class="story-excerpt">' + (s.excerpt || '') + '</p>' +
            '<div class="story-footer">' +
                '<span class="story-author">by ' + escHtml(s.author) + '</span>' +
                '<button class="btn btn-small" onclick="readStory(\'' + escAttr(s.id) + '\')">READ LOG</button>' +
            '</div>' +
        '</div>';
    }).join('');
}

/* --- Render Gallery --- */
function renderGallery(gallery) {
    var grid = document.getElementById('gallery-grid');
    if (!grid || !gallery || !gallery.length) return;

    grid.innerHTML = gallery.map(function(g) {
        return '<div class="gallery-item">' +
            '<img src="' + escAttr(g.image) + '" alt="' + escAttr(g.alt || '') + '" loading="lazy">' +
        '</div>';
    }).join('');
}

/* --- Render Merch --- */
function renderMerch(merch) {
    var grid = document.getElementById('merch-grid');
    if (!grid || !merch || !merch.length) return;

    grid.innerHTML = merch.map(function(m) {
        return '<div class="merch-item">' +
            '<div class="merch-image-wrapper">' +
                '<img src="' + escAttr(m.image) + '" alt="' + escAttr(m.alt || m.name) + '" loading="lazy">' +
            '</div>' +
            '<h4>' + escHtml(m.name) + '</h4>' +
        '</div>';
    }).join('');
}

/* --- Apply Site Config --- */
function applySiteConfig(config) {
    if (!config) return;

    // Hero section
    var hero = config.hero;
    if (hero) {
        setTextContent('hero-badge', hero.badge);
        if (hero.logo) setImgSrc('hero-logo', hero.logo);
        setTextContent('hero-subtitle', hero.subtitle);
        setTextContent('hero-tagline', hero.tagline);
        if (hero.ctaPrimary) {
            var cta1 = document.getElementById('hero-cta-primary');
            if (cta1) { cta1.textContent = hero.ctaPrimary.text; cta1.href = hero.ctaPrimary.href; }
        }
        if (hero.ctaSecondary) {
            var cta2 = document.getElementById('hero-cta-secondary');
            if (cta2) { cta2.textContent = hero.ctaSecondary.text; cta2.href = hero.ctaSecondary.href; }
        }
    }

    // Ponies section header
    var ps = config.poniesSection;
    if (ps) {
        setTextContent('ponies-title', ps.title);
        setTextContent('ponies-subtitle', ps.subtitle);
    }

    // Featured section
    var feat = config.featured;
    if (feat) {
        setTextContent('featured-title', feat.title);
        setTextContent('featured-subtitle', feat.subtitle);
        if (feat.image) setImgSrc('featured-image', feat.image);
        if (feat.alt) { var fi = document.getElementById('featured-image'); if (fi) fi.alt = feat.alt; }
        setTextContent('featured-description', feat.description);
    }

    // Saga section
    var saga = config.saga;
    if (saga) {
        setTextContent('saga-title', saga.title);
        setTextContent('saga-subtitle', saga.subtitle);
        var introEl = document.getElementById('saga-intro');
        if (introEl && saga.intro) introEl.innerHTML = saga.intro;
        var sagaGrid = document.getElementById('saga-grid');
        if (sagaGrid && saga.factions) {
            sagaGrid.innerHTML = saga.factions.map(function(f) {
                return '<div class="saga-card ' + escAttr(f.cssClass || '') + '">' +
                    '<div class="saga-card-icon">' + (f.icon || '') + '</div>' +
                    '<h3>' + escHtml(f.name) + '</h3>' +
                    '<p>' + (f.description || '') + '</p>' +
                '</div>';
            }).join('');
        }
    }

    // Gallery section header
    var gs = config.gallerySection;
    if (gs) {
        setTextContent('gallery-title', gs.title);
        setTextContent('gallery-subtitle', gs.subtitle);
    }

    // Merch section header
    var ms = config.merchSection;
    if (ms) {
        setTextContent('merch-title', ms.title);
        setTextContent('merch-subtitle', ms.subtitle);
        var shopLink = document.getElementById('merch-shop-link');
        if (shopLink && ms.shopLink) { shopLink.href = ms.shopLink; }
        if (shopLink && ms.shopText) { shopLink.textContent = ms.shopText; }
    }

    // Stories section header
    var ss = config.storiesSection;
    if (ss) {
        setTextContent('stories-title', ss.title);
        setTextContent('stories-subtitle', ss.subtitle);
    }

    // Footer
    var footer = config.footer;
    if (footer) {
        var aboutEl = document.getElementById('footer-about');
        if (aboutEl && footer.about) aboutEl.innerHTML = footer.about;
        var taglineEl = document.getElementById('footer-tagline');
        if (taglineEl && footer.tagline) taglineEl.textContent = footer.tagline;
        var copyrightEl = document.getElementById('footer-copyright');
        if (copyrightEl && footer.copyright) copyrightEl.innerHTML = footer.copyright;
        var socialEl = document.getElementById('footer-social-links');
        if (socialEl && footer.socialLinks) {
            socialEl.innerHTML = footer.socialLinks.map(function(l) {
                return '<li><a href="' + escAttr(l.url) + '">' + escHtml(l.name) + '</a></li>';
            }).join('');
        }
    }
}

function setTextContent(id, text) {
    var el = document.getElementById(id);
    if (el && text) el.textContent = text;
}

function setImgSrc(id, src) {
    var el = document.getElementById(id);
    if (el && src) el.src = src;
}

/* --- HTML Escaping Helpers --- */
function escHtml(str) {
    if (!str) return '';
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function escAttr(str) {
    if (!str) return '';
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* --- Starfield Background --- */
function generateStarfield() {
    var container = document.getElementById('starfield');
    if (!container) return;

    var starCount = 300;
    var colors = [
        '#FF1493', '#FF69B4', '#FFB6C1',
        '#BF00FF', '#DDA0DD',
        '#00FFFF', '#7FDBFF',
        '#FFFFFF', '#E6E6FA',
        '#FFD700',
        '#39FF14'
    ];

    for (var i = 0; i < starCount; i++) {
        var star = document.createElement('div');
        star.className = 'star';

        var size = Math.random() * 3 + 1;
        var x = Math.random() * 100;
        var y = Math.random() * 100;
        var color = colors[Math.floor(Math.random() * colors.length)];
        var duration = Math.random() * 4 + 2;
        var delay = Math.random() * 4;

        star.style.width = size + 'px';
        star.style.height = size + 'px';
        star.style.left = x + '%';
        star.style.top = y + '%';
        star.style.background = color;
        star.style.boxShadow = '0 0 ' + (size * 2) + 'px ' + color;
        star.style.setProperty('--twinkle-duration', duration + 's');
        star.style.animationDelay = delay + 's';

        container.appendChild(star);
    }
}

/* --- Smooth Scrolling --- */
function initSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            var targetId = this.getAttribute('href');
            var target = document.querySelector(targetId);
            if (target) {
                var offset = 80;
                var top = target.getBoundingClientRect().top + window.pageYOffset - offset;
                window.scrollTo({ top: top, behavior: 'smooth' });

                // Close mobile nav
                var navLinks = document.querySelector('.nav-links');
                if (navLinks) navLinks.classList.remove('active');
            }
        });
    });
}

/* --- Mobile Navigation --- */
function initNavToggle() {
    var toggle = document.querySelector('.nav-toggle');
    var navLinks = document.querySelector('.nav-links');

    if (toggle && navLinks) {
        toggle.addEventListener('click', function() {
            navLinks.classList.toggle('active');
        });
    }
}

/* --- Character Card Interactions --- */
function initCharacterInteractions() {
    var cards = document.querySelectorAll('.character-card');

    cards.forEach(function(card) {
        card.addEventListener('touchstart', function(e) {
            if (isInBottomThird(e, card)) {
                e.preventDefault();
                card.classList.add('active');
            }
        }, { passive: false });

        card.addEventListener('touchend', function() {
            card.classList.remove('active');
        });

        card.addEventListener('touchcancel', function() {
            card.classList.remove('active');
        });

        card.addEventListener('mousedown', function(e) {
            if (isInBottomThird(e, card)) {
                card.classList.add('active');
            }
        });

        card.addEventListener('mouseup', function() {
            card.classList.remove('active');
        });

        card.addEventListener('mouseleave', function() {
            card.classList.remove('active');
        });

        card.addEventListener('contextmenu', function(e) {
            if (isInBottomThird(e, card)) {
                e.preventDefault();
            }
        });
    });
}

function isInBottomThird(event, element) {
    var rect = element.getBoundingClientRect();
    var clientY = event.touches ? event.touches[0].clientY : event.clientY;
    var relativeY = clientY - rect.top;
    return relativeY > rect.height * 0.66;
}

/* --- Fade In on Scroll --- */
function initFadeInAnimations() {
    var elements = document.querySelectorAll(
        '.character-card, .saga-card, .gallery-item, .story-card, .merch-item, .featured-display'
    );

    elements.forEach(function(el) { el.classList.add('fade-in'); });

    var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });

    elements.forEach(function(el) { observer.observe(el); });
}

/* --- Story Sorting --- */
function sortStories() {
    var container = document.getElementById('stories-container');
    var select = document.getElementById('story-sort');
    if (!container || !select) return;

    var cards = Array.from(container.querySelectorAll('.story-card'));
    var sortBy = select.value;

    cards.sort(function(a, b) {
        switch (sortBy) {
            case 'newest':
                return new Date(b.dataset.date) - new Date(a.dataset.date);
            case 'popular':
                return parseInt(b.dataset.likes) - parseInt(a.dataset.likes);
            case 'title':
                return a.dataset.title.localeCompare(b.dataset.title);
            default:
                return 0;
        }
    });

    cards.forEach(function(card) { container.appendChild(card); });
    showNotification('Transmissions sorted by: ' + sortBy);
}

/* --- Story Reader Modal --- */
function readStory(id) {
    var story = storyDataMap[id];
    if (!story) return;

    var modal = document.getElementById('story-modal');
    var body = document.getElementById('story-modal-body');

    body.innerHTML =
        '<h2>' + escHtml(story.title) + '</h2>' +
        '<div class="modal-meta">By ' + escHtml(story.author) + ' | ' + escHtml(story.dateFormatted || story.date) + '</div>' +
        '<div class="modal-story-content">' + (story.content || '') + '</div>';

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeStoryModal() {
    var modal = document.getElementById('story-modal');
    modal.classList.remove('active');
    document.body.style.overflow = '';
}

// Close modal on Escape or outside click
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeStoryModal();
});

document.addEventListener('click', function(e) {
    var modal = document.getElementById('story-modal');
    if (e.target === modal) closeStoryModal();
});

/* --- Form Handlers --- */
function initFormHandlers() {
    var form = document.getElementById('story-form');
    var summaryField = document.getElementById('story-summary');
    var contentField = document.getElementById('story-content');
    var summaryCount = document.getElementById('summary-count');
    var wordCount = document.getElementById('word-count');

    if (summaryField && summaryCount) {
        summaryField.addEventListener('input', function() {
            var len = summaryField.value.length;
            summaryCount.textContent = '(' + len + '/200)';
        });
    }

    if (contentField && wordCount) {
        contentField.addEventListener('input', function() {
            var words = contentField.value.trim().split(/\s+/).filter(function(w) { return w.length > 0; }).length;
            wordCount.textContent = words + ' words';

            wordCount.classList.remove('good', 'needs-more', 'too-many');
            if (words >= 500 && words <= 10000) {
                wordCount.classList.add('good');
            } else if (words < 500) {
                wordCount.classList.add('needs-more');
            } else {
                wordCount.classList.add('too-many');
            }
        });
    }

    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();

            var words = contentField.value.trim().split(/\s+/).filter(function(w) { return w.length > 0; }).length;
            if (words < 500) {
                showNotification('Transmission too short. Minimum 500 words required.', 'error');
                return;
            }
            if (words > 10000) {
                showNotification('Transmission too long. Maximum 10,000 words allowed.', 'error');
                return;
            }

            var submitBtn = form.querySelector('.btn-submit');
            submitBtn.disabled = true;
            submitBtn.textContent = 'TRANSMITTING...';

            var formData = new FormData(form);
            fetch('https://formspree.io/f/maqjvvyq', {
                method: 'POST',
                body: formData,
                headers: { 'Accept': 'application/json' }
            })
            .then(function(response) {
                if (response.ok) {
                    showNotification('Data log transmitted successfully! Awaiting review.', 'success');
                    form.reset();
                    summaryCount.textContent = '(0/200)';
                    wordCount.textContent = '0 words';
                    wordCount.classList.remove('good', 'needs-more', 'too-many');
                } else {
                    throw new Error('Transmission failed');
                }
            })
            .catch(function() {
                showNotification('Transmission failed. Check your connection and try again.', 'error');
            })
            .finally(function() {
                submitBtn.disabled = false;
                submitBtn.textContent = 'TRANSMIT DATA LOG';
            });
        });
    }
}

/* --- Visitor Counter --- */
function initVisitorCounter() {
    var counterEl = document.getElementById('visitor-count');
    if (!counterEl) return;

    fetch('https://api.counterapi.dev/v1/myborg-ponies/visits/up')
        .then(function(response) { return response.json(); })
        .then(function(data) {
            counterEl.textContent = data.count.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        })
        .catch(function() {
            counterEl.textContent = '---';
        });
}

/* --- Notifications --- */
function showNotification(message, type) {
    type = type || 'info';

    var existing = document.querySelector('.notification');
    if (existing) existing.remove();

    var notification = document.createElement('div');
    notification.className = 'notification ' + type;
    notification.textContent = message;
    document.body.appendChild(notification);

    requestAnimationFrame(function() {
        notification.classList.add('show');
    });

    setTimeout(function() {
        notification.classList.remove('show');
        setTimeout(function() { notification.remove(); }, 300);
    }, 5000);
}

/* --- Easter Eggs --- */
function initEasterEggs() {
    var konamiCode = [38, 38, 40, 40, 37, 39, 37, 39, 66, 65];
    var konamiIndex = 0;
    var typedChars = '';
    var logoClicks = [];

    document.addEventListener('keydown', function(e) {
        // Konami Code
        if (e.keyCode === konamiCode[konamiIndex]) {
            konamiIndex++;
            if (konamiIndex === konamiCode.length) {
                activateEasterEgg();
                konamiIndex = 0;
            }
        } else {
            konamiIndex = 0;
        }

        // Type "pony"
        typedChars += e.key.toLowerCase();
        if (typedChars.length > 10) typedChars = typedChars.slice(-10);
        if (typedChars.includes('pony')) {
            activateEasterEgg();
            typedChars = '';
        }

        // Ctrl+Shift+P
        if (e.ctrlKey && e.shiftKey && e.key === 'P') {
            e.preventDefault();
            activateEasterEgg();
        }
    });

    var logo = document.querySelector('.nav-logo');
    if (logo) {
        logo.addEventListener('click', function() {
            var now = Date.now();
            logoClicks.push(now);
            logoClicks = logoClicks.filter(function(t) { return now - t < 1000; });
            if (logoClicks.length >= 3) {
                activateEasterEgg();
                logoClicks = [];
            }
        });
    }
}

var easterEggActivated = false;

function activateEasterEgg() {
    if (easterEggActivated) return;
    easterEggActivated = true;

    showNotification('FIRMWARE UNLOCKED! Friendship protocol override engaged!', 'success');

    document.body.classList.add('easter-egg-glow');
    setTimeout(function() {
        document.body.classList.remove('easter-egg-glow');
    }, 2000);

    document.querySelectorAll('.character-name').forEach(function(name) {
        name.style.background = 'linear-gradient(90deg, #FF1493, #BF00FF, #00FFFF, #39FF14, #FFD700, #FF1493)';
        name.style.backgroundSize = '200% auto';
        name.style.webkitBackgroundClip = 'text';
        name.style.webkitTextFillColor = 'transparent';
        name.style.animation = 'gradient-shift 2s linear infinite';

        setTimeout(function() {
            name.style.background = '';
            name.style.backgroundSize = '';
            name.style.webkitBackgroundClip = '';
            name.style.webkitTextFillColor = '';
            name.style.animation = '';
        }, 5000);
    });

    setTimeout(function() { easterEggActivated = false; }, 10000);
}

/* --- Console Messages --- */
console.log('%cMYBORG PONIES', 'font-size: 20px; font-weight: bold; color: #FF1493; text-shadow: 0 0 10px #FF1493;');
console.log('%cFriendship Is Firmware', 'font-size: 14px; color: #00FFFF;');
console.log('%cTip: Hidden firmware overrides exist on this page...', 'font-size: 12px; color: #9B7DB8;');

/* --- Make functions globally accessible --- */
window.sortStories = sortStories;
window.readStory = readStory;
window.closeStoryModal = closeStoryModal;
