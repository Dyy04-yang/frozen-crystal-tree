/**
 * Frozen Crystal Tree · 视频同款极简 HUD 的交互胶水
 * 负责「功能」菜单、DEBUG 读数、提示条以及摄像头状态反馈。
 */
(() => {
    const $ = (id) => document.getElementById(id);
    const featuresBtn = $('btn-features');
    const featuresPanel = $('features-panel');
    const debugBtn = $('btn-debug');
    const cameraBtn = $('btn-camera');
    const toastEl = $('noel-toast');
    let toastTimer = 0;
    let cameraPending = false;
    let lastStatus = '';
    let frames = 0;
    let lastFpsAt = performance.now();
    let fps = 0;

    function toast(message, duration = 2300) {
        if (!toastEl || !message) return;
        toastEl.textContent = message;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
    }
    window.FROZEN_UI = { toast };

    function setFeatures(open) {
        if (!featuresPanel || !featuresBtn) return;
        featuresPanel.classList.toggle('hidden', !open);
        featuresBtn.setAttribute('aria-expanded', String(open));
        featuresBtn.classList.toggle('active', open);
    }

    featuresBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        setFeatures(featuresPanel.classList.contains('hidden'));
    });

    document.addEventListener('pointerdown', (e) => {
        if (!featuresPanel || featuresPanel.classList.contains('hidden')) return;
        if (featuresPanel.contains(e.target) || featuresBtn?.contains(e.target)) return;
        setFeatures(false);
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            setFeatures(false);
            document.body.classList.remove('debug-open');
        }
    });

    featuresPanel?.addEventListener('click', (e) => {
        const themeBtn = e.target.closest('[data-theme-btn]');
        if (themeBtn) {
            const name = themeBtn.textContent.trim();
            setTimeout(() => {
                toast(`已切换 · ${name}`);
                setFeatures(false);
            }, 20);
            return;
        }
        const action = e.target.closest('button');
        if (!action || action.id === 'btn-fullscreen') return;
        setTimeout(() => setFeatures(false), 40);
    });

    // 若其它面板打开，自动收起小菜单
    const observer = new MutationObserver(() => {
        const workshopOpen = $('workshop-panel') && !$('workshop-panel').classList.contains('hidden');
        const audioOpen = $('audio-popover') && !$('audio-popover').classList.contains('hidden');
        const photoOpen = $('photo-manager-modal') && !$('photo-manager-modal').classList.contains('hidden');
        if (workshopOpen || audioOpen || photoOpen) setFeatures(false);
    });
    ['workshop-panel', 'audio-popover', 'photo-manager-modal'].forEach((id) => {
        const el = $(id);
        if (el) observer.observe(el, { attributes: true, attributeFilter: ['class'] });
    });

    // 右下角 DEBUG 读数
    const readout = document.createElement('div');
    readout.id = 'debug-readout';
    readout.className = 'debug-readout hud-el';
    document.body.appendChild(readout);
    debugBtn?.addEventListener('click', () => document.body.classList.toggle('debug-open'));

    $('btn-replay')?.addEventListener('click', () => toast('正在重播 · 冰晶花开场', 1300));
    $('btn-upload-files')?.addEventListener('click', () => toast('照片只保存在你的浏览器本地，不会上传', 2600));
    $('btn-toggle-expand')?.addEventListener('click', () => setTimeout(() => {
        const expanded = (window.NOEL_STUDIO?.state.expansion || 0) > 0.25;
        toast(expanded ? '星环已展开 · 拖动画面可旋转视角' : '星尘已收拢回圣诞树');
    }, 480));
    $('btn-view-memory')?.addEventListener('click', () => toast('拍立得回忆 · 用 ← → 翻看照片，拖动缩放', 2600));

    cameraBtn?.addEventListener('click', () => {
        cameraPending = true;
        if (window.NOEL_STUDIO?.state.cameraEnabled) {
            cameraPending = false;
            toast('手势已关闭 · 可继续用鼠标与键盘体验', 1800);
        } else {
            const raw = $('status-info')?.textContent?.trim() || '';
            if (raw.includes('正在加载')) {
                toast('摄像头已连接，正在加载 AI 手势模型，请稍候…', 30000);
            } else if (raw.includes('正在请求')) {
                toast('正在请求摄像头权限…请在浏览器弹窗中点击「允许」', 30000);
            } else {
                toast('正在打开摄像头…请允许使用摄像头', 30000);
            }
        }
    });

    function tick() {
        requestAnimationFrame(tick);
        frames++;
        const now = performance.now();
        if (now - lastFpsAt >= 500) {
            fps = Math.round((frames * 1000) / (now - lastFpsAt));
            frames = 0;
            lastFpsAt = now;
        }
    }
    requestAnimationFrame(tick);

    setInterval(() => {
        const st = window.NOEL_STUDIO?.state;
        if (!st) return;
        const status = $('status-info')?.textContent?.trim() || '';
        const camOn = Boolean(st.cameraEnabled);
        cameraBtn?.classList.toggle('active', camOn);
        cameraBtn?.setAttribute('aria-pressed', String(camOn));

        if (status && status !== lastStatus) {
            lastStatus = status;
            if (status.includes('正在请求摄像头')) {
                toast('正在请求摄像头权限…请在浏览器弹窗中点击「允许」', 30000);
            } else if (
                status.includes('正在加载 AI') ||
                status.includes('正在启动手势识别') ||
                status.includes('模型已就绪')
            ) {
                toast(status, 30000);
            } else if (status.includes('等待手势') || status.includes('摄像头已连接') || status.includes('已开启')) {
                if (cameraPending || !camOn) {
                    toast('手势已开启 · 张开手掌展开星环，握拳聚拢', 3200);
                }
                cameraPending = false;
            } else if (status.includes('已识别')) {
                toast(status, 1600);
            } else if (status.includes('权限被拒') || status.includes('权限未')) {
                toast('摄像头权限未开启。请点击地址栏的摄像头图标选择「允许」，再点一次「手势」', 6000);
                cameraPending = false;
            } else if (status.includes('未检测到可用摄像头')) {
                toast('未检测到可用摄像头 · 可改用鼠标拖动与按钮体验', 5000);
                cameraPending = false;
            } else if (status.includes('不支持摄像头') || status.includes('需要 HTTPS')) {
                toast('当前浏览器无法调用摄像头。微信内请点右上角「···」→「在浏览器打开」后重试', 6500);
                cameraPending = false;
            } else if (status.includes('被其他页面占用')) {
                toast('摄像头正被其他程序占用，4 秒后自动重试…', 4500);
            } else if (status.includes('已断开') || status.includes('连接已断开')) {
                if (cameraPending) {
                    toast('摄像头连接短暂中断，模型加载完成后会自动重连…', 30000);
                } else {
                    toast('摄像头连接已断开，请点击右上角「手势」重试', 4500);
                    cameraPending = false;
                }
            } else if (status.includes('模型加载失败') || status.includes('模型或设备异常')) {
                toast('AI 手势模型加载失败，请检查网络后再次点击「手势」重试', 6000);
                cameraPending = false;
            } else if (status.includes('手势推理异常')) {
                toast('手势识别暂时异常 · 鼠标拖动、触控与按钮仍可使用', 4500);
            } else if (status.includes('摄像头异常')) {
                toast(status + ' · 请确认摄像头未被占用后重试', 4500);
                cameraPending = false;
            }
        }

        if (document.body.classList.contains('debug-open')) {
            const d = st.director || {};
            const canvas = document.querySelector('#canvas-container canvas');
            const count = '30,000';
            readout.innerHTML = [
                `<b>NOEL.JS</b> / Frozen Crystal Tree`,
                `主题  ${st.themeId}  ·  ${st.mode}`,
                `开场  ${d.stage}  ·  ${st.introRunning ? 'RUNNING' : 'IDLE'}`,
                `展开  ${Math.round((st.expansion || 0) * 100)}%  ·  ${fps} FPS`,
                `渲染  WebGL2 · UnrealBloom · ${count} particles`,
                `画质  ${canvas?.width || 0} × ${canvas?.height || 0}`,
            ].join('\n');
        }
    }, 280);
})();
