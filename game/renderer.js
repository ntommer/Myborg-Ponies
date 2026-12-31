/* NEON ESCAPE — Canvas Renderer */
(function () {
    'use strict';

    var COLORS = {
        void: '#0A0010',
        pink: '#FF1493',
        purple: '#BF00FF',
        cyan: '#00FFFF',
        gold: '#FFD700',
        mint: '#00FF88',
        orange: '#FF6B00',
        white: '#FFFFFF'
    };

    function Renderer(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.w = canvas.width;
        this.h = canvas.height;
        this.bgLayers = this._buildCityscape();
        this.bgOffset = 0;
        this.scanlinePattern = null;
        this._buildScanlines();
        this.trailPoints = [];
        this.frameCount = 0;
        this.rainbowHue = 0;
    }

    Renderer.prototype.resize = function (w, h) {
        this.w = w;
        this.h = h;
        this.bgLayers = this._buildCityscape();
        this._buildScanlines();
    };

    Renderer.prototype._buildCityscape = function () {
        var layers = [];
        for (var l = 0; l < 3; l++) {
            var buildings = [];
            var x = 0;
            var maxH = [0.25, 0.4, 0.55][l];
            var minH = [0.08, 0.15, 0.2][l];
            while (x < this.w * 2.5) {
                var bw = 20 + Math.random() * (l === 2 ? 60 : 40);
                var bh = (minH + Math.random() * (maxH - minH)) * this.h;
                buildings.push({ x: x, w: bw, h: bh, windows: l > 0 });
                x += bw + (l === 0 ? 4 : 2 + Math.random() * 6);
            }
            layers.push({ buildings: buildings, speed: [0.1, 0.3, 0.6][l], color: ['#120028', '#1A0038', '#220048'][l] });
        }
        return layers;
    };

    Renderer.prototype._buildScanlines = function () {
        var c = document.createElement('canvas');
        c.width = 4;
        c.height = 4;
        var cx = c.getContext('2d');
        cx.fillStyle = 'rgba(0,0,0,0.08)';
        cx.fillRect(0, 0, 4, 2);
        try {
            this.scanlinePattern = this.ctx.createPattern(c, 'repeat');
        } catch (e) {
            this.scanlinePattern = null;
        }
    };

    Renderer.prototype.draw = function (state, dt) {
        var ctx = this.ctx;
        this.frameCount++;
        this.rainbowHue = (this.rainbowHue + 0.2) % 360;

        ctx.save();
        if (state.shakeX || state.shakeY) {
            ctx.translate(
                (Math.random() - 0.5) * state.shakeX * 2,
                (Math.random() - 0.5) * state.shakeY * 2
            );
        }

        // Background
        ctx.fillStyle = COLORS.void;
        ctx.fillRect(0, 0, this.w, this.h);

        // Stars
        this._drawStars(ctx);

        // City layers
        if (state.state === 'playing') {
            this.bgOffset += state.speed * dt;
        }
        this._drawCity(ctx, state);

        // Ground
        this._drawGround(ctx, state.groundY);

        // Collectibles
        this._drawCollectibles(ctx, state);

        // Powerup
        if (state.powerup) this._drawPowerup(ctx, state.powerup);

        // Obstacles
        this._drawObstacles(ctx, state);

        // Player trail
        if (state.player && state.state === 'playing') {
            this._updateTrail(state.player, state);
            this._drawTrail(ctx, state);
        }

        // Player
        if (state.player) this._drawPlayer(ctx, state);

        // Particles
        this._drawParticles(ctx, state.particles);

        // Active power indicator
        if (state.activePower) this._drawPowerIndicator(ctx, state);

        // HUD
        if (state.state === 'playing' || state.state === 'gameover') {
            this._drawHUD(ctx, state);
        }

        // Flash
        if (state.flashAlpha > 0) {
            ctx.fillStyle = 'rgba(255,20,20,' + Math.min(1, state.flashAlpha) + ')';
            ctx.fillRect(0, 0, this.w, this.h);
        }

        // Scanlines
        if (this.scanlinePattern) {
            ctx.fillStyle = this.scanlinePattern;
            ctx.fillRect(0, 0, this.w, this.h);
        }

        // Vignette
        var vg = ctx.createRadialGradient(this.w / 2, this.h / 2, this.w * 0.3, this.w / 2, this.h / 2, this.w * 0.8);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = vg;
        ctx.fillRect(0, 0, this.w, this.h);

        ctx.restore();
    };

    Renderer.prototype._drawStars = function (ctx) {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        // Deterministic stars from frame seed
        var seed = 42;
        for (var i = 0; i < 60; i++) {
            seed = (seed * 16807 + 7) % 2147483647;
            var sx = (seed % this.w);
            seed = (seed * 16807 + 7) % 2147483647;
            var sy = (seed % (this.h * 0.5));
            var flicker = Math.sin(this.frameCount * 0.02 + i) * 0.3 + 0.7;
            ctx.globalAlpha = flicker * 0.5;
            ctx.fillRect(sx, sy, 1.5, 1.5);
        }
        ctx.globalAlpha = 1;
    };

    Renderer.prototype._drawCity = function (ctx, state) {
        for (var l = 0; l < this.bgLayers.length; l++) {
            var layer = this.bgLayers[l];
            var offset = (this.bgOffset * layer.speed) % (this.w * 1.2);
            ctx.fillStyle = layer.color;
            var glowColor = l === 0 ? 'rgba(191,0,255,0.03)' : l === 1 ? 'rgba(255,20,147,0.04)' : 'rgba(0,255,255,0.03)';
            for (var b = 0; b < layer.buildings.length; b++) {
                var bld = layer.buildings[b];
                var bx = bld.x - offset;
                if (bx + bld.w < -50 || bx > this.w + 50) continue;
                var by = state.groundY - bld.h;
                ctx.fillStyle = layer.color;
                ctx.fillRect(bx, by, bld.w, bld.h);

                // Top glow
                ctx.fillStyle = glowColor;
                ctx.fillRect(bx, by, bld.w, 3);

                // Windows
                if (bld.windows && bld.w > 15) {
                    var winSize = l === 2 ? 4 : 3;
                    var gap = l === 2 ? 10 : 8;
                    for (var wy = by + 8; wy < state.groundY - 8; wy += gap) {
                        for (var wx = bx + 4; wx < bx + bld.w - 4; wx += gap) {
                            var lit = ((wx * 7 + wy * 13) % 5) > 1;
                            if (lit) {
                                var wc = ['rgba(0,255,255,0.3)', 'rgba(255,20,147,0.3)', 'rgba(191,0,255,0.25)', 'rgba(255,215,0,0.2)'];
                                ctx.fillStyle = wc[(wx + wy) % wc.length];
                                ctx.fillRect(wx, wy, winSize, winSize);
                            }
                        }
                    }
                }
            }
        }
    };

    Renderer.prototype._drawGround = function (ctx, groundY) {
        // Ground line
        var grd = ctx.createLinearGradient(0, groundY, 0, this.h);
        grd.addColorStop(0, '#1A003A');
        grd.addColorStop(1, COLORS.void);
        ctx.fillStyle = grd;
        ctx.fillRect(0, groundY, this.w, this.h - groundY);

        // Neon ground line
        ctx.strokeStyle = COLORS.cyan;
        ctx.shadowColor = COLORS.cyan;
        ctx.shadowBlur = 8;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(this.w, groundY);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Grid lines
        ctx.strokeStyle = 'rgba(0,255,255,0.08)';
        ctx.lineWidth = 1;
        var gridSpacing = 40;
        var offset = (this.bgOffset * 0.6) % gridSpacing;
        for (var gx = -offset; gx < this.w + gridSpacing; gx += gridSpacing) {
            ctx.beginPath();
            ctx.moveTo(gx, groundY + 2);
            ctx.lineTo(gx - 30, this.h);
            ctx.stroke();
        }
        for (var gy = groundY + 15; gy < this.h; gy += 20) {
            ctx.globalAlpha = 0.06;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(this.w, gy);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    };

    Renderer.prototype._drawPlayer = function (ctx, state) {
        var p = state.player;
        var cd = state.charData;
        if (!p || !cd) return;

        ctx.save();

        // Invincibility rainbow
        var glowCol = cd.accent;
        if (state.activePower) {
            if (state.activePower.effect === 'invincible') {
                glowCol = 'hsl(' + this.rainbowHue + ',100%,60%)';
            } else {
                glowCol = state.activePower.color;
            }
        }

        ctx.shadowColor = glowCol;
        ctx.shadowBlur = 12;

        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);

        if (p.sliding) {
            // Sliding pony — squashed, elongated
            ctx.fillStyle = cd.color;
            ctx.beginPath();
            ctx.ellipse(0, p.h * 0.2, p.w * 0.7, p.h * 0.35, 0, 0, Math.PI * 2);
            ctx.fill();
            // Head
            ctx.fillStyle = cd.color;
            ctx.beginPath();
            ctx.ellipse(p.w * 0.4, -p.h * 0.05, 7, 5, -0.3, 0, Math.PI * 2);
            ctx.fill();
        } else {
            // Body
            ctx.fillStyle = cd.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.w * 0.42, p.h * 0.28, 0, 0, Math.PI * 2);
            ctx.fill();

            // Neck + head
            ctx.beginPath();
            ctx.ellipse(p.w * 0.2, -p.h * 0.25, 8, 11, -0.3, 0, Math.PI * 2);
            ctx.fill();
            // Ear
            ctx.beginPath();
            ctx.moveTo(p.w * 0.18, -p.h * 0.37);
            ctx.lineTo(p.w * 0.25, -p.h * 0.48);
            ctx.lineTo(p.w * 0.3, -p.h * 0.35);
            ctx.closePath();
            ctx.fill();

            // Eye
            ctx.fillStyle = glowCol;
            ctx.beginPath();
            ctx.arc(p.w * 0.26, -p.h * 0.27, 2.5, 0, Math.PI * 2);
            ctx.fill();

            // Legs (animated)
            var legAnim = Math.sin(this.frameCount * 0.15) * 8;
            ctx.strokeStyle = cd.color;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            // Front legs
            ctx.beginPath();
            ctx.moveTo(p.w * 0.15, p.h * 0.1);
            ctx.lineTo(p.w * 0.15 + legAnim, p.h * 0.5);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p.w * 0.08, p.h * 0.1);
            ctx.lineTo(p.w * 0.08 - legAnim, p.h * 0.5);
            ctx.stroke();
            // Back legs
            ctx.beginPath();
            ctx.moveTo(-p.w * 0.15, p.h * 0.1);
            ctx.lineTo(-p.w * 0.15 - legAnim * 0.8, p.h * 0.5);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-p.w * 0.22, p.h * 0.1);
            ctx.lineTo(-p.w * 0.22 + legAnim * 0.8, p.h * 0.5);
            ctx.stroke();

            // Mane
            ctx.strokeStyle = cd.accent;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(p.w * 0.1, -p.h * 0.35);
            var maneWave = Math.sin(this.frameCount * 0.1) * 4;
            ctx.quadraticCurveTo(-p.w * 0.05 + maneWave, -p.h * 0.4, -p.w * 0.2, -p.h * 0.25 + maneWave);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(p.w * 0.05, -p.h * 0.33);
            ctx.quadraticCurveTo(-p.w * 0.1 - maneWave, -p.h * 0.35, -p.w * 0.25, -p.h * 0.18 - maneWave);
            ctx.stroke();

            // Tail
            ctx.beginPath();
            ctx.moveTo(-p.w * 0.35, -p.h * 0.05);
            ctx.quadraticCurveTo(-p.w * 0.55 + maneWave, -p.h * 0.15, -p.w * 0.5, p.h * 0.1 + maneWave);
            ctx.stroke();

            // Cyborg elements: circuit lines
            ctx.strokeStyle = glowCol;
            ctx.lineWidth = 1.5;
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            ctx.moveTo(p.w * 0.1, -p.h * 0.1);
            ctx.lineTo(p.w * 0.2, -p.h * 0.08);
            ctx.lineTo(p.w * 0.2, p.h * 0.05);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(-p.w * 0.05, -p.h * 0.05, 3, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
        }

        ctx.shadowBlur = 0;
        ctx.restore();
    };

    Renderer.prototype._updateTrail = function (player, state) {
        this.trailPoints.push({
            x: player.x,
            y: player.y + player.h / 2,
            age: 0
        });
        if (this.trailPoints.length > 15) this.trailPoints.shift();
        for (var i = 0; i < this.trailPoints.length; i++) {
            this.trailPoints[i].age++;
        }
    };

    Renderer.prototype._drawTrail = function (ctx, state) {
        if (this.trailPoints.length < 2) return;
        var cd = state.charData;
        for (var i = 1; i < this.trailPoints.length; i++) {
            var pt = this.trailPoints[i];
            var prev = this.trailPoints[i - 1];
            var alpha = (1 - pt.age / 15) * 0.4;
            if (alpha <= 0) continue;
            ctx.strokeStyle = cd.accent;
            ctx.globalAlpha = alpha;
            ctx.lineWidth = 3 * (1 - pt.age / 15);
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(pt.x, pt.y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    };

    Renderer.prototype._drawObstacles = function (ctx, state) {
        for (var i = 0; i < state.obstacles.length; i++) {
            var ob = state.obstacles[i];
            ctx.save();
            ctx.shadowColor = ob.color;
            ctx.shadowBlur = 10;
            ctx.fillStyle = ob.color;

            if (ob.type === 'drone') {
                // Drone shape
                ctx.beginPath();
                var dx = ob.x + ob.w / 2;
                var dy = ob.y + ob.h / 2;
                var hover = Math.sin(this.frameCount * 0.08 + ob.x) * 3;
                ctx.ellipse(dx, dy + hover, ob.w / 2, ob.h / 3, 0, 0, Math.PI * 2);
                ctx.fill();
                // Rotors
                ctx.strokeStyle = ob.color;
                ctx.lineWidth = 2;
                var rotorAngle = this.frameCount * 0.3;
                ctx.beginPath();
                ctx.moveTo(dx - 15, dy + hover - 6);
                ctx.lineTo(dx - 15 + Math.cos(rotorAngle) * 10, dy + hover - 8);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(dx + 15, dy + hover - 6);
                ctx.lineTo(dx + 15 + Math.cos(rotorAngle + Math.PI) * 10, dy + hover - 8);
                ctx.stroke();
                // Eye
                ctx.fillStyle = '#FF0000';
                ctx.beginPath();
                ctx.arc(dx + 5, dy + hover - 2, 3, 0, Math.PI * 2);
                ctx.fill();
            } else if (ob.type === 'wall') {
                // Firewall
                ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
                // Fire effect
                for (var f = 0; f < 4; f++) {
                    var fy = ob.y - 5 - f * 6;
                    var fx = ob.x + ob.w / 2 + Math.sin(this.frameCount * 0.1 + f * 2) * 6;
                    var fireAlpha = 0.5 - f * 0.1;
                    ctx.fillStyle = 'rgba(255,107,0,' + fireAlpha + ')';
                    ctx.beginPath();
                    ctx.arc(fx, fy, 5 - f, 0, Math.PI * 2);
                    ctx.fill();
                }
                // Circuitry
                ctx.strokeStyle = 'rgba(255,255,0,0.4)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(ob.x + 5, ob.y + 10);
                ctx.lineTo(ob.x + ob.w - 5, ob.y + 10);
                ctx.moveTo(ob.x + ob.w / 2, ob.y + 5);
                ctx.lineTo(ob.x + ob.w / 2, ob.y + ob.h - 5);
                ctx.stroke();
            } else {
                // Barrier
                ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
                // Warning stripes
                ctx.strokeStyle = 'rgba(255,255,0,0.5)';
                ctx.lineWidth = 2;
                for (var s = 0; s < ob.w; s += 12) {
                    ctx.beginPath();
                    ctx.moveTo(ob.x + s, ob.y);
                    ctx.lineTo(ob.x + s + 6, ob.y + ob.h);
                    ctx.stroke();
                }
            }
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    };

    Renderer.prototype._drawCollectibles = function (ctx, state) {
        for (var i = 0; i < state.collectibles.length; i++) {
            var c = state.collectibles[i];
            var bob = Math.sin(c.bobPhase) * 5;
            ctx.save();
            ctx.shadowColor = COLORS.cyan;
            ctx.shadowBlur = 12;
            ctx.fillStyle = COLORS.cyan;
            ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + bob);
            ctx.rotate(this.frameCount * 0.03);
            // Diamond shape
            ctx.beginPath();
            ctx.moveTo(0, -c.h / 2);
            ctx.lineTo(c.w / 2, 0);
            ctx.lineTo(0, c.h / 2);
            ctx.lineTo(-c.w / 2, 0);
            ctx.closePath();
            ctx.fill();
            // Inner glow
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.restore();
        }
    };

    Renderer.prototype._drawPowerup = function (ctx, pu) {
        var puData = window.NeonEscapeEngine.POWERUPS[pu.type];
        var bob = Math.sin(pu.bobPhase) * 8;
        ctx.save();
        ctx.shadowColor = puData.color;
        ctx.shadowBlur = 20;
        ctx.fillStyle = puData.color;
        ctx.translate(pu.x + pu.w / 2, pu.y + pu.h / 2 + bob);

        // Pulsing circle
        var pulse = 1 + Math.sin(this.frameCount * 0.08) * 0.15;
        ctx.beginPath();
        ctx.arc(0, 0, pu.w / 2 * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Icon
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 12px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var icons = ['⚡', '⚔', '✦'];
        ctx.fillText(icons[pu.type], 0, 0);
        ctx.shadowBlur = 0;
        ctx.restore();
    };

    Renderer.prototype._drawParticles = function (ctx, particles) {
        for (var i = 0; i < particles.length; i++) {
            var pt = particles[i];
            var alpha = pt.life / pt.maxLife;
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pt.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    };

    Renderer.prototype._drawPowerIndicator = function (ctx, state) {
        var ap = state.activePower;
        var barW = 120;
        var barH = 8;
        var bx = this.w / 2 - barW / 2;
        var by = 50;
        var pct = ap.timer / ap.maxTimer;

        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
        ctx.fillStyle = ap.color;
        ctx.fillRect(bx, by, barW * pct, barH);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '10px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ap.name, this.w / 2, by - 6);
    };

    Renderer.prototype._drawHUD = function (ctx, state) {
        ctx.save();
        ctx.shadowColor = COLORS.cyan;
        ctx.shadowBlur = 4;

        // Score
        ctx.fillStyle = COLORS.cyan;
        ctx.font = '20px Orbitron, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(String(state.score), 16, 32);

        // Fragments
        ctx.fillStyle = COLORS.gold;
        ctx.font = '14px Orbitron, sans-serif';
        ctx.fillText('◆ ' + state.fragments, 16, 54);

        // High score
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '12px Orbitron, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('HI ' + state.highScore, this.w - 16, 28);

        // Speed indicator
        var speedPct = Math.min(1, (state.speed - 0.35) / (0.85 - 0.35));
        ctx.fillStyle = speedPct > 0.7 ? COLORS.pink : speedPct > 0.4 ? COLORS.gold : COLORS.mint;
        ctx.font = '10px Orbitron, sans-serif';
        ctx.fillText('SPD ' + Math.floor(speedPct * 100) + '%', this.w - 16, 46);

        ctx.shadowBlur = 0;
        ctx.restore();
    };

    Renderer.prototype.drawMenu = function () {
        var ctx = this.ctx;
        ctx.fillStyle = COLORS.void;
        ctx.fillRect(0, 0, this.w, this.h);

        this._drawStars(ctx);

        // Scanlines
        if (this.scanlinePattern) {
            ctx.fillStyle = this.scanlinePattern;
            ctx.fillRect(0, 0, this.w, this.h);
        }
    };

    Renderer.prototype.drawGameOver = function (state) {
        // Dim overlay
        var ctx = this.ctx;
        ctx.fillStyle = 'rgba(10,0,16,0.75)';
        ctx.fillRect(0, 0, this.w, this.h);
    };

    Renderer.prototype.clearTrail = function () {
        this.trailPoints = [];
    };

    window.NeonEscapeRenderer = Renderer;
})();
