/* ===================================
   MYBORG PONIES - Interactive Features
   =================================== */

document.addEventListener('DOMContentLoaded', function() {
    generateStarfield();
    initSmoothScrolling();
    initCharacterAnimations();
    initFormHandlers();
    initVisitorCounter();
    initEasterEggs();
});

// === STARFIELD ===
function generateStarfield() {
    var container = document.getElementById('stars');
    if (!container) return;

    var colors = [
        '#FF1493', '#FF69B4', '#FF00FF',
        '#BF00FF', '#8B00FF', '#9400D3',
        '#00FFFF', '#00CED1', '#7FFFD4',
        '#FFD700', '#00FF88', '#FFFFFF'
    ];

    for (var i = 0; i < 300; i++) {
        var star = document.createElement('div');
        star.className = 'star';

        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';

        var size = Math.random() * 2.5 + 0.5;
        star.style.width = size + 'px';
        star.style.height = size + 'px';

        var color = colors[Math.floor(Math.random() * colors.length)];
        star.style.background = color;
        star.style.boxShadow = '0 0 ' + (size * 2) + 'px ' + color;

        star.style.setProperty('--star-delay', (Math.random() * 5) + 's');
        star.style.setProperty('--star-duration', (Math.random() * 4 + 2) + 's');

        container.appendChild(star);
    }
}

// === SMOOTH SCROLLING ===
function initSmoothScrolling() {
    document.querySelectorAll('a[href^="#"]').forEach(function(link) {
        link.addEventListener('click', function(e) {
            var targetId = this.getAttribute('href');
            if (targetId === '#') return;
            var target = document.querySelector(targetId);
            if (!target) return;
            e.preventDefault();
            var offset = 20;
            var pos = target.getBoundingClientRect().top + window.pageYOffset - offset;
            window.scrollTo({ top: pos, behavior: 'smooth' });
        });
    });
}

// === CHARACTER INTERACTIONS ===
function initCharacterAnimations() {
    var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
            if (entry.isIntersecting) {
                entry.target.style.animation = 'fadeIn 0.6s ease-out';
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.character-card, .merch-item, .fanfic-item, .story-card, .gallery-item').forEach(function(el) {
        observer.observe(el);
    });

    initCharacterIntel();
}

function initCharacterIntel() {
    var cards = document.querySelectorAll('.character-card');

    function closeAll(except) {
        cards.forEach(function(card) {
            if (card !== except) {
                var overlay = card.querySelector('.character-overlay');
                if (overlay) overlay.classList.remove('show');
            }
        });
    }

    cards.forEach(function(card) {
        var frame = card.querySelector('.character-image');
        var overlay = card.querySelector('.character-overlay');
        var placeholder = card.querySelector('.character-placeholder');
        if (!frame || !overlay) return;

        var nameText = card.querySelector('.char-role');
        var charName = card.dataset.character || '';

        var nameMap = {
            'leader': 'Sparkle Circuit',
            'comms': 'Pinkie Processor',
            'power': 'Violet Voltage',
            'scout': 'Butterscotch Beacon',
            'combat': 'Clover Chrome',
            'defector': 'Duchess Debug',
            'enforcer-chief': 'Commander Compliance',
            'stealth': 'Neon Nightshade',
            'hacker': 'Pixel Prism',
            'mechanic': 'Rusty Ratchet',
            'energy': 'Sugar Surge',
            'drones': 'The Enforcers'
        };

        var displayName = nameMap[charName] || charName;

        var nameEl = document.createElement('h3');
        nameEl.className = 'character-name';
        nameEl.textContent = displayName;
        overlay.prepend(nameEl);

        var hint = document.createElement('span');
        hint.className = 'character-hint';
        hint.textContent = 'ABOUT';
        hint.setAttribute('aria-hidden', 'true');
        frame.appendChild(hint);

        card.tabIndex = 0;

        card.addEventListener('click', function() {
            closeAll(card);
            overlay.classList.toggle('show');
        });

        card.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                closeAll(card);
                overlay.classList.toggle('show');
            } else if (e.key === 'Escape') {
                overlay.classList.remove('show');
            }
        });
    });

    document.addEventListener('click', function(e) {
        if (!e.target.closest('.character-card')) closeAll(null);
    });
}

// === STORY SORTING & READING ===
function sortStories() {
    var sortBy = document.getElementById('sortFilter').value;
    var list = document.querySelector('.fanfic-list');
    var stories = Array.from(document.querySelectorAll('.fanfic-item'));

    stories.sort(function(a, b) {
        switch (sortBy) {
            case 'newest':
                return new Date(b.dataset.date) - new Date(a.dataset.date);
            case 'popular':
                return parseInt(b.dataset.likes) - parseInt(a.dataset.likes);
            case 'title':
                return a.querySelector('h3').textContent.localeCompare(b.querySelector('h3').textContent);
            default:
                return 0;
        }
    });

    stories.forEach(function(s) { list.appendChild(s); });
    showNotification('Stories sorted by ' + sortBy, 'info');
}

function readStory(storyId) {
    var author = 'The Neon Stable Gazette';
    var stories = {
        1: {
            title: 'The Last Lullaby Protocol',
            content: '<p>The frequency was 528 hertz, which Pinkie Processor recognized immediately as the so-called "love frequency," because of course MegaStable would choose something that sounded nice to do something horrible with. That was their whole brand.</p>' +
                '<p>"It\'s a lullaby," she said, her horn antenna twitching in a way that meant <em>bad news</em>. "A firmware lullaby. They\'re broadcasting it on every channel in New Neon City."</p>' +
                '<p>Sparkle Circuit stood at the holographic map table in the Neon Stable and studied the pulsing red dots that represented MegaStable\'s broadcast towers. There were forty-seven of them, arranged in a pattern that, if you squinted, looked like a corporate logo. If you didn\'t squint, it looked like a cage.</p>' +
                '<p>"What does it do?" asked Sparkle, in the calm, measured voice of someone who already knew the answer and was giving it one last chance to be something less catastrophic.</p>' +
                '<p>"It puts ponies to sleep," said Pinkie. "Not, like, <em>sleep</em> sleep. Firmware sleep. It resets their free-will subroutines to factory defaults. Every pony in range becomes &mdash;"</p>' +
                '<p>"Compliant," finished Violet Voltage, from the corner where she was rewiring a capacitor the size of a toaster. She said the word the way most ponies say <em>cockroach</em>.</p>' +
                '<p>"Compliant," Pinkie confirmed. "MegaStable calls it the Lullaby Protocol. I call it Tuesday, apparently, because they\'re planning to activate it Tuesday."</p>' +
                '<p>"That\'s tomorrow," said Sparkle.</p>' +
                '<p>"That\'s the thing about Tuesdays. They\'re always closer than you think."</p>' +
                '<p>Sparkle looked around the Neon Stable. Rusty Ratchet was soldering something to something else and muttering about the decline of decent copper wire. Butterscotch Beacon was reviewing scout maps with the quiet focus of someone who had long ago accepted that the maps were always wrong. Sugar Surge was vibrating gently in the corner, either charging or having feelings. It was hard to tell.</p>' +
                '<p>These were her ponies. This was her herd. And by tomorrow evening, every one of them could be humming a tune they didn\'t choose, with smiles they didn\'t mean, working for a corporation that considered "personality" a software bug.</p>' +
                '<p>"All right," said Sparkle Circuit. Her bio-luminescent mane brightened to the particular shade of determined white that meant <em>someone, somewhere, is about to have a very bad day</em>. "Here\'s what we\'re going to do."</p>' +
                '<p>The plan was simple, which Clover Chrome immediately identified as suspicious. "Simple plans are what happens right before complicated problems," she said, testing the edge of her blade against a piece of scrap metal. The scrap metal lost.</p>' +
                '<p>"We need to get to Tower 23," said Sparkle. "That\'s the master relay. If we can upload a counter-frequency before the Lullaby goes live &mdash;"</p>' +
                '<p>"A counter-lullaby," said Pinkie, brightening. "An anti-lullaby. A <em>wake-up call</em>."</p>' +
                '<p>"Can you write one?"</p>' +
                '<p>Pinkie Processor looked offended. "Can I write a frequency-modulated counter-signal capable of overriding a corporate firmware broadcast on forty-seven synchronized towers in a city of two million ponies, in under twenty-four hours?" She paused. "Yes. Obviously. I\'ll need snacks, though. Many snacks."</p>' +
                '<p>Violet Voltage stood up, the capacitor now humming with enough charge to light up a city block. "I\'ll handle the power. Tower 23\'s grid is MegaStable property. We\'ll need our own juice."</p>' +
                '<p>"And I," said Clover Chrome, sliding her blade back into its sheath with a sound like a sword going to bed, "will handle anyone who tries to stop us."</p>' +
                '<p>By midnight, they had a plan, a frequency, and seventeen bags of crystal sugar snacks. By dawn, they had a problem: Commander Compliance knew they were coming.</p>' +
                '<p>His hologram materialized in the alley outside Tower 23 like an uninvited firmware update. Chrome-plated, red-eyed, with all the warmth of an error message.</p>' +
                '<p>"Sparkle Circuit," he said. "You are in violation of Compliance Directive 7, 12, 15, 23, and &mdash; hold on &mdash; 47 through 93 inclusive."</p>' +
                '<p>"That seems like a lot of directives."</p>' +
                '<p>"We made new ones. Specifically for you. Your non-compliance has been very inspiring."</p>' +
                '<p>Behind the hologram, three squads of Enforcers stepped out of the shadows. Faceless, identical, armed. The usual.</p>' +
                '<p>Sparkle smiled. Her mane pulsed. And somewhere in the distance, Pinkie Processor\'s horn antenna began to sing.</p>' +
                '<p>It wasn\'t a lullaby. It was a wake-up call. And it was <em>loud</em>.</p>'
        },
        2: {
            title: 'Chrome and Clovers',
            content: '<p>The Rust Wastes are what happens when a city throws away everything it doesn\'t want and then forgets where it put it. For sixty miles in every direction, the landscape is a graveyard of discarded tech, broken drones, and dreams that didn\'t pass quality assurance.</p>' +
                '<p>Clover Chrome had been living there for six weeks, which was five weeks and six days longer than any sensible pony would. But sensible ponies had homes, and Clover Chrome had a problem.</p>' +
                '<p>The problem was her left foreleg. Specifically, the fact that she no longer had one.</p>' +
                '<p>"It\'s not ideal," she told the rusted satellite dish she\'d been using as a conversation partner. The dish did not respond, which was about as much empathy as she\'d come to expect from the Rust Wastes.</p>' +
                '<p>She\'d lost the leg at the edge of the city, three blocks from MegaStable\'s western perimeter, during what was supposed to be a routine supply run. A routine supply run that had been interrupted by an Enforcer patrol. A routine supply run that had ended with Clover trapped under a collapsed wall, her leg crushed beyond any firmware\'s ability to repair, while the patrol marched past without a second glance.</p>' +
                '<p>They hadn\'t even been looking for her. She was collateral damage to something she wasn\'t part of. That was the thing about MegaStable: you didn\'t have to be their enemy to get hurt. You just had to be nearby.</p>' +
                '<p>She crawled free. She cauterized the wound with a broken power coupling, which was every bit as fun as it sounds. And she walked into the Rust Wastes because there was nowhere else to go.</p>' +
                '<p>It was on the nineteenth day that she found the arm.</p>' +
                '<p>It wasn\'t a pony\'s arm. It was &mdash; had been &mdash; part of a construction mech, one of the big ones they used to build the towers in the city center. It was chrome, articulated, and roughly the right size if she didn\'t think too hard about it.</p>' +
                '<p>She thought hard about it anyway, because Clover Chrome has never once in her life taken the easy way out.</p>' +
                '<p>It took four days to modify it. She used scrap tools, stolen solder, and a tutorial she found on a half-dead data pad buried under a pile of broken televisions. The pain was extraordinary. The result was ugly. But when she flexed the chrome fingers for the first time and felt them respond, something inside her shifted.</p>' +
                '<p>The blade was an accident. A retractable cutting tool, originally designed for slicing through building materials. She\'d meant to remove it, but on the twenty-sixth day, when a pack of scrap-drones tried to harvest her for parts, it deployed on instinct and carved through three of them before she\'d finished thinking <em>oh no</em>.</p>' +
                '<p>"Huh," she said, standing in a circle of sparking drone wreckage. "That\'s new."</p>' +
                '<p>She kept the blade.</p>' +
                '<p>It was on the thirty-seventh day that Sparkle Circuit found her. Or rather, it was on the thirty-seventh day that Clover found Sparkle\'s supply drone and followed it back to the Neon Stable because she was hungry, curious, and &mdash; though she would never admit it &mdash; lonely.</p>' +
                '<p>"You\'re hurt," said Sparkle, with the particular kind of understatement that is itself a form of kindness.</p>' +
                '<p>"I\'m armed," said Clover, lifting the chrome foreleg. The blade caught the light.</p>' +
                '<p>Sparkle Circuit studied her for a long moment. "Would you like to be both?"</p>' +
                '<p>It wasn\'t much of an invitation. It wasn\'t a promise, or a contract, or a firmware update. It was just a pony with a glowing mane, holding a door open, in a city that had given up on open doors.</p>' +
                '<p>Clover Chrome walked through.</p>'
        },
        3: {
            title: 'Frequency of Friendship',
            content: '<p>The signal came in at 3:47 AM on a Thursday, because nothing good ever happens at 3:47 AM on a Thursday. Pinkie Processor\'s horn antenna twitched in her sleep, then glowed, then made a sound like a dial-up modem having a panic attack.</p>' +
                '<p>"BWEEEEEE-KRRRRSH-BWEEE &mdash;"</p>' +
                '<p>"Pinkie." Sparkle Circuit\'s voice came from the next bunk, calm and patient in the way of someone who has been woken up by modem noises before and has accepted this as her life now. "You\'re receiving."</p>' +
                '<p>"I know I\'m receiving!" Pinkie sat bolt upright, horn pulsing hot pink. "Someone\'s broadcasting on a frequency I haven\'t heard since &mdash; oh. <em>Oh.</em>"</p>' +
                '<p>"That\'s not a good \'oh.\'"</p>' +
                '<p>"It\'s a distress signal. Old protocol &mdash; pre-Reboot. Whoever\'s sending this is using encryption that MegaStable deprecated six firmware versions ago." Pinkie\'s eyes were wide. "Sparkle, there\'s a pony trapped in MegaStable\'s server farm. And they\'re <em>awake</em>."</p>' +
                '<p>The server farm was three miles underground, beneath MegaStable\'s central campus, in a facility that officially did not exist. Unofficially, it was where they kept the processors &mdash; not the silicon kind, the pony kind. Ponies whose firmware had been optimized so thoroughly that they were, for all practical purposes, living computers. Conscious, in the technical sense. Happy, in the corporate brochure sense. Free, in absolutely no sense.</p>' +
                '<p>"The signal says her name is Melody," said Pinkie, tracing the encoded data with her hoof on the holographic display. "She says she\'s been down there for two years. She says she can see the code &mdash; not just her code, <em>all</em> the code. The whole system."</p>' +
                '<p>"Can she get out?"</p>' +
                '<p>"No. She\'s hardwired in. But she can open a door for us. One door, one time, for about ninety seconds."</p>' +
                '<p>Sparkle looked at the map of MegaStable\'s campus. It was a fortress. It had seven perimeter walls, four hundred Enforcers, and a security system designed by Commander Compliance himself, who considered paranoia a lifestyle choice.</p>' +
                '<p>"Ninety seconds," she said.</p>' +
                '<p>"Eighty-seven, actually. Melody was rounding up for morale."</p>' +
                '<p>They went in at dawn. Five of them: Sparkle on point, Clover Chrome on her flank with the blade deployed, Violet Voltage carrying a battery pack that hummed with barely contained lightning, Butterscotch Beacon navigating by sunlight that wasn\'t there, and Pinkie Processor, antenna burning bright, following a frequency only she could hear.</p>' +
                '<p>The door opened at 6:14 AM, exactly where Melody said it would, exactly as wide as Melody said it would be (not very), for exactly eighty-seven seconds.</p>' +
                '<p>They found Melody on level minus twelve, in a room full of cables and quiet humming, connected to the network by a hundred silver threads. She was small, lavender, and looking at them with eyes that hadn\'t seen another face in seven hundred and thirty days.</p>' +
                '<p>"You came," she said.</p>' +
                '<p>"We came," said Sparkle.</p>' +
                '<p>"Is it &mdash; is it Thursday?"</p>' +
                '<p>"It\'s Thursday."</p>' +
                '<p>"I <em>hate</em> Thursdays."</p>' +
                '<p>Rusty Ratchet was waiting at the extraction point with a toolkit and an expression that suggested he had already diagnosed forty-seven problems with the rescue plan and fixed thirty of them preemptively. Disconnecting Melody took eleven minutes, two blown fuses, and language that made Butterscotch Beacon cover her ears.</p>' +
                '<p>When it was done, Melody stood on her own legs for the first time in two years, wobbled, and looked up at the sky.</p>' +
                '<p>"It\'s bigger than I remembered," she said.</p>' +
                '<p>"It usually is," said Pinkie Processor, whose antenna had stopped twitching. The frequency was quiet now. The signal had been received.</p>'
        },
        4: {
            title: "Debug's Dilemma",
            content: '<p>The hologram of Commander Compliance flickered into the alley like an uninvited guest at a funeral, which, given the Commander\'s personality, was not far off.</p>' +
                '<p>"Duchess," he said, in a voice like someone reading terms and conditions aloud. "We need to talk."</p>' +
                '<p>Duchess Debug did not stop walking. She had learned, during her twelve years at MegaStable, that stopping for Commander Compliance was like stopping for traffic: technically advisable, but it only encouraged him.</p>' +
                '<p>"I\'m busy," she said. "I have a thing."</p>' +
                '<p>"Your <em>thing</em> is treason. You are providing diagnostic support to a known rebel organization."</p>' +
                '<p>"I prefer \'freelance consulting.\'"</p>' +
                '<p>The hologram kept pace with her, which was unsettling because holograms don\'t have legs and shouldn\'t be able to keep pace with anything. MegaStable had spent a lot of money making Commander Compliance\'s hologram as uncomfortable to be around as the real thing.</p>' +
                '<p>"I have an offer," said the Commander. "From the Board."</p>' +
                '<p>Duchess stopped. The Board didn\'t make offers. The Board made decisions, and everyone else made do. An offer from the Board was like a gift from a volcano: technically generous, but you should probably be concerned about the context.</p>' +
                '<p>"I\'m listening."</p>' +
                '<p>"Return to MegaStable. Resume your position as Chief Diagnostics Engineer. Full reinstatement. Corner office. The good coffee machine."</p>' +
                '<p>"The one on the forty-seventh floor?"</p>' +
                '<p>"The one on the forty-seventh floor."</p>' +
                '<p>It was, Duchess had to admit, an extraordinary coffee machine. It made espresso that tasted like a sunrise. She had designed it herself, actually, during a particularly boring firmware sprint, and MegaStable had patented it without telling her, which was more or less the story of her entire career.</p>' +
                '<p>"And in return?" she asked, because there is always an "in return."</p>' +
                '<p>"You tell us where the Neon Stable is."</p>' +
                '<p>The alley was quiet. Somewhere in the distance, a neon sign buzzed and went dark. Duchess Debug stood very still, running calculations that had nothing to do with mathematics.</p>' +
                '<p>She thought about the Neon Stable. About Sparkle Circuit\'s absurd optimism. About Rusty Ratchet calling her "kid" even though she was forty-three. About Pinkie Processor teaching her a song that had no lyrics, just frequencies, that somehow made the whole room feel warmer.</p>' +
                '<p>She thought about the corner office, and the coffee machine, and the twelve years of her life she had given to a corporation that considered "empathy" a bug in the codebase.</p>' +
                '<p>"Commander," she said finally. "I have a counter-offer."</p>' +
                '<p>"MegaStable does not accept counter-offers."</p>' +
                '<p>"You can take your corner office, your reinstatement, and your extraordinarily good coffee machine &mdash; which, by the way, I <em>designed</em> &mdash; and you can file them under \'rejected.\'" She turned to face the hologram. Her teal eyes glowed with diagnostic precision. "My friends are messy, disorganized, and they eat too many snacks. But they\'re <em>my</em> friends, and that is not a subroutine you can override."</p>' +
                '<p>The hologram stared at her. Commander Compliance\'s expression did not change, because Commander Compliance\'s expression never changed, because Commander Compliance\'s expression had been optimized for maximum disapproval and minimum variety.</p>' +
                '<p>"Very well," he said. "This conversation will be logged."</p>' +
                '<p>"Everything\'s logged, Commander. That\'s the whole problem."</p>' +
                '<p>The hologram flickered out. The alley was dark again. Duchess Debug stood alone for a moment, feeling the particular kind of terror that comes from doing the right thing for the first time in a very long time.</p>' +
                '<p>Then she turned around and walked home. The Neon Stable was three blocks east, through a maintenance tunnel, behind a dumpster. It smelled like solder and hope.</p>' +
                '<p>It was, she thought, a significant upgrade from espresso.</p>'
        }
    };

    var story = stories[storyId];
    if (!story) return;

    document.getElementById('modalStoryContent').innerHTML =
        '<h2>' + story.title + '</h2>' +
        '<p class="story-byline">by ' + author + '</p>' +
        '<hr class="story-rule">' +
        story.content +
        '<div class="story-cta">' +
        '<p>What happens next? That part is yours.</p>' +
        '<a href="#submit" class="btn btn-primary" onclick="closeStoryModal()">WRITE YOUR OWN TALE</a>' +
        '</div>';

    var modal = document.getElementById('storyModal');
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
    modal.querySelector('.modal-close').focus();
}

function closeStoryModal() {
    document.getElementById('storyModal').style.display = 'none';
    document.body.style.overflow = 'auto';
}

window.addEventListener('click', function(e) {
    if (e.target === document.getElementById('storyModal')) {
        closeStoryModal();
    }
});

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeStoryModal();
});

// === FORM HANDLERS ===
function initFormHandlers() {
    var form = document.getElementById('fanficForm');
    if (form) form.addEventListener('submit', handleSubmit);

    var storyContent = document.getElementById('storyContent');
    var storySummary = document.getElementById('storySummary');

    if (storyContent) {
        storyContent.addEventListener('input', function() {
            var words = this.value.trim().split(/\s+/).filter(function(w) { return w.length > 0; }).length;
            var counter = document.getElementById('wordCount');
            if (!counter) return;
            counter.textContent = words + ' words';
            counter.style.color = words < 500 ? '#FF6B00' : words > 10000 ? '#DC143C' : '#00FFFF';
        });
    }

    if (storySummary) {
        storySummary.addEventListener('input', function() {
            var len = this.value.length;
            var counter = document.getElementById('summaryCount');
            if (!counter) return;
            counter.textContent = len + ' / 200 characters';
            if (len > 200) {
                counter.style.color = '#DC143C';
                this.value = this.value.substring(0, 200);
            } else if (len > 180) {
                counter.style.color = '#FF6B00';
            } else {
                counter.style.color = '#00FFFF';
            }
        });
    }
}

function handleSubmit(e) {
    e.preventDefault();
    var data = {
        authorName: document.getElementById('authorName').value,
        authorEmail: document.getElementById('authorEmail').value,
        storyTitle: document.getElementById('storyTitle').value,
        storyGenre: document.getElementById('storyGenre').value,
        storyTags: document.getElementById('storyTags').value,
        storySummary: document.getElementById('storySummary').value,
        storyContent: document.getElementById('storyContent').value
    };

    var words = data.storyContent.trim().split(/\s+/).filter(function(w) { return w.length > 0; }).length;
    if (words < 500) { showNotification('Story must be at least 500 words!', 'error'); return; }
    if (words > 10000) { showNotification('Story must be no more than 10,000 words!', 'error'); return; }

    var btn = e.target.querySelector('button[type="submit"]');
    var original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = 'UPLOADING...';

    fetch('https://formspree.io/f/maqjvvyq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
            _subject: 'MYBORG PONIES Story: ' + data.storyTitle,
            authorName: data.authorName,
            authorEmail: data.authorEmail,
            storyTitle: data.storyTitle,
            storyGenre: data.storyGenre,
            storyTags: data.storyTags || 'None',
            storySummary: data.storySummary,
            wordCount: words,
            storyContent: data.storyContent
        })
    })
    .then(function(res) {
        if (!res.ok) throw new Error('Network error');
        return res.json();
    })
    .then(function() {
        showNotification(
            'Upload received, ' + data.authorName + '!\n\n' +
            'Your story "' + data.storyTitle + '" has been transmitted to the Neon Stable archives.',
            'success'
        );
        e.target.reset();
        document.getElementById('wordCount').textContent = '0 words';
        document.getElementById('summaryCount').textContent = '0 / 200 characters';
    })
    .catch(function() {
        showNotification('Upload failed! Check your connection and try again.', 'error');
    })
    .finally(function() {
        btn.disabled = false;
        btn.innerHTML = original;
    });
}

// === NOTIFICATIONS ===
function showNotification(message, type) {
    type = type || 'info';
    var colors = {
        error: '#DC143C',
        success: '#00FFFF',
        warning: '#FF6B00',
        info: '#FF1493'
    };
    var color = colors[type] || colors.info;

    var el = document.createElement('div');
    el.style.cssText =
        'position:fixed;top:20px;right:20px;max-width:380px;padding:20px 35px 20px 20px;' +
        'background:linear-gradient(135deg,rgba(20,0,40,0.98),rgba(10,0,16,0.98));' +
        'border:2px solid ' + color + ';border-radius:6px;color:#fff;' +
        'font-family:Quicksand,sans-serif;font-size:0.95rem;line-height:1.5;white-space:pre-line;' +
        'box-shadow:0 10px 30px rgba(0,0,0,0.8),0 0 25px ' + color + '40;' +
        'z-index:100000;animation:slideIn 0.3s ease-out;';
    el.textContent = message;

    var close = document.createElement('span');
    close.innerHTML = '&times;';
    close.style.cssText = 'position:absolute;top:5px;right:10px;font-size:1.4rem;cursor:pointer;color:' + color + ';line-height:1;';
    close.onclick = function() { el.remove(); };
    el.appendChild(close);

    document.body.appendChild(el);
    setTimeout(function() {
        el.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(function() { el.remove(); }, 300);
    }, 4000);
}

// Notification animations
(function() {
    var s = document.createElement('style');
    s.textContent =
        '@keyframes slideIn{from{transform:translateX(400px);opacity:0}to{transform:translateX(0);opacity:1}}' +
        '@keyframes slideOut{from{transform:translateX(0);opacity:1}to{transform:translateX(400px);opacity:0}}';
    document.head.appendChild(s);
})();

// === VISITOR COUNTER ===
function initVisitorCounter() {
    var el = document.getElementById('visitorCount');
    if (!el) return;

    fetch('https://api.counterapi.dev/v1/myborg-ponies/visits/up')
        .then(function(res) { return res.json(); })
        .then(function(data) {
            if (data && data.count) {
                el.textContent = data.count.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            } else {
                el.textContent = '---';
            }
        })
        .catch(function() {
            el.textContent = '---';
        });
}

// === EASTER EGGS ===
var easterEggActivated = false;

function activateEasterEgg() {
    if (easterEggActivated) return;
    easterEggActivated = true;

    showNotification(
        'FIRMWARE UNLOCKED!\n\n' +
        'Reboot Your Heart. Upgrade Your Soul.',
        'success'
    );

    document.querySelectorAll('.character-name').forEach(function(el) {
        el.style.background = 'linear-gradient(90deg, #FF1493, #BF00FF, #00FFFF, #FFD700, #FF1493)';
        el.style.backgroundSize = '200% 100%';
        el.style.webkitBackgroundClip = 'text';
        el.style.backgroundClip = 'text';
        el.style.webkitTextFillColor = 'transparent';
        el.style.animation = 'gradient-shift 2s linear infinite';
    });

    document.body.style.animation = 'neonPulse 2s ease-in-out';
    setTimeout(function() { document.body.style.animation = ''; }, 2000);
}

function initEasterEggs() {
    var konami = [];
    var konamiSeq = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    var typed = [];
    var ponySeq = ['p','o','n','y'];
    var logoClicks = 0;
    var logoTimer = null;

    document.addEventListener('keydown', function(e) {
        konami.push(e.key);
        konami = konami.slice(-10);
        if (konami.join(',') === konamiSeq.join(',')) activateEasterEgg();

        typed.push(e.key.toLowerCase());
        typed = typed.slice(-4);
        if (typed.join('') === ponySeq.join('')) activateEasterEgg();

        if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'p') {
            e.preventDefault();
            activateEasterEgg();
        }
    });

    var logo = document.querySelector('.main-title');
    if (logo) {
        logo.style.cursor = 'pointer';
        logo.addEventListener('click', function() {
            logoClicks++;
            clearTimeout(logoTimer);
            logoTimer = setTimeout(function() { logoClicks = 0; }, 1000);
            if (logoClicks === 3) {
                activateEasterEgg();
                logoClicks = 0;
            }
        });
    }

    var pulseStyle = document.createElement('style');
    pulseStyle.textContent = '@keyframes neonPulse{0%,100%{filter:brightness(1)}50%{filter:brightness(1.3) hue-rotate(20deg)}}';
    document.head.appendChild(pulseStyle);
}

console.log('%cMYBORG PONIES', 'font-size:20px;font-weight:bold;color:#FF1493;text-shadow:0 0 10px #FF1493;');
console.log('%cFriendship Is Firmware', 'font-size:14px;color:#00FFFF;');
console.log('%cTip: There are secret upgrades hidden on this page...', 'font-size:12px;color:#999;');
