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
        if (state.impact) this._drawImpact(ctx, state.impact);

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
        // Extend the hooves on descent so the feet meet the landing plane.
        const airborneStride = p.vy > 0 ? -0.12 : -0.85;
        const stride = p.sliding ? 1.2 : p.grounded ? Math.sin(phase)*.64 : airborneStride;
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

    // Enemy art is drawn in hitbox coordinates. Cache the static silhouettes.
    const paths = new Map();
    function paint(ctx, d, color, edge, width = 1.5) {
        if (!paths.has(d)) paths.set(d, new Path2D(d));
        const path = paths.get(d);
        ctx.fillStyle = color;
        ctx.fill(path);
        if (edge) {
            ctx.lineWidth = width;
            ctx.strokeStyle = edge;
            ctx.stroke(path);
        }
    }

    function drawBusinessman(ctx, phase) {
        const ink = '#090821', rim = '#9dbaff', skin = '#ffa571';
        const suit = '#343063', tie = '#ff2558';
        const step = Math.sin(phase);
        ctx.lineJoin = 'round';
        ctx.fillStyle = '#0e052ab0';
        ctx.beginPath();
        ctx.ellipse(23,65,24,4,0,0,2*Math.PI);
        ctx.fill();
        // Walking shoes and the crease down each trouser leg.
        for (const side of [-1,1]) {
            ctx.save();
            ctx.translate(22 + side*5, 45);
            ctx.rotate(side * step * .49);
            paint(ctx,'M-5 -3 H5 L4 18 H-4Z',side === 1 ? suit : '#222141',ink);
            paint(ctx,'M-4 1 L-1 4 L-3 15Z',rim);
            paint(ctx,'M-4 14 L4 15 L5 20 H-10 Q-11 16 -4 14Z',ink,rim,1);
            ctx.restore();
        }
        // The head stays on the collision plane while the suit moves.
        ctx.save();
        ctx.translate(0,Math.abs(step)*1.5);
        paint(ctx,'M11 26 Q5 26 2 38 L8 41 L15 33Z',suit,rim);
        paint(ctx,'M3 36 Q-1 39 3 43 L9 42 L9 37Z',skin,ink);
        paint(ctx,'M9 48 L11 26 L18 22 L30 22 L37 28 L35 48 L23 45 L19 49Z',suit,rim);
        paint(ctx,'M12 26 L31 26 L20 43Z','#fff4ee');
        paint(ctx,'M10 25 L17 27 L20 43 L10 33 L14 32Z','#797cca',ink,1);
        paint(ctx,'M32 24 L23 26 L19 44 L32 33 L27 31Z','#595caa',ink,1);
        paint(ctx,'M15 26 H23 L20 31 L22 38 L18 43 L15 37 L18 31Z',tie,ink,1);
        // Bent sleeve and swinging briefcase.
        paint(ctx,'M32 26 Q42 25 41 40 L33 41 L29 32Z',suit,rim);
        ctx.save();
        ctx.translate(37,39);
        ctx.rotate(-step*.24);
        paint(ctx,'M-5 0 H5 V6 H-5Z',ink,'#ffd470');
        paint(ctx,'M-4 -3 H4 V2 L0 4 L-4 2Z',skin,ink);
        paint(ctx,'M-10 5 H10 V19 H-10Z','#46243d','#ffbf73');
        paint(ctx,'M-10 5 H10 L8 11 H-8Z','#935058',ink,1);
        ctx.fillStyle = '#ffe976';
        ctx.fillRect(-2,9,4,4);
        ctx.restore();
        ctx.restore();
        // Oversized mirrored shades, swept hair, scowl and earpiece.
        paint(ctx,'M9 7 L31 5 L32 21 L25 27 L11 25 L7 19Z',skin,ink);
        paint(ctx,'M10 14 L23 17 L18 24 L11 23 L8 19Z','#ffcf98');
        paint(ctx,'M7 12 Q2 9 5 3 L11 5 Q20 -3 33 3 L38 1 L35 7 Q41 13 32 22 L28 20 L26 10 L15 12Z','#1d1841','#ff85b3');
        paint(ctx,'M8 7 Q22 -1 32 5 Q23 3 17 8Z','#a6abf4');
        paint(ctx,'M6 12 L15 14 L29 11 L27 17 L18 20 L15 16 L13 19 L7 18Z',ink,ink);
        paint(ctx,'M7 13 L14 15 L8 16Z M17 15 L27 12 L22 16Z','#7fffff');
        paint(ctx,'M11 23 L16 20 L21 23 L16 22Z',ink);
        paint(ctx,'M29 14 H34 V20 L30 22Z',tie,ink);
    }

    function drawDrone(ctx, phase) {
        const ink = '#080721', rim = '#65efff';
        ctx.lineJoin = 'round';
        // Counter-rotating turbines and ion exhaust.
        for (const side of [-1,1]) {
            ctx.save();
            ctx.translate(34 + 22*side, 0);
            const blade = 4 + 9*Math.abs(Math.sin(phase*3 + side));
            ctx.fillStyle = '#70dcff60';
            ctx.fillRect(-13,1,26,3);
            ctx.fillStyle = '#f6ffff';
            ctx.fillRect(-blade,1,2*blade,2);
            paint(ctx,'M-2 1 H2 V9 H-2Z','#82b7ff',ink,1);
            paint(ctx,'M-9 7 H9 L7 20 L4 23 H-4 L-7 20Z','#493596',rim);
            paint(ctx,'M-9 8 H9 L6 12 H-6Z','#d7faff');
            paint(ctx,'M-6 16 H6 L4 22 H-4Z',ink);
            ctx.translate(0,22);
            ctx.scale(1,.84 + .23*Math.sin(phase*2 + side));
            paint(ctx,'M-4 0 H4 L0 11Z','#00d9ff');
            paint(ctx,'M-2 0 H2 L0 7Z','#fff');
            ctx.restore();
        }
        paint(ctx,'M10 13 L25 6 H43 L58 13 L53 24 L43 26 L40 33 H28 L25 26 L15 24Z','#5244a7',rim);
        paint(ctx,'M13 13 L26 6 H42 L54 13 L42 11 H25Z','#ececff');
        paint(ctx,'M15 16 H53 L49 22 L39 26 H27 L19 22Z',ink);
        paint(ctx,'M27 9 H38 L44 16 L41 25 L34 30 L25 27 L21 18Z','#1c1045','#a08aff');
        ctx.save();
        ctx.translate(32 + 1.5*Math.sin(phase*.45),19);
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#ff004d';
        for (const [radius,color] of [[7,'#ff104f'],[4,'#ff9a24'],[2,'white']]) {
            ctx.beginPath();
            ctx.arc(0,0,radius,0,Math.PI*2);
            ctx.fillStyle = color;
            ctx.fill();
        }
        ctx.restore();
    }

    Renderer.prototype._drawObstacles = function (ctx, state) {
        for (const ob of state.obstacles) {
            ctx.save();
            ctx.translate(ob.x,ob.y);
            const phase = state.distance * .032;
            if (ob.type === 'drone') drawDrone(ctx,phase);
            else drawBusinessman(ctx,phase);
            ctx.restore();
        }
    };

    Renderer.prototype._drawImpact = function (ctx, hit) {
        const t = hit.age / 600;
        ctx.save();
        ctx.translate(hit.x,hit.y);
        ctx.globalAlpha = Math.min(1,(1-t)*3);
        if (t < .36) {
            ctx.strokeStyle = '#fffebb';
            ctx.lineWidth = 4*(1-t/.36);
            ctx.beginPath();
            ctx.ellipse(0,0,12+t*110,4+t*38,0,0,Math.PI*2);
            ctx.stroke();
        }
        // Paperwork scatters from a briefcase, metal shards from a drone.
        for (let i=0; i<8; i++) {
            ctx.save();
            const direction = i%2 ? 1 : -1;
            ctx.translate(direction*(7+t*(50+i*8)), t*(110*t-50-(i%4)*32));
            ctx.rotate(direction*(i+9*t));
            if (hit.type === 'businessman') {
                ctx.fillStyle = '#fff8dc';
                ctx.fillRect(-4,-5,8,10);
                ctx.fillStyle = '#6a4375';
                ctx.fillRect(-3,-3,6,1);
                ctx.fillRect(-3,0,4,1);
            } else {
                paint(ctx,'M-5 -2 L4 -4 L1 5Z',hit.color,'#fff',1);
            }
            ctx.restore();
        }
        ctx.font = '900 18px monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#140928';
        ctx.lineWidth = 4;
        ctx.fillStyle = '#fff578';
        const label = '+' + hit.points;
        ctx.strokeText(label,45,-22-42*t);
        ctx.fillText(label,45,-22-42*t);
        ctx.restore();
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
