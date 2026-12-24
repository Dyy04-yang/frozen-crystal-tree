/**
 * 电影级开场导演状态机 + Live Code 终端实时同步驱动器
 *
 * 三套主题专属开场剧本：
 *   - sakura  : 樱花粉诗 `noel.js` 逐行代码同步驱动（礼盒开启→螺旋升空→银河散开→光柱聚合→逐层编织松树→丝带缠绕→爱心点亮→手写祝福信）
 *   - crystal : 冰晶雪花召唤演出（发光雪花弧线俯冲→水波星环圆盘→螺旋攀升→冰晶爆发定型→花体 Merry Christmas）
 *   - emerald : 翡翠星环速启演出（金芒螺旋点亮翡翠树→红金双丝带缠绕→星芒金星绽放→进入 6 手势星环交互）
 */
import * as THREE from 'three';
import { CONFIG, STATE, getTheme, getEffectiveEffects } from './config.js';
import { resetIntroTrail } from './tree.js';
import { triggerSnowBurst } from './snow.js';
import { playChime } from './audio.js';

const CODE_SCRIPTS = {
    sakura: [
        { t: 0.0, line: '// 平安夜 · 代码点亮圣诞树' },
        { t: 0.3, line: 'const tree = new Pine();' },
        { t: 0.65, line: 'const light = gift.open();' },
        { t: 1.55, line: 'await light.spiral();' },
        { t: 3.1, line: 'const dust = light.scatter();' },
        { t: 4.65, line: 'await dust.gather();' },
        { t: 5.75, line: '' },
        { t: 5.8, line: 'tree.formFrom(dust);' },
        { t: 8.1, line: '' },
        { t: 8.15, line: 'await dust.trace(ribbon);' },
        { t: 9.4, line: 'tree.tip = heart(dust);' },
        { t: 10.25, line: 'write("Merry Christmas");' },
    ],
    crystal: [
        { t: 0.0, line: '// Frozen Crystal Tree · 冰晶花开场' },
        { t: 0.55, line: 'const flake = snow.summon();' },
        { t: 1.35, line: 'await flake.ripple(iceRing);' },
        { t: 2.3, line: 'await flake.spiralUp();' },
        { t: 4.75, line: 'await tree.crystallize(30000);' },
        { t: 5.65, line: 'await helix.ignite();' },
        { t: 6.15, line: 'await write("Merry Christmas");' },
        { t: 9.0, line: '// 愿每一粒星尘，都替你抵达想念的人。' },
    ],
    emerald: [
        { t: 0.0, line: '// 奇幻圣诞 · 星环启幕' },
        { t: 0.4, line: 'const tree = new EmeraldPine();' },
        { t: 1.1, line: 'await tree.illuminate();' },
        { t: 2.3, line: 'await ribbons.wrap(["金辉", "绯红"]);' },
        { t: 3.3, line: 'tree.tip = star.ignite();' },
        { t: 3.9, line: 'gestures.enable(6); // 手势就绪' },
    ],
};

let activeStyle = 'emerald';
let elapsed = 0;
let triggeredEvents = new Set();
let onStageChangeCb = null;
let onCodeUpdateCb = null;
let onIntroCompleteCb = null;

export function setDirectorCallbacks({ onStageChange, onCodeUpdate, onIntroComplete } = {}) {
    onStageChangeCb = onStageChange || null;
    onCodeUpdateCb = onCodeUpdate || null;
    onIntroCompleteCb = onIntroComplete || null;
}

export function startDirectorIntro(styleOverride = null) {
    const fx = getEffectiveEffects();
    activeStyle = styleOverride || fx.introStyle || 'emerald';
    elapsed = 0;
    triggeredEvents.clear();
    resetIntroTrail();

    STATE.introRunning = true;
    STATE.mode = 'TREE';
    STATE.targetExpansion = 0;
    STATE.expansion = 0;
    STATE.turboSpin = false;

    const d = STATE.director;
    d.stage = 'START';
    d.buildProgress = 0;
    d.scatterMix = 0;
    d.gatherMix = 0;
    d.ribbonProgress = 0;
    d.topperScale = 0;
    d.treeOpacity = 0;
    d.rippleProgress = 0;
    d.giftCenterScale = 0;
    d.giftLidOpen = 0;
    d.flareIntensity = 0;
    d.orbVisible = false;
    d.orbPos = { x: 0, y: 0, z: 0 };
    d.letterVisible = false;
    d.crownProgress = 0;
    d.crownOpacity = 0;
    d.titleProgress = 0;
    d.buildFromTop = 0;
    d.rippleX = 0;
    d.rippleZ = 0;
    d.rippleY = 0;

    if (onCodeUpdateCb) onCodeUpdateCb([], 0);
    if (onStageChangeCb) onStageChangeCb('INTRO_START', activeStyle);
}

/** 跳过开场直接进入完整定型态（比如 ?intro=0 或用户点击跳过） */
export function finishDirectorImmediately() {
    activeStyle = getEffectiveEffects().introStyle || 'emerald';
    STATE.introRunning = false;
    const d = STATE.director;
    d.stage = 'DONE';
    d.buildProgress = 1;
    d.scatterMix = 0;
    d.gatherMix = 0;
    d.ribbonProgress = 1;
    d.topperScale = 1;
    d.treeOpacity = 1;
    d.rippleProgress = 0;
    d.giftCenterScale = 0;
    d.giftLidOpen = 0;
    d.flareIntensity = 0;
    d.orbVisible = false;
    d.letterVisible = getTheme().defaultShowLetter;
    d.crownProgress = 0;
    d.crownOpacity = 0;
    d.titleProgress = 1;
    d.buildFromTop = 0;
    d.rippleX = 0;
    d.rippleZ = 0;
    d.rippleY = 0;

    const script = CODE_SCRIPTS[activeStyle] || CODE_SCRIPTS.sakura;
    if (onCodeUpdateCb) {
        onCodeUpdateCb(
            script.map((s) => s.line),
            script.length - 1
        );
    }
    if (onIntroCompleteCb) onIntroCompleteCb(activeStyle);
}

function fireOnce(key, fn) {
    if (triggeredEvents.has(key)) return;
    triggeredEvents.add(key);
    fn();
}

function clamp01(v) {
    return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutCubic(t) {
    const x = clamp01(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function updateDirector(dt) {
    if (!STATE.introRunning) return;

    elapsed += dt;
    updateCodeDisplay();

    if (activeStyle === 'sakura') {
        updateSakuraIntro(elapsed);
    } else if (activeStyle === 'crystal') {
        updateCrystalIntro(elapsed);
    } else {
        updateEmeraldIntro(elapsed);
    }
}

function updateCodeDisplay() {
    if (!onCodeUpdateCb) return;
    const script = CODE_SCRIPTS[activeStyle] || CODE_SCRIPTS.sakura;
    const lines = [];
    let activeIdx = -1;

    for (let i = 0; i < script.length; i++) {
        const entry = script[i];
        if (elapsed >= entry.t) {
            const nextT = i + 1 < script.length ? script[i + 1].t : entry.t + 0.9;
            const span = Math.max(0.28, Math.min(0.85, nextT - entry.t));
            const prog = clamp01((elapsed - entry.t) / span);
            const chars = Math.ceil(entry.line.length * prog);
            lines.push(entry.line.slice(0, chars));
            activeIdx = i;
        }
    }
    onCodeUpdateCb(lines, activeIdx);
}

/* ============================================================================
 * 剧本 1：樱花粉诗代码同步演出 (11.2s)
 * ========================================================================== */

function updateSakuraIntro(t) {
    const d = STATE.director;
    const H = CONFIG.tree.height;
    const R = CONFIG.tree.radius;

    // Stage 1 (0.0 - 1.5s): 粉色礼盒浮现 + 开盖 + 横向光晕
    if (t < 1.55) {
        d.stage = 'GIFT_OPEN';
        d.giftCenterScale = easeOutCubic(t / 0.65);
        d.giftLidOpen = t > 0.75 ? easeOutCubic((t - 0.75) / 0.65) : 0;
        d.flareIntensity = Math.sin(clamp01(t / 1.55) * Math.PI) * 0.92;
        d.orbPos = { x: 0, y: -1.0, z: 0 };
        d.treeOpacity = 0;
        fireOnce('gift', () => playChime('sparkle'));
        return;
    }

    // Stage 2 (1.55 - 3.1s): 礼盒化作光球，拖尾螺旋攀升
    if (t < 3.1) {
        d.stage = 'SPIRAL';
        const p = clamp01((t - 1.55) / 1.55);
        d.giftCenterScale = Math.max(0, 1 - p * 4.5);
        d.orbVisible = true;
        const turns = 2.6;
        const angle = p * turns * Math.PI * 2;
        const rad = THREE.MathUtils.lerp(R * 1.15, 0.5, easeInOutCubic(p));
        const y = THREE.MathUtils.lerp(-H * 0.45, H * 0.52, easeInOutCubic(p));
        d.orbPos = { x: Math.cos(angle) * rad, y, z: Math.sin(angle) * rad };
        d.flareIntensity = 0.65;
        d.treeOpacity = 0;
        fireOnce('spiral', () => playChime('expand'));
        return;
    }

    // Stage 3 (3.1 - 4.65s): 炸裂成水平旋转粉色星尘银河盘
    if (t < 4.65) {
        d.stage = 'SCATTER';
        const p = clamp01((t - 3.1) / 1.55);
        d.orbVisible = p < 0.25;
        d.flareIntensity = Math.max(0, 1 - p * 2.4) * 0.85;
        d.treeOpacity = easeOutCubic(p / 0.35);
        d.scatterMix = 1.0;
        d.gatherMix = 0.0;
        d.buildProgress = 0.0;
        d.rippleProgress = p;
        fireOnce('scatter', () => playChime('bloom'));
        return;
    }

    // Stage 4 (4.65 - 5.8s): 星尘向中心收束成高能粉雾光柱
    if (t < 5.8) {
        d.stage = 'GATHER';
        const p = easeInOutCubic((t - 4.65) / 1.15);
        d.orbVisible = false;
        d.treeOpacity = 1.0;
        d.scatterMix = 1.0 - p;
        d.gatherMix = p;
        d.rippleProgress = 0;
        d.flareIntensity = p * 0.55;
        d.orbPos = { x: 0, y: 0, z: 0 };
        fireOnce('gather', () => playChime('compact'));
        return;
    }

    // Stage 5 (5.8 - 8.15s): 自底向上逐层编织蓬松粉白松树
    if (t < 8.15) {
        d.stage = 'FORM_TREE';
        const p = clamp01((t - 5.8) / 2.35);
        d.treeOpacity = 1.0;
        d.scatterMix = 0.0;
        d.gatherMix = Math.max(0, 1 - p * 3.2);
        d.buildProgress = easeOutCubic(p);
        d.flareIntensity = Math.max(0, 0.55 * (1 - p * 2));
        return;
    }

    // Stage 6 (8.15 - 9.4s): 粉色螺旋光带自底向上缠绕整棵树
    if (t < 9.4) {
        d.stage = 'TRACE_RIBBON';
        const p = easeInOutCubic((t - 8.15) / 1.25);
        d.treeOpacity = 1.0;
        d.buildProgress = 1.0;
        d.gatherMix = 0.0;
        d.ribbonProgress = p;
        fireOnce('ribbon', () => playChime('sparkle'));
        return;
    }

    // Stage 7 (9.4 - 10.3s): 树顶粒子 3D 爱心点亮绽放
    if (t < 10.3) {
        d.stage = 'TOPPER';
        const p = easeOutCubic((t - 9.4) / 0.9);
        d.ribbonProgress = 1.0;
        d.topperScale = p;
        d.flareIntensity = Math.sin(p * Math.PI) * 0.9;
        d.orbPos = { x: 0, y: H * 0.5 + 1.35, z: 0 };
        fireOnce('topper', () => {
            playChime('bloom');
            triggerSnowBurst();
        });
        return;
    }

    // Stage 8 (10.3 - 11.4s): 书写 Merry Christmas 与定制祝福信
    d.stage = 'WRITE';
    d.topperScale = 1.0;
    d.flareIntensity = 0;
    d.letterVisible = true;
    fireOnce('letter', () => {
        if (onStageChangeCb) onStageChangeCb('SHOW_LETTER', activeStyle);
    });

    if (t >= 11.4) {
        STATE.introRunning = false;
        d.stage = 'DONE';
        if (onIntroCompleteCb) onIntroCompleteCb(activeStyle);
    }
}

/* ============================================================================
 * 剧本 2：冰晶花开场 — 12.35s 逐帧对齐参考视频
 *   0.00–2.30s  雪花自右上划弧、绕行，冰面星环在两侧依次绽开
 *   2.30–4.75s  雪花拖着星尘螺旋攀升，留下多层流线轨迹
 *   4.75–5.72s  顶部星尘花冠迸发，30,000 粒冰晶自树尖向下编织成树
 *   5.72–6.15s  花冠散作飞雪，冰蓝丝带绕树点亮
 *   6.15–8.70s  手写体 Merry Christmas 自左向右书写
 *   8.70–12.35s 圣诞树静静呼吸、旋转，整段演出在视频等长时长收束
 * ========================================================================== */

const CRYSTAL_ORB_KEYS = [
    { t: 0.0, x: -14.5, y: 3.0, z: 4.0 },
    { t: 0.25, x: -11.0, y: 8.5, z: 3.0 },
    { t: 0.5, x: -1.5, y: 9.6, z: 2.0 },
    { t: 0.75, x: 7.6, y: 4.35, z: 1.0 },
    { t: 1.05, x: 8.7, y: 0.7, z: 6.5 },
    { t: 1.25, x: 7.7, y: -0.8, z: 7.5 },
    { t: 1.5, x: 9.3, y: -3.8, z: 6.0 },
    { t: 1.75, x: 10.9, y: -5.9, z: 4.2 },
    { t: 2.0, x: 6.2, y: -8.9, z: 2.0 },
    { t: 2.25, x: 0.0, y: -10.7, z: 0.5 },
    { t: 2.5, x: -3.8, y: -9.4, z: 1.5 },
    { t: 2.75, x: -5.8, y: -3.8, z: 5.0 },
    { t: 3.0, x: -2.0, y: -5.0, z: 8.0 },
    { t: 3.25, x: 1.2, y: -4.0, z: 8.5 },
    { t: 3.5, x: 4.8, y: -1.3, z: 6.0 },
    { t: 3.75, x: 4.2, y: 1.5, z: 3.0 },
    { t: 4.0, x: 0.5, y: 4.7, z: 1.5 },
    { t: 4.25, x: -3.0, y: 8.2, z: 1.5 },
    { t: 4.5, x: 1.2, y: 12.4, z: 1.8 },
    { t: 4.75, x: 0.0, y: 14.35, z: 0.0 },
];

function sampleCrystalOrb(t) {
    const keys = CRYSTAL_ORB_KEYS;
    if (t <= keys[0].t) return { x: keys[0].x, y: keys[0].y, z: keys[0].z };
    const last = keys[keys.length - 1];
    if (t >= last.t) return { x: last.x, y: last.y, z: last.z };
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const p0 = keys[Math.max(0, i - 1)];
    const p1 = keys[i];
    const p2 = keys[i + 1];
    const p3 = keys[Math.min(keys.length - 1, i + 2)];
    const u = (t - p1.t) / (p2.t - p1.t);
    const catmull = (a, b, c, d) =>
        0.5 *
        (2 * b +
            (-a + c) * u +
            (2 * a - 5 * b + 4 * c - d) * u * u +
            (-a + 3 * b - 3 * c + d) * u * u * u);
    return {
        x: catmull(p0.x, p1.x, p2.x, p3.x),
        y: catmull(p0.y, p1.y, p2.y, p3.y),
        z: catmull(p0.z, p1.z, p2.z, p3.z),
    };
}

function updateCrystalIntro(t) {
    const d = STATE.director;
    const topY = CONFIG.tree.height * 0.5 + 1.35;
    d.crownProgress = 0;
    d.crownOpacity = 0;
    d.titleProgress = 0;
    d.buildFromTop = 1;
    d.rippleProgress = 0;
    d.rippleX = 0;
    d.rippleY = 0;
    d.rippleZ = 0;
    d.flareIntensity = 0;
    d.orbPos = { x: 0, y: topY, z: 0 };
    d.topperScale = 0;
    d.treeOpacity = 0;
    d.buildProgress = 0;
    d.ribbonProgress = 0;

    // 1) 星环召唤：右上角登场，向左划出第一道拱弧
    if (t < 2.3) {
        d.stage = 'SNOW_SWOOP';
        d.orbVisible = true;
        d.orbPos = sampleCrystalOrb(t);
        if (t >= 0.55 && t < 1.4) {
            const rp = clamp01((t - 0.55) / 0.85);
            d.rippleProgress = rp;
            d.rippleX = -5.2 - 18.5 * easeOutCubic(clamp01((t - 0.55) / 0.68));
            d.rippleY = 6.6 * (1 - easeInOutCubic(rp));
            fireOnce('ripple', () => playChime('sparkle'));
        } else if (t >= 1.43) {
            const rp = clamp01((t - 1.43) / 0.88);
            d.rippleProgress = rp;
            d.rippleX = 12.2 + 0.9 * rp;
            d.rippleY = 4.0 * (1 - rp);
            fireOnce('ripple2', () => playChime('sparkle'));
        }
        return;
    }

    // 2) 雪花的星尘轨迹沿树形螺旋盘旋而上
    if (t < 4.75) {
        d.stage = 'CRYSTAL_SPIRAL';
        d.orbVisible = true;
        d.orbPos = sampleCrystalOrb(t);
        if (t < 2.4) {
            const rp = clamp01((t - 2.28) / 0.32);
            d.rippleProgress = 1 - rp;
            d.rippleX = 12.8;
            d.rippleY = 3.6 * rp;
        }
        fireOnce('cspiral', () => {
            playChime('expand');
            resetIntroTrail();
        });
        return;
    }

    // 3) 树顶迸发：星尘花冠瞬间绽放，冰晶自顶端向下编织成形
    if (t < 5.72) {
        d.stage = 'CRYSTAL_CROWN';
        const p = clamp01((t - 4.75) / 0.97);
        d.orbVisible = t < 4.8;
        d.topperScale = easeOutCubic(clamp01(p / 0.14));
        d.crownProgress = easeOutCubic(clamp01(p / 0.64)) * 1.05;
        d.crownOpacity =
            easeOutCubic(clamp01(p / 0.12)) * (1 - easeInOutCubic(clamp01((p - 0.58) / 0.4)));
        d.flareIntensity = Math.max(0, 0.72 - p * 3.8);
        d.treeOpacity = clamp01((p - 0.12) / 0.16);
        d.buildProgress = easeOutCubic(clamp01((p - 0.12) / 0.64));
        d.ribbonProgress = easeInOutCubic(clamp01((p - 0.38) / 0.5));
        d.orbPos = { x: 0, y: topY, z: 0 };
        fireOnce('cbloom', () => {
            playChime('bloom');
            triggerSnowBurst();
        });
        return;
    }

    // 4) 花冠散作漫天飞雪，丝带就位，准备书写
    if (t < 6.15) {
        d.stage = 'CRYSTAL_BLOOM';
        const p = clamp01((t - 5.72) / 0.43);
        d.orbVisible = false;
        d.treeOpacity = 1;
        d.buildProgress = 1;
        d.ribbonProgress = 1;
        d.topperScale = 1;
        d.crownProgress = 1.05 + p * 0.22;
        d.crownOpacity = (1 - p) * 0.28;
        return;
    }

    // 5) 手写体字幕逐字显现；8.70s 写完并停留至 12.35s
    d.stage = 'CRYSTAL_TITLE';
    d.orbVisible = false;
    d.treeOpacity = 1;
    d.buildProgress = 1;
    d.ribbonProgress = 1;
    d.topperScale = 1;
    d.crownProgress = 1.27;
    d.crownOpacity = 0;
    const wp = clamp01((t - 6.15) / 2.55);
    d.titleProgress = 1 - Math.pow(1 - wp, 1.8);
    fireOnce('ctitle', () => {
        if (onStageChangeCb) onStageChangeCb('SHOW_CRYSTAL_TITLE', activeStyle);
    });

    if (t >= 12.35) {
        STATE.introRunning = false;
        d.stage = 'DONE';
        d.titleProgress = 1;
        if (onIntroCompleteCb) onIntroCompleteCb(activeStyle);
    }
}

/* ============================================================================
 * 剧本 3：翡翠星环极速华丽开场 (4.4s)
 * ========================================================================== */

function updateEmeraldIntro(t) {
    const d = STATE.director;
    const H = CONFIG.tree.height;
    const R = CONFIG.tree.radius;

    if (t < 2.6) {
        d.stage = 'EMERALD_RISE';
        const p = easeOutCubic(t / 2.6);
        d.orbVisible = true;
        const angle = p * 3.0 * Math.PI * 2;
        const rad = THREE.MathUtils.lerp(R + 1.2, 0.3, p);
        const y = THREE.MathUtils.lerp(-H * 0.48, H * 0.5 + 1.35, p);
        d.orbPos = { x: Math.cos(angle) * rad, y, z: Math.sin(angle) * rad };

        d.treeOpacity = 1.0;
        d.buildProgress = p;
        d.ribbonProgress = easeInOutCubic(clamp01((p - 0.15) / 0.85));
        d.rippleProgress = p * 0.7;
        fireOnce('erise', () => playChime('expand'));
        return;
    }

    if (t < 4.2) {
        d.stage = 'EMERALD_CROWN';
        const p = clamp01((t - 2.6) / 1.6);
        d.orbVisible = false;
        d.treeOpacity = 1.0;
        d.buildProgress = 1.0;
        d.ribbonProgress = 1.0;
        d.topperScale = easeOutCubic(p);
        d.flareIntensity = Math.sin(p * Math.PI) * 0.85;
        d.orbPos = { x: 0, y: H * 0.5 + 1.35, z: 0 };
        d.rippleProgress = Math.max(0, 0.7 * (1 - p));
        fireOnce('ecrown', () => playChime('bloom'));
        return;
    }

    d.stage = 'DONE';
    d.topperScale = 1.0;
    d.flareIntensity = 0;
    d.rippleProgress = 0;
    STATE.introRunning = false;
    if (onIntroCompleteCb) onIntroCompleteCb(activeStyle);
}
