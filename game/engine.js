/* NEON ESCAPE — Game Engine */
(function () {
    'use strict';

    var GROUND_Y_RATIO = 0.78;
    var GRAVITY = 0.0012;
    var JUMP_VELOCITY = -0.58;
    var HIGH_JUMP_VELOCITY = -0.68;
    var SLIDE_DURATION = 600;
    var BASE_SPEED = 0.35;
    var MAX_SPEED = 0.85;
    var SPEED_INCREMENT = 0.00003;
    var OBSTACLE_INTERVAL_MIN = 900;
    var OBSTACLE_INTERVAL_MAX = 2200;
    var FRAGMENT_INTERVAL_MIN = 400;
    var FRAGMENT_INTERVAL_MAX = 1200;
    var POWERUP_INTERVAL = 28000;
    var POWERUP_DURATION = 5000;
    var HITBOX_SHRINK = 0.2;

    var CHARACTERS = {
        taylor:   { name: 'Taylor',   color: '#FFFDD0', accent: '#FF1493', speedMod: 1.0, jumpMod: 1.0,  powerMod: 1.0, desc: 'Balanced leader' },
        peggy:    { name: 'Peggy',    color: '#FF69B4', accent: '#BF00FF', speedMod: 0.92, jumpMod: 1.0,  powerMod: 1.4, desc: 'Longer power-ups' },
        clover:   { name: 'Clover',   color: '#FF8FA0', accent: '#DC143C', speedMod: 1.1, jumpMod: 0.88, powerMod: 1.0, desc: 'Fast but low jump' },
        bluebell: { name: 'Bluebell', color: '#FFD700', accent: '#00FFFF', speedMod: 0.9, jumpMod: 1.2,  powerMod: 1.0, desc: 'High jumper' },
        acorn:    { name: 'Acorn',    color: '#FF9EC4', accent: '#FF6B00', speedMod: 1.0, jumpMod: 1.0,  powerMod: 1.0, desc: 'Wild card bursts', wildcard: true },
        twinkle:  { name: 'Twinkle',  color: '#D080FF', accent: '#BF00FF', speedMod: 1.0, jumpMod: 1.0,  powerMod: 1.0, desc: 'Longer invincibility', invincMod: 1.5 }
    };

    var POWERUPS = [
        { id: 'signal',   name: "Peggy's Signal",    color: '#FF1493', effect: 'slowmo' },
        { id: 'blade',    name: "Clover's Blade",    color: '#DC143C', effect: 'destroy' },
        { id: 'illusion', name: "Twinkle's Illusion", color: '#BF00FF', effect: 'invincible' }
    ];

    var STOMP_POINTS = 25;
    var OBSTACLE_TYPES = {
        businessman: { w: 46, h: 66, color: '#ff496d' },
        drone:       { w: 68, h: 34, color: '#54eaff' }
    };

    function Engine(canvas) {
        this.canvas = canvas;
        this.w = canvas.width;
        this.h = canvas.height;
        this.groundY = this.h * GROUND_Y_RATIO;
        this.state = 'menu';
        this.score = 0;
        this.bonus = 0;
        this.stomps = 0;
        this.impact = null;
        this.distance = 0;
        this.fragments = 0;
        this.speed = BASE_SPEED;
        this.highScore = parseInt(localStorage.getItem('neonEscapeHigh') || '0', 10);
        this.selectedChar = null;
        this.charData = null;
        this.player = null;
        this.obstacles = [];
        this.collectibles = [];
        this.particles = [];
        this.powerup = null;
        this.activePower = null;
        this.lastObstacle = 0;
        this.lastFragment = 0;
        this.lastPowerup = 0;
        this.nextObstacleIn = 1500;
        this.nextFragmentIn = 600;
        this.flashAlpha = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.jumpHeld = false;
        this.jumpHoldTime = 0;
        this.paused = false;
        this.wildcardTimer = 0;
        this.wildcardBurst = false;
        this.onStateChange = null;
    }

    Engine.prototype.resize = function (w, h) {
        var shift = h * GROUND_Y_RATIO - this.groundY;
        this.obstacles.forEach(function (ob) { ob.y += shift; });
        this.w = w;
        this.h = h;
        this.groundY = h * GROUND_Y_RATIO;
        if (this.player) {
            this.player.x = w * 0.15;
            this.player.y += shift;
            this.player.groundY = this.groundY - this.player.normalH;
        }
    };

    Engine.prototype.selectCharacter = function (id) {
        this.selectedChar = id;
        this.charData = CHARACTERS[id];
    };

    Engine.prototype.start = function () {
        if (!this.charData) this.selectCharacter('taylor');
        var ph = 50;
        var pw = 36;
        this.player = {
            x: this.w * 0.15,
            y: this.groundY - ph,
            w: pw,
            h: ph,
            vy: 0,
            grounded: true,
            rebound: false,
            sliding: false,
            slideTimer: 0,
            groundY: this.groundY - ph,
            normalH: ph,
            slideH: ph * 0.5
        };
        this.obstacles = [];
        this.collectibles = [];
        this.particles = [];
        this.powerup = null;
        this.activePower = null;
        this.score = 0;
        this.bonus = 0;
        this.stomps = 0;
        this.impact = null;
        this.distance = 0;
        this.fragments = 0;
        this.speed = BASE_SPEED * this.charData.speedMod;
        this.lastObstacle = 0;
        this.lastFragment = 0;
        this.lastPowerup = 0;
        this.nextObstacleIn = 1500;
        this.nextFragmentIn = 600;
        this.flashAlpha = 0;
        this.shakeX = 0;
        this.shakeY = 0;
        this.jumpHeld = false;
        this.jumpHoldTime = 0;
        this.wildcardTimer = 0;
        this.wildcardBurst = false;
        this.state = 'playing';
        if (this.onStateChange) this.onStateChange('playing');
    };

    Engine.prototype.jump = function () {
        if (this.state !== 'playing' || this.paused || !this.player) return;
        var p = this.player;
        if (!p.grounded && !p.rebound) return;
        // One extra jump during a rebound lets the player clear a close pair.
        p.vy = (p.rebound ? -0.42 : JUMP_VELOCITY) * this.charData.jumpMod;
        p.sliding = false;
        p.h = p.normalH;
        if (p.grounded) p.y = p.groundY;
        p.grounded = false;
        p.rebound = false;
        this.jumpHeld = true;
        this.jumpHoldTime = 0;
    };

    Engine.prototype.releaseJump = function () {
        this.jumpHeld = false;
    };

    Engine.prototype.slide = function () {
        if (this.state !== 'playing' || this.paused || !this.player) return;
        if (!this.player.grounded) {
            // A second, deliberate input can bring the hooves down early.
            this.jumpHeld = false;
            this.player.vy = Math.max(this.player.vy, 0.7);
        } else if (!this.player.sliding) {
            this.player.sliding = true;
            this.player.slideTimer = SLIDE_DURATION;
            this.player.h = this.player.slideH;
            this.player.y = this.groundY - this.player.h;
        }
    };

    Engine.prototype.update = function (dt) {
        if (this.state !== 'playing' || this.paused) return;
        // Keep fast enemies from skipping the pony during a long frame.
        var steps = Math.ceil(dt / (1000 / 60));
        for (var step = 0; step < steps && this.state === 'playing'; step++) {
            this._step(dt / steps);
        }
    };

    Engine.prototype._step = function (dt) {
        var p = this.player;
        var oldFeet = p.y + p.h;

        var timeScale = 1;
        if (this.activePower && this.activePower.effect === 'slowmo') {
            timeScale = 0.5;
        }
        var adt = dt * timeScale;
        if (this.impact) {
            this.impact.age += adt;
            if (this.impact.age >= 600) this.impact = null;
        }

        // Acorn wild card bursts
        if (this.charData.wildcard) {
            this.wildcardTimer += adt;
            if (this.wildcardTimer > 5000 && !this.wildcardBurst) {
                if (Math.random() < 0.3) {
                    this.wildcardBurst = true;
                    this.wildcardTimer = 0;
                }
            }
            if (this.wildcardBurst) {
                if (this.wildcardTimer > 2000) {
                    this.wildcardBurst = false;
                    this.wildcardTimer = 0;
                }
            }
        }

        var currentSpeed = this.speed;
        if (this.wildcardBurst) currentSpeed *= 1.4;

        // Speed increases over time
        this.speed = Math.min(MAX_SPEED, this.speed + SPEED_INCREMENT * adt);
        this.distance += currentSpeed * adt;

        // Jump hold for higher jump
        if (this.jumpHeld && !p.grounded) {
            this.jumpHoldTime += adt;
            if (this.jumpHoldTime < 150) {
                p.vy += (HIGH_JUMP_VELOCITY - JUMP_VELOCITY) * this.charData.jumpMod * 0.02 * adt / (1000 / 60);
            }
        }

        // Gravity
        if (!p.grounded) {
            p.vy += GRAVITY * adt;
            p.y += p.vy * adt;
            if (p.y >= p.groundY) {
                p.y = p.groundY;
                p.vy = 0;
                p.grounded = true;
                p.rebound = false;
                this.jumpHeld = false;
            }
        }

        // Slide timer
        if (p.sliding) {
            p.slideTimer -= adt;
            if (p.slideTimer <= 0) {
                p.sliding = false;
                p.h = p.normalH;
                p.y = this.groundY - p.h;
            }
        }

        // Move obstacles
        for (var i = this.obstacles.length - 1; i >= 0; i--) {
            var ob = this.obstacles[i];
            var oldX = ob.x;
            ob.x -= currentSpeed * adt;
            if (ob.x + ob.w < -20) {
                this.obstacles.splice(i, 1);
                continue;
            }
            if (this._landedOn(p, oldFeet, ob, oldX)) {
                this.obstacles.splice(i, 1);
                p.y = ob.y - p.h;
                p.vy = -0.27;
                p.rebound = true;
                this.jumpHeld = false;
                this.stomps++;
                this.bonus += STOMP_POINTS;
                this.impact = {
                    age: 0, x: p.x + p.w / 2, y: ob.y, type: ob.type,
                    color: ob.color, points: STOMP_POINTS
                };
                this._spawnParticles(ob.x + ob.w / 2, ob.y, ob.color, 12);
            } else if (this._collides(p, ob)) {
                if (this.activePower && this.activePower.effect === 'destroy') {
                    this._spawnParticles(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.color, 12);
                    this.obstacles.splice(i, 1);
                    this.bonus += 25;
                } else if (this.activePower && this.activePower.effect === 'invincible') {
                    this._spawnParticles(ob.x + ob.w / 2, ob.y + ob.h / 2, '#D080FF', 8);
                    this.obstacles.splice(i, 1);
                } else {
                    this._gameOver();
                    return;
                }
            }
        }

        // Move collectibles
        for (var j = this.collectibles.length - 1; j >= 0; j--) {
            var c = this.collectibles[j];
            c.x -= currentSpeed * adt;
            c.bobPhase += 0.004 * adt;
            if (c.x + c.w < -10) {
                this.collectibles.splice(j, 1);
                continue;
            }
            if (this._collides(p, c)) {
                this.fragments++;
                this._spawnParticles(c.x + c.w / 2, c.y + c.h / 2, '#00FFFF', 8);
                this.collectibles.splice(j, 1);
            }
        }

        // Move powerup
        if (this.powerup) {
            this.powerup.x -= currentSpeed * adt;
            this.powerup.bobPhase += 0.005 * adt;
            if (this.powerup.x + this.powerup.w < -10) {
                this.powerup = null;
            } else if (this._collides(p, this.powerup)) {
                var pu = POWERUPS[this.powerup.type];
                var dur = POWERUP_DURATION * this.charData.powerMod;
                if (pu.effect === 'invincible' && this.charData.invincMod) {
                    dur *= this.charData.invincMod;
                }
                this.activePower = { effect: pu.effect, color: pu.color, name: pu.name, timer: dur, maxTimer: dur };
                this._spawnParticles(this.powerup.x, this.powerup.y, pu.color, 15);
                this.powerup = null;
            }
        }

        // Active power timer
        if (this.activePower) {
            this.activePower.timer -= adt;
            if (this.activePower.timer <= 0) {
                this.activePower = null;
            }
        }

        // Spawn obstacles
        this.lastObstacle += adt;
        if (this.lastObstacle >= this.nextObstacleIn) {
            this._spawnObstacle();
            this.lastObstacle = 0;
            this.nextObstacleIn = OBSTACLE_INTERVAL_MIN + Math.random() * (OBSTACLE_INTERVAL_MAX - OBSTACLE_INTERVAL_MIN);
            this.nextObstacleIn /= (currentSpeed / BASE_SPEED);
        }

        // Spawn fragments
        this.lastFragment += adt;
        if (this.lastFragment >= this.nextFragmentIn) {
            this._spawnFragment();
            this.lastFragment = 0;
            this.nextFragmentIn = FRAGMENT_INTERVAL_MIN + Math.random() * (FRAGMENT_INTERVAL_MAX - FRAGMENT_INTERVAL_MIN);
        }

        // Spawn powerups
        this.lastPowerup += adt;
        if (this.lastPowerup >= POWERUP_INTERVAL && !this.powerup && !this.activePower) {
            this._spawnPowerup();
            this.lastPowerup = 0;
        }

        // Update particles
        for (var k = this.particles.length - 1; k >= 0; k--) {
            var part = this.particles[k];
            part.life -= adt;
            if (part.life <= 0) {
                this.particles.splice(k, 1);
                continue;
            }
            part.x += part.vx * adt;
            part.y += part.vy * adt;
            part.vy += 0.0003 * adt;
        }

        // Flash and shake decay
        if (this.flashAlpha > 0) this.flashAlpha -= 0.003 * adt;
        if (this.shakeX !== 0) this.shakeX *= 0.9;
        if (this.shakeY !== 0) this.shakeY *= 0.9;
        if (Math.abs(this.shakeX) < 0.5) this.shakeX = 0;
        if (Math.abs(this.shakeY) < 0.5) this.shakeY = 0;

        this.score = Math.floor(this.distance * 0.05) + this.fragments * 10 + this.bonus;
    };

    Engine.prototype._landedOn = function (p, oldFeet, ob, oldX) {
        var feet = p.y + p.h;
        if (p.grounded || p.sliding || p.vy <= 0 || feet <= oldFeet ||
            oldFeet > ob.y || feet < ob.y) return false;

        // Test the central part of the sprite at the instant the hooves
        // cross its roof. A later side overlap must not turn into a stomp.
        var fraction = (ob.y - oldFeet) / (feet - oldFeet);
        var x = oldX + (ob.x - oldX) * fraction;
        var center = p.x + p.w / 2;
        var reach = (p.w + ob.w) * (0.5 - HITBOX_SHRINK);
        return Math.abs(center - (x + ob.w / 2)) < reach;
    };

    Engine.prototype._collides = function (a, b) {
        var shrinkA = a.w * HITBOX_SHRINK;
        var shrinkB = (b.w || 0) * HITBOX_SHRINK;
        return (a.x + shrinkA < b.x + (b.w || 0) - shrinkB &&
                a.x + a.w - shrinkA > b.x + shrinkB &&
                a.y + a.h * HITBOX_SHRINK < b.y + (b.h || 0) &&
                a.y + a.h > b.y + (b.h || 0) * HITBOX_SHRINK);
    };

    Engine.prototype._spawnObstacle = function () {
        var types = Object.keys(OBSTACLE_TYPES);
        var key = types[Math.floor(Math.random() * types.length)];
        var t = OBSTACLE_TYPES[key];
        var ob = {
            x: this.w + 20,
            w: t.w,
            h: t.h,
            color: t.color,
            type: key
        };
        // Drones clear a sliding pony (25px), but catch a standing one.
        var clearance = key === 'drone' ? 29 + Math.random() * 7 : 0;
        ob.y = this.groundY - t.h - clearance;
        this.obstacles.push(ob);
    };

    Engine.prototype._spawnFragment = function () {
        var frag = {
            x: this.w + 10,
            y: this.groundY - 40 - Math.random() * 80,
            w: 16,
            h: 16,
            bobPhase: Math.random() * Math.PI * 2
        };
        this.collectibles.push(frag);
    };

    Engine.prototype._spawnPowerup = function () {
        var idx = Math.floor(Math.random() * POWERUPS.length);
        this.powerup = {
            x: this.w + 10,
            y: this.groundY - 60 - Math.random() * 40,
            w: 24,
            h: 24,
            type: idx,
            bobPhase: 0
        };
    };

    Engine.prototype._spawnParticles = function (x, y, color, count) {
        for (var i = 0; i < count; i++) {
            this.particles.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 0.3,
                vy: (Math.random() - 0.5) * 0.3 - 0.1,
                life: 400 + Math.random() * 400,
                maxLife: 800,
                color: color,
                size: 2 + Math.random() * 4
            });
        }
    };

    Engine.prototype._gameOver = function () {
        this.flashAlpha = 0.6;
        this.shakeX = 8;
        this.shakeY = 5;
        this.state = 'gameover';
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('neonEscapeHigh', String(this.highScore));
        }
        if (this.onStateChange) this.onStateChange('gameover');
    };

    Engine.prototype.getState = function () {
        return {
            state: this.state,
            player: this.player,
            obstacles: this.obstacles,
            collectibles: this.collectibles,
            particles: this.particles,
            powerup: this.powerup,
            activePower: this.activePower,
            score: this.score,
            stomps: this.stomps,
            impact: this.impact,
            highScore: this.highScore,
            fragments: this.fragments,
            distance: this.distance,
            speed: this.speed,
            charData: this.charData,
            selectedChar: this.selectedChar,
            groundY: this.groundY,
            flashAlpha: this.flashAlpha,
            shakeX: this.shakeX,
            shakeY: this.shakeY,
            w: this.w,
            h: this.h,
            wildcardBurst: this.wildcardBurst
        };
    };

    Engine.CHARACTERS = CHARACTERS;
    Engine.POWERUPS = POWERUPS;
    Engine.OBSTACLE_TYPES = OBSTACLE_TYPES;

    window.NeonEscapeEngine = Engine;
})();
