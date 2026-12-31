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
        const w = this.w, y = state.groundY;
        ctx.save();
        const sky = ctx.createLinearGradient(0,0,0,y);
        ['#090c2c','#301561','#902b86','#ff827e'].forEach((c,i)=>sky.addColorStop(i/3,c));
        ctx.fillStyle = sky;
        ctx.fillRect(0,0,w,y);
        this._drawStars(ctx);
        const r = Math.min(w*.16,y*.21), cx = w*.72, cy = y*.44;
        const halo = ctx.createRadialGradient(cx,cy,r,cx,cy,r*2);
        halo.addColorStop(0,'#ff648080');
        halo.addColorStop(1,'#ff488000');
        ctx.fillStyle = halo;
        ctx.fillRect(0,0,w,y);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx,cy,r,0,Math.PI*2);
        ctx.clip();
        const sun = ctx.createLinearGradient(0,cy-r,0,cy+r);
        sun.addColorStop(0,'#fff3ac');
        sun.addColorStop(1,'#ff4687');
        ctx.fillStyle = sun;
        for(let i=0;i<16;i++) ctx.fillRect(cx-r,cy-r+i*r/8,2*r,r/8-Math.max(0,i-6)*r/130);
        ctx.restore();
        this.bgLayers.forEach((layer,k)=>{
            const period = Math.ceil(w*1.2);
            const offset = this.bgOffset*layer.speed%period;
            const color = ['#642875','#341955','#100e30'][k];
            for(let tile=-offset;tile<w;tile+=period){
                for(const [i,b] of layer.buildings.entries()){
                    if(b.x>=period) break;
                    const x=Math.floor(tile+b.x), width=Math.min(period-b.x,b.w);
                    if(x+width<0 || x>w) continue;
                    const top=Math.floor(y-b.h*[1.75,.85,.45][k]);
                    ctx.fillStyle=color;
                    ctx.fillRect(x,top,width,y-top);
                    ctx.fillRect(x+width*.2,top-6,width*.55,7);
                    if(i%3===0){
                        ctx.fillRect(x+width*.4,top-26,2,24);
                        ctx.fillStyle='#ff77aa';
                        ctx.fillRect(x+width*.4,top-27,2,2);
                    }
                    ctx.fillStyle=['#fb90ad55','#ec5ac777','#657bfa77'][k];
                    ctx.fillRect(x,top,width,1);
                    ctx.fillRect(x,top,2,y-top);
                    ctx.fillStyle=i%2?'#45cbff55':'#ff82cf66';
                    for(let j=5;j<width-5;j+=8)
                        for(let t=6;t<y-top-4;t+=8)
                            if((j*7+t*13+i*31+j*t)%19<5) ctx.fillRect(x+j,top+t,4,2);
                }
            }
        });
        ctx.restore();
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

        ctx.shadowBlur = 0;
        ctx.scale(p.w/50,p.h/50);
        ctx.lineJoin='round';
        ctx.lineCap='round';
        const ink='#100e30', phase=this.frameCount*.23;
        function shape(d,fill,edge=ink,width=1.5){
            const path=new Path2D(d);
            ctx.fillStyle=fill;
            ctx.fill(path);
            if(edge){
                ctx.strokeStyle=edge;
                ctx.lineWidth=width;
                ctx.stroke(path);
            }
        }
        const shell=ctx.createLinearGradient(0,-19,0,9);
        shell.addColorStop(0,'#fff');
        shell.addColorStop(.34,cd.color);
        shell.addColorStop(.77,cd.color);
        shell.addColorStop(1,'#50408e');
        if(p.sliding) ctx.transform(1.09,0,.16,.85,0,4);
        function leg(x,angle,far){
            ctx.save();
            ctx.translate(x,4);
            ctx.rotate(angle);
            shape('M-5 -3 Q-6 4 -1 10 L-3 20 H5 L3 10 Q7 0 3 -3Z',far?'#544785':shell);
            shape('M-3 15 H4 L6 21 H-4Z',ink);
            shape('M-3 16 H4 V18 H-3Z',glowCol,null);
            ctx.restore();
        }
        const stride=p.sliding?1.2:p.grounded?Math.sin(phase)*.64:-.85;
        leg(-12,stride,true);
        leg(8,-stride,true);
        ctx.save();
        ctx.rotate(.13*Math.sin(phase));
        shape('M-14 -4 C-29 -19 -30 3 -47 -3 Q-39 4 -30 2 L-37 8 Q-28 10 -22 3 L-25 9 Q-16 6 -14 -4Z',cd.accent);
        shape('M-19 -4 Q-29 -8 -36 1 Q-26 -5 -19 -4','#ffffffac',null);
        ctx.restore();
        shape('M-19 5 Q-24 -10 -9 -8 Q4 -4 7 -17 L18 -12 L14 4 Q8 13 -8 8Z',shell);
        leg(-13,-stride,false);
        leg(9,stride,false);
        shape('M-14 -6 L4 -6 L1 5 L-9 5Z',ink);
        shape('M-9 -3 H1 L-1 0 H-6 L-8 3Z',glowCol,null);
        shape('M12 -18 Q1 -29 -10 -17 L-20 -16 L-12 -13 L-21 -9 Q-10 -6 1 -13 L-6 -7 Q8 -8 12 -18Z',cd.accent);
        shape('M-12 -15 Q-1 -23 6 -19 Q1 -20 -12 -15','#fff',null);
        shape('M7 -9 L5 -25 L13 -20 Q22 -21 22 -13 L28 -8 Q29 -2 21 -2 L13 -5Z',shell);
        shape('M8 -14 L22 -16 L21 -9 L13 -8Z',ink);
        ctx.shadowColor=glowCol;
        ctx.shadowBlur=5;
        shape('M13 -13 L21 -14 L18 -11 H14Z',glowCol,null);
        ctx.shadowBlur=0;
        shape('M4 -20 Q16 -28 23 -19 L15 -20 L8 -15Z',cd.accent);
        shape('M4 -13 L8 -16 L12 -13 V-9 L8 -6 L4 -9Z',glowCol);
        shape('M6 -12 H10 V-9 H6Z','#fff',null);
        // Character-specific hardware, drawn in the pony's local coordinates.
        function cable(d,color,width=1.4){
            ctx.strokeStyle=color;
            ctx.lineWidth=width;
            ctx.stroke(new Path2D(d));
        }
        function lens(x,y,r,color){
            ctx.beginPath();
            ctx.arc(x,y,r,0,Math.PI*2);
            ctx.fillStyle=color;
            ctx.fill();
            ctx.strokeStyle=ink;
            ctx.lineWidth=1.3;
            ctx.stroke();
            ctx.fillStyle='#fff';
            ctx.fillRect(x-r*.45,y-r*.55,r*.6,r*.55);
        }
        const gold='#ffc464', steel='#aac6e6';
        switch(cd.name){
            case 'Taylor':
                shape('M-18 -7 L-9 -14 H-2 L-6 -6Z',steel);
                cable('M-15 -8 L-9 -11 H-5',gold,2);
                shape('M7 -18 L13 -22 L23 -19 L17 -17Z',gold);
                lens(17,-12,3.6,gold);
                break;
            case 'Bluebell':
                cable('M-13 -5 Q-14 -36 5 -33',steel);
                lens(5,-33,2.7,'#8bffff');
                shape('M-18 -6 H-10 V4 H-18Z','#273454');
                cable('M-16 -4 V1',glowCol,2);
                break;
            case 'Clover':
                shape('M6 -19 Q18 -26 23 -16 L22 -8 L12 -6 L6 -11Z','#261b34');
                cable('M9 -18 Q4 -31 -6 -20','#272137',4);
                lens(18,-13,4,'#ff2525');
                lens(7,-20,3,'#ee85ff');
                lens(-13,-2,3,'#baff55');
                break;
            case 'Peggy':
            case 'Acorn':
            case 'Twinkle': {
                const twinkle=cd.name==='Twinkle', acorn=cd.name==='Acorn';
                const colors=twinkle?['#ff9544','#57eaff','#fff3a1']:acorn?[gold,'#ff8852']:['#fff5d5','#ffb787'];
                for(let i=0;i<8;i++){
                    const x=-21+i*5, y=-33+Math.abs(i-4)*2+Math.sin(phase+i);
                    cable('M10 -19 Q'+(x+7)+' -32 '+x+' '+y,colors[i%colors.length],1.5);
                }
                for(let i=0;i<3;i++) cable('M4 '+(-7+i*3)+' l8 2','#242138',2);
                lens(17,-12,twinkle?5:4,twinkle?steel:gold);
                if(twinkle){
                    lens(-13,-2,4,steel);
                    cable('M-14 0 Q-34 18 -35 -4',steel);
                } else if(acorn){
                    shape('M-17 -5 L-12 -8 L-8 -4 L-13 2Z',gold);
                } else {
                    lens(-14,-3,2.6,'#ffeafa');
                }
                break;
            }
        }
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
            ctx.scale(c.w/20,c.h/20);
            ctx.fillStyle='#bfffff';
            ctx.fill(new Path2D('M0 -10 L9 -2 L0 10 L-9 -2Z'));
            ctx.shadowBlur=0;
            ctx.fillStyle='#008cec';
            ctx.fill(new Path2D('M-9 -2 H9 L0 10Z'));
            ctx.fillStyle='#19ffff';
            ctx.fill(new Path2D('M0 -10 L4 -2 L0 10 L-4 -2Z'));
            ctx.fillStyle='white';
            ctx.fill(new Path2D('M0 -10 L-4 -2 H-9Z'));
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
