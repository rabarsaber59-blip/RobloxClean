/**
 * ZENO-UPGRADE.JS
 * 1. Universal Multilingual AI Understanding (Kurdish, Arabic, English, Turkish, Persian, etc.)
 * 2. Background Execution Keep-Alive (Web Worker + Screen Wake Lock) + Mobile Ringtone & Notification Alert
 * 3. Non-Destructive Luxury Aurora Glassmorphism UI Redesign
 */
(function () {
    const ZenoUpgrade = {
        audioCtx: null,
        bgWorker: null,
        wakeLock: null,
        isBuildingSite: false,
        ringtoneMuted: false,

        init() {
            window.ZenoUpgrade = this;
            this.injectLuxuryStyles();
            this.setupMultilingualAndBackgroundFetch();
            this.hookCompletionAlerts();
            this.bindUserGestureUnlock();
            this.injectStatusPill();
            console.log("ZenoUpgrade: Multilingual + Background Alert + Luxury UI Active.");
        },

        // =========================================================================
        // 1. LUXURY GLASSMORPHISM & AURORA UI POLISH (NON-DESTRUCTIVE)
        // =========================================================================
        injectLuxuryStyles() {
            if (document.getElementById('zw-luxury-ui-style')) return;
            const style = document.createElement('style');
            style.id = 'zw-luxury-ui-style';
            style.textContent = `
                :root {
                    --zw-accent-1: #6366f1;
                    --zw-accent-2: #a855f7;
                    --zw-accent-3: #38bdf8;
                }

                body {
                    background-image:
                        radial-gradient(circle at 12% 10%, rgba(99, 102, 241, 0.16) 0%, transparent 38%),
                        radial-gradient(circle at 88% 18%, rgba(168, 85, 247, 0.14) 0%, transparent 40%),
                        radial-gradient(circle at 50% 92%, rgba(56, 189, 248, 0.10) 0%, transparent 45%) !important;
                    background-attachment: fixed !important;
                }

                .card-bg {
                    background: linear-gradient(145deg, rgba(17, 20, 34, 0.86), rgba(11, 13, 24, 0.92)) !important;
                    backdrop-filter: blur(18px) saturate(140%) !important;
                    -webkit-backdrop-filter: blur(18px) saturate(140%) !important;
                    border: 1px solid rgba(255, 255, 255, 0.11) !important;
                    box-shadow: 0 14px 38px -10px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
                    transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease !important;
                }

                .card-bg:hover {
                    border-color: rgba(129, 140, 248, 0.28) !important;
                }

                #bottomChatBarContainer .card-bg {
                    border-radius: 1.35rem !important;
                    border: 1px solid rgba(139, 92, 246, 0.32) !important;
                    box-shadow: 0 20px 50px -12px rgba(0, 0, 0, 0.85), 0 0 24px rgba(99, 102, 241, 0.15) !important;
                }

                #chatInput {
                    transition: all 0.2s ease !important;
                }

                #chatInput:focus {
                    box-shadow: 0 0 0 2px rgba(129, 140, 248, 0.35) !important;
                }

                button, a {
                    transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.18s ease, box-shadow 0.2s ease !important;
                }

                button:active {
                    transform: scale(0.96) !important;
                }

                #chatFeed > div {
                    animation: zwFadeSlideUp 0.32s cubic-bezier(0.16, 1, 0.3, 1) both;
                }

                @keyframes zwFadeSlideUp {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }

                ::-webkit-scrollbar {
                    width: 6px;
                    height: 6px;
                }
                ::-webkit-scrollbar-track {
                    background: rgba(9, 11, 20, 0.6);
                }
                ::-webkit-scrollbar-thumb {
                    background: linear-gradient(180deg, #6366f1, #a855f7);
                    border-radius: 999px;
                }
            `;
            document.head.appendChild(style);
        },

        injectStatusPill() {
            const attach = () => {
                const topPreviewBtn = document.getElementById('topPreviewBtn');
                if (!topPreviewBtn || !topPreviewBtn.parentElement || document.getElementById('zwBgAlertPill')) return;

                const pill = document.createElement('button');
                pill.id = 'zwBgAlertPill';
                pill.type = 'button';
                pill.title = 'Background Build & Mobile Ringtone Alert Active';
                pill.className = 'px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-indigo-400/30 text-[11px] font-bold text-indigo-200 flex items-center gap-1.5 shrink-0';
                pill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span><span>BG Alert</span>`;
                pill.onclick = () => {
                    this.requestMobilePermissions();
                    this.playCompletionRingtone(true);
                };

                topPreviewBtn.parentElement.insertBefore(pill, topPreviewBtn);
            };

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', attach);
            } else {
                attach();
            }
        },

        // =========================================================================
        // 2. MOBILE NOTIFICATION, AUDIO UNLOCK & RINGTONE ENGINE
        // =========================================================================
        bindUserGestureUnlock() {
            const unlock = () => {
                try {
                    if (!this.audioCtx) {
                        const AudioCtx = window.AudioContext || window.webkitAudioContext;
                        if (AudioCtx) this.audioCtx = new AudioCtx();
                    }
                    if (this.audioCtx && this.audioCtx.state === 'suspended') {
                        this.audioCtx.resume().catch(() => {});
                    }
                } catch (e) {}
                this.requestMobilePermissions();
            };

            ['pointerdown', 'keydown', 'touchstart'].forEach(evt => {
                window.addEventListener(evt, unlock, { once: true, passive: true });
            });
        },

        requestMobilePermissions() {
            try {
                if ('Notification' in window && Notification.permission === 'default') {
                    Notification.requestPermission().catch(() => {});
                }
            } catch (e) {}
        },

        playCompletionRingtone(isTest = false) {
            if (this.ringtoneMuted && !isTest) return;
            try {
                if (!this.audioCtx) {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    this.audioCtx = new AudioCtx();
                }
                const ctx = this.audioCtx;
                if (ctx.state === 'suspended') ctx.resume().catch(() => {});

                // Pleasant 2-measure mobile ringtone melody (C5 -> E5 -> G5 -> B5 -> C6)
                const pattern = isTest
                    ? [523.25, 659.25, 783.99, 1046.50]
                    : [523.25, 659.25, 783.99, 1046.50, 0, 523.25, 659.25, 783.99, 1046.50];

                pattern.forEach((freq, idx) => {
                    if (!freq) return;
                    const t0 = ctx.currentTime + idx * 0.14;
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();

                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(freq, t0);

                    gain.gain.setValueAtTime(0.001, t0);
                    gain.gain.linearRampToValueAtTime(0.32, t0 + 0.02);
                    gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.36);

                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(t0);
                    osc.stop(t0 + 0.38);
                });
            } catch (e) {}
        },

        notifyMobileWebsiteReady(siteName = 'ZoneWeb') {
            this.stopBackgroundKeepAlive();

            // 1. Ringtone sound
            this.playCompletionRingtone(false);

            // 2. Mobile vibration
            try {
                if ('vibrate' in navigator) {
                    navigator.vibrate([300, 140, 300, 140, 500]);
                }
            } catch (e) {}

            // 3. System Notification (works when app is in background or screen locked)
            try {
                if ('Notification' in window && Notification.permission === 'granted') {
                    const notif = new Notification('ZoneWeb AI - وێبسایتەکەت ئامادە بوو!', {
                        body: `وێبسایتی "${siteName}" بە تەواوی دروست کرا. کلیک بکە بۆ بینینی.`,
                        tag: 'zoneweb-build-complete',
                        renotify: true
                    });
                    notif.onclick = () => {
                        window.focus();
                        if (typeof window.openPreviewModal === 'function') window.openPreviewModal();
                        notif.close();
                    };
                }
            } catch (e) {}

            // 4. Visual Toast Banner inside page
            this.showReadyToast(siteName);
        },

        showReadyToast(siteName) {
            const old = document.getElementById('zwReadyToastBanner');
            if (old) old.remove();

            const toast = document.createElement('div');
            toast.id = 'zwReadyToastBanner';
            toast.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[9999] px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 text-white shadow-2xl border border-white/25 flex items-center gap-3 max-w-[92vw]';
            toast.innerHTML = `
                <span class="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <i class="fa-solid fa-bell fa-shake text-sm"></i>
                </span>
                <div class="text-xs">
                    <p class="font-extrabold">وێبسایتەکەت بە تەواوی دروست بوو!</p>
                    <p class="text-[11px] text-emerald-100">${String(siteName).replace(/</g, '&lt;')} ئامادەیە بۆ بینین</p>
                </div>
                <button onclick="if(window.openPreviewModal)window.openPreviewModal();this.parentElement.remove();" class="px-3 py-1.5 rounded-xl bg-white text-zinc-900 text-[11px] font-extrabold shrink-0">
                    بینین
                </button>
            `;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 8000);
        },

        // =========================================================================
        // 3. BACKGROUND WORKER & WAKE LOCK KEEP-ALIVE
        // =========================================================================
        async startBackgroundKeepAlive() {
            this.isBuildingSite = true;
            this.requestMobilePermissions();

            // Keep screen/network awake on mobile
            try {
                if ('wakeLock' in navigator && !this.wakeLock) {
                    this.wakeLock = await navigator.wakeLock.request('screen');
                }
            } catch (e) {}

            // Inline Web Worker timer prevents mobile background throttling
            if (!this.bgWorker && window.Worker && window.Blob) {
                try {
                    const workerCode = `
                        let timer = null;
                        self.onmessage = function(e) {
                            if (e.data === 'start') {
                                if (timer) clearInterval(timer);
                                timer = setInterval(() => self.postMessage('tick'), 1000);
                            } else if (e.data === 'stop') {
                                if (timer) clearInterval(timer);
                                timer = null;
                            }
                        };
                    `;
                    const blob = new Blob([workerCode], { type: 'application/javascript' });
                    this.bgWorker = new Worker(URL.createObjectURL(blob));
                    this.bgWorker.onmessage = () => {
                        if (this.audioCtx && this.audioCtx.state === 'suspended') {
                            this.audioCtx.resume().catch(() => {});
                        }
                    };
                } catch (e) {}
            }
            if (this.bgWorker) this.bgWorker.postMessage('start');
        },

        stopBackgroundKeepAlive() {
            this.isBuildingSite = false;
            if (this.bgWorker) {
                try { this.bgWorker.postMessage('stop'); } catch (e) {}
            }
            if (this.wakeLock) {
                try { this.wakeLock.release(); } catch (e) {}
                this.wakeLock = null;
            }
        },

        // =========================================================================
        // 4. UNIVERSAL MULTILINGUAL AI INTERCEPTOR + COMPLETION LISTENER
        // =========================================================================
        setupMultilingualAndBackgroundFetch() {
            const origFetch = window.fetch.bind(window);
            const multilingualRule = `[UNIVERSAL MULTILINGUAL AI RULE]:
1. Automatically understand the user's request in ANY language (including Central Kurdish/Sorani, Kurmanji, Arabic, English, Persian, Turkish, French, Spanish, German, etc.).
2. Reply naturally in the EXACT same language the user wrote in.
3. If generating or updating a website, write all visible website text, headings, buttons, and content in the user's language (unless they specify another language), while keeping all HTML, CSS, and JavaScript code valid and error-free.`;

            window.fetch = async (input, init) => {
                const urlStr = typeof input === 'string' ? input : (input?.url || '');
                const isAiEndpoint = /(generativelanguage\.googleapis\.com|api\.openai\.com|api\.groq\.com|api\.anthropic\.com|openrouter\.ai|text\.pollinations\.ai)/i.test(urlStr);

                let isWebsiteGenCall = false;

                if (isAiEndpoint && init && typeof init.body === 'string') {
                    try {
                        const bodyObj = JSON.parse(init.body);
                        const rawStr = init.body;

                        // Skip audio-only TTS calls and video script calls
                        const isAudioCall = bodyObj?.generationConfig?.responseModalities?.includes('AUDIO');
                        const isVideoScript = rawStr.includes('Cinema Screenwriter & Animation Director');

                        if (!isAudioCall && !isVideoScript) {
                            isWebsiteGenCall = true;
                            this.startBackgroundKeepAlive();

                            // Inject Multilingual System Instruction for Gemini
                            if (Array.isArray(bodyObj.contents)) {
                                if (bodyObj.systemInstruction && Array.isArray(bodyObj.systemInstruction.parts)) {
                                    bodyObj.systemInstruction.parts.unshift({ text: multilingualRule });
                                } else {
                                    bodyObj.systemInstruction = { parts: [{ text: multilingualRule }] };
                                }
                            }

                            // Inject Multilingual System Message for OpenAI / Groq / OpenRouter / Pollinations
                            if (Array.isArray(bodyObj.messages)) {
                                bodyObj.messages.unshift({ role: 'system', content: multilingualRule });
                            }

                            // Inject Multilingual System Prompt for Anthropic Claude
                            if (typeof bodyObj.system === 'string') {
                                bodyObj.system = `${multilingualRule}\n\n${bodyObj.system}`;
                            } else if (urlStr.includes('anthropic.com')) {
                                bodyObj.system = multilingualRule;
                            }

                            init = Object.assign({}, init, { body: JSON.stringify(bodyObj) });
                        }
                    } catch (e) {}
                }

                try {
                    const response = await origFetch(input, init);
                    if (isWebsiteGenCall && response.ok) {
                        setTimeout(() => {
                            if (this.isBuildingSite) {
                                this.notifyMobileWebsiteReady(window.state?.currentSiteName || 'ZoneWeb Website');
                            }
                        }, 900);
                    }
                    return response;
                } catch (err) {
                    if (isWebsiteGenCall) this.stopBackgroundKeepAlive();
                    throw err;
                }
            };
        },

        hookCompletionAlerts() {
            const wrapPublicUI = () => {
                if (typeof window.updatePublicLinkUI === 'function' && !window.updatePublicLinkUI.__zwWrapped) {
                    const origUpdate = window.updatePublicLinkUI;
                    window.updatePublicLinkUI = function (siteName, htmlCode) {
                        const res = origUpdate.apply(this, arguments);
                        if (window.ZenoUpgrade && window.ZenoUpgrade.isBuildingSite) {
                            window.ZenoUpgrade.notifyMobileWebsiteReady(siteName || 'ZoneWeb Website');
                        }
                        return res;
                    };
                    window.updatePublicLinkUI.__zwWrapped = true;
                }
            };

            wrapPublicUI();
            setInterval(wrapPublicUI, 1500);
        }
    };

    ZenoUpgrade.init();
})();
