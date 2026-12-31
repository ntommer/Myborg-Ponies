// Run with node --test tests/stomp.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = {window: {}, localStorage: { getItem: () => 0, setItem() {} }};
vm.runInNewContext(fs.readFileSync(require.resolve('../game/engine.js'), 'utf8'), context);
const Engine = context.window.NeonEscapeEngine;

function run(id = 'taylor') {
    const e = new Engine({ width: 800, height: 500 });
    e.selectCharacter(id);
    e.start();
    e.nextFragmentIn = e.nextObstacleIn = Infinity;
    return e;
}

function place(e, type, dx = 0) {
    const ob = { ...Engine.OBSTACLE_TYPES[type], type };
    ob.x = e.player.x + (e.player.w - ob.w) / 2 + dx;
    ob.y = e.groundY - ob.h - (type === 'drone' ? 32 : 0);
    e.obstacles.push(ob);
    return ob;
}

for (const type of ['businessman', 'drone']) {
    test('all six ponies can jump and land on a ' + type, () => {
        for (const id of Object.keys(Engine.CHARACTERS)) {
            for (const dt of [8, 16, 33, 50]) {
                const e = run(id);
                const p = e.player;
                const v = .58 * e.charData.jumpMod;
                const fallTime = (v + Math.sqrt(v*v - 2*.0012*66)) / .0012;
                place(e, type, e.speed*fallTime + .000015*fallTime*fallTime);
                e.jump();
                e.releaseJump();
                for (let ms=0; ms<1250 && !e.stomps; ms+=dt) e.update(dt);
                assert.equal(e.stomps, 1, id + ' frame ' + dt);
                assert.equal(e.obstacles.length, 0);
                assert.equal(e.impact.type, type);
                assert.ok(!p.grounded && p.vy < 0);
                e.update(900);
                assert.ok(p.grounded);
                assert.equal(e.impact, null);
                assert.equal(e.score, Math.floor(e.distance * .05) + 25);
                e.start();
                assert.equal(e.stomps, 0);
                assert.equal(e.bonus, 0);
            }
        }
    });

    test(type + ' side and rising hits remain lethal', () => {
        for (const jumping of [false, true]) {
            const e = run();
            place(e, type, 18);
            if (jumping) e.jump();
            e.update(16);
            assert.equal(e.state, 'gameover');
            assert.equal(e.stomps, 0);
        }
    });
}

test('an early dive lands on a drone at high speed', () => {
    const e = run();
    e.speed = .85;
    place(e, 'drone', 310);
    e.jump();
    e.update(280);
    e.slide();
    e.update(120);
    assert.equal(e.stomps, 1);
});

test('late side entry after passing the roof is not a stomp', () => {
    const e = run();
    const ob = place(e, 'businessman', 32);
    e.speed = .85;
    Object.assign(e.player, {y: ob.y - e.player.h - 1, grounded:false, vy:.7});
    e.update(50);
    assert.equal(e.state, 'gameover');
    assert.equal(e.stomps, 0);
});

test('slide clears a drone but not a businessman', () => {
    const e = run();
    e.slide();
    place(e, 'drone', 70);
    e.update(400);
    assert.equal(e.state, 'playing');
    assert.equal(e.stomps, 0);
    place(e, 'businessman');
    e.update(16);
    assert.equal(e.state, 'gameover');
});

test('powers still protect on side contact and slow motion allows stomps', () => {
    for (const effect of ['destroy','invincible','slowmo']) {
        const e = run();
        e.activePower = {effect, timer: 200};
        const ob = place(e, 'businessman');
        if (effect === 'slowmo') {
            Object.assign(e.player, {y:ob.y-e.player.h-4, grounded:false, vy:.6});
        }
        e.update(48);
        assert.equal(e.state, 'playing');
        assert.equal(e.obstacles.length, 0);
        assert.equal(e.stomps, effect === 'slowmo' ? 1 : 0);
        assert.equal(e.bonus, effect === 'invincible' ? 0 : 25);
    }
});

test('rebound grants exactly one midair jump to clear a close pair', () => {
    const e = run();
    const ob = place(e, 'businessman');
    place(e, 'drone', 215);
    Object.assign(e.player, {y:ob.y-e.player.h-3, grounded:false, vy:.6});
    e.update(320);
    assert.equal(e.stomps, 1);
    assert.ok(e.player.rebound);
    e.jump();
    assert.ok(e.player.vy < 0);
    e.update(90);
    const vy = e.player.vy;
    e.jump();
    assert.equal(e.player.vy, vy);
    e.update(950);
    assert.equal(e.state, 'playing');
    assert.ok(e.player.grounded);
    assert.ok(!e.player.rebound);
});
