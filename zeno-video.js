/**
 * ZENO-VIDEO.JS - Dual 2D & 3D Cinema Video Engine with Character-Bound Human TTS Voices
 * 1. Adds 2 Dimension Mode Buttons inside Video Studio:
 *    - "2D" Button -> Generates the video using the high-detail 2D Shaded Canvas Animation Engine
 *    - "3D" Button -> Generates the video using the Three.js WebGL 3D Model Cinema Engine
 * 2. Removes the bottom sound-preview bar from the Video Studio panel.
 * 3. Binds real Neural Human TTS voices directly to each character so their exact dialogue plays
 *    from their mouths with real-time 1-to-1 lip-sync.
 */
(function () {
    const ZenoVideo = {
        videoModeActive: false,
        isGeneratingVideo: false,
        isReplacingEmojis: false,
        emojiObserver: null,
        aspectRatio: '16:9',
        selectedDuration: 10,
        renderDimension: '3d', // '2d' or '3d'
        threeReady: false,

        voiceSlotOverrides: {
            e1: 'auto',
            e2: 'auto',
            e3: 'auto'
        },

        init() {
            window.ZenoVideo = this;
            this.ensureThreeJsLoaded();

            const boot = () => {
                this.injectTopGenerateVideoButton();
                this.injectChatVideoPanel();
                this.hookChatSubmissionForVideo();
                this.replaceAllEmojisWithCustomLogos();
                this.startEmojiWatcher();
            };

            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', boot);
            } else {
                boot();
            }
        },

        ensureThreeJsLoaded() {
            if (window.THREE) {
                this.threeReady = true;
                return Promise.resolve(window.THREE);
            }
            if (this.__threeLoadingPromise) return this.__threeLoadingPromise;

            this.__threeLoadingPromise = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
                s.onload = () => {
                    this.threeReady = true;
                    resolve(window.THREE);
                };
                s.onerror = () => reject(new Error("Failed to load 3D engine (Three.js)."));
                document.head.appendChild(s);
            });
            return this.__threeLoadingPromise;
        },

        getCustomLogoSvg(sizePx = 14) {
            return `<svg width="${sizePx}" height="${Math.round(sizePx * 1.15)}" viewBox="0 0 120 140" class="inline-block align-middle shrink-0" style="vertical-align:-2px;" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <linearGradient id="zwMiniGradA" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stop-color="#60a5fa"/>
                        <stop offset="50%" stop-color="#6366f1"/>
                        <stop offset="100%" stop-color="#a855f7"/>
                    </linearGradient>
                    <linearGradient id="zwMiniGradB" x1="50%" y1="0%" x2="50%" y2="100%">
                        <stop offset="0%" stop-color="#3b82f6"/>
                        <stop offset="100%" stop-color="#7e22ce"/>
                    </linearGradient>
                </defs>
                <polygon points="60,4 114,70 60,136 6,70" fill="url(#zwMiniGradA)"/>
                <polygon points="60,16 100,70 20,70" fill="#38bdf8" fill-opacity="0.45"/>
                <polygon points="20,70 100,70 60,124" fill="url(#zwMiniGradB)"/>
            </svg>`;
        },

        getVideoIconSvg(sizeClass = 'w-4 h-4') {
            return `<svg class="${sizeClass} shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="5" width="14" height="14" rx="3"></rect>
                <polygon points="16 10 22 6 22 18 16 14 16 10"></polygon>
            </svg>`;
        },

        replaceAllEmojisWithCustomLogos(rootNode = document.body) {
            if (!rootNode || this.isReplacingEmojis) return;
            this.isReplacingEmojis = true;
            try {
                if (document.title) {
                    document.title = document.title.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
                }
                const emojiRegex = /(?:[\p{Extended_Pictographic}\u2600-\u27BF]+(?:\uFE0F|\u200D[\p{Extended_Pictographic}\u2600-\u27BF]+)*)/gu;
                const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
                    acceptNode(node) {
                        const parent = node.parentElement;
                        if (!parent) return NodeFilter.FILTER_REJECT;
                        const tag = parent.tagName;
                        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'CODE' || tag === 'PRE') {
                            return NodeFilter.FILTER_REJECT;
                        }
                        if (parent.closest('.zw-custom-logo-badge')) return NodeFilter.FILTER_REJECT;
                        return emojiRegex.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
                    }
                });
                const nodesToReplace = [];
                let current;
                while ((current = walker.nextNode())) nodesToReplace.push(current);

                for (const textNode of nodesToReplace) {
                    const text = textNode.nodeValue;
                    emojiRegex.lastIndex = 0;
                    const parts = text.split(emojiRegex);
                    const matches = text.match(emojiRegex);
                    if (!matches) continue;
                    const frag = document.createDocumentFragment();
                    parts.forEach((part, idx) => {
                        if (part) frag.appendChild(document.createTextNode(part));
                        if (idx < matches.length) {
                            const badge = document.createElement('span');
                            badge.className = 'zw-custom-logo-badge inline-flex items-center justify-center mx-0.5';
                            badge.innerHTML = this.getCustomLogoSvg(14);
                            frag.appendChild(badge);
                        }
                    });
                    if (textNode.parentNode) textNode.parentNode.replaceChild(frag, textNode);
                }
            } catch (e) {
            } finally {
                this.isReplacingEmojis = false;
            }
        },

        startEmojiWatcher() {
            if (this.emojiObserver || !document.body) return;
            this.emojiObserver = new MutationObserver((mutations) => {
                if (this.isReplacingEmojis) return;
                for (const m of mutations) {
                    for (const node of m.addedNodes) {
                        if (node.nodeType === Node.ELEMENT_NODE) this.replaceAllEmojisWithCustomLogos(node);
                        else if (node.nodeType === Node.TEXT_NODE && node.parentElement) this.replaceAllEmojisWithCustomLogos(node.parentElement);
                    }
                }
            });
            this.emojiObserver.observe(document.body, { childList: true, subtree: true });
        },

        // =========================================================================
        // 1. TOP "GENERATE VIDEO" BUTTON & 2D / 3D VIDEO STUDIO PANEL
        // =========================================================================
        injectTopGenerateVideoButton() {
            const topPreviewBtn = document.getElementById('topPreviewBtn');
            if (!topPreviewBtn || !topPreviewBtn.parentElement || document.getElementById('topGenerateVideoBtn')) return;

            const btn = document.createElement('button');
            btn.id = 'topGenerateVideoBtn';
            btn.className = "px-3 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 via-purple-600 to-indigo-600 hover:opacity-95 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg transition shrink-0";
            btn.innerHTML = `${this.getVideoIconSvg('w-3.5 h-3.5')} <span>Generate Video</span>`;
            btn.onclick = () => this.toggleVideoMode(true);

            topPreviewBtn.parentElement.insertBefore(btn, topPreviewBtn);
        },

        injectChatVideoPanel() {
            const chatCard = document.querySelector('#bottomChatBarContainer .card-bg');
            if (!chatCard || document.getElementById('zenoVideoChatPanel')) return;

            const panel = document.createElement('div');
            panel.id = 'zenoVideoChatPanel';
            panel.className = "hidden mb-2.5 p-3 rounded-2xl bg-gradient-to-r from-fuchsia-950/90 via-indigo-950/90 to-purple-950/90 border border-fuchsia-500/40 shadow-xl space-y-2.5";
            panel.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <span class="w-7 h-7 rounded-lg bg-fuchsia-600 text-white flex items-center justify-center shadow">
                            ${this.getVideoIconSvg('w-4 h-4')}
                        </span>
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="text-xs font-extrabold text-white">AI 2D & 3D Human-Voice Studio</span>
                                <span id="zwModeDimensionBadge" class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold">3D MODE</span>
                            </div>
                            <p class="text-[10px] text-gray-300">Characters speak out loud with real human voices & lip-sync</p>
                        </div>
                    </div>
                    <button onclick="window.ZenoVideo.toggleVideoMode(false)" class="w-7 h-7 rounded-lg bg-white/10 hover:bg-red-600 text-gray-200 hover:text-white flex items-center justify-center transition">
                        <i class="fa-solid fa-xmark text-xs"></i>
                    </button>
                </div>

                <!-- Per-Character Voice Assignment Bar -->
                <div class="grid grid-cols-3 gap-1.5 bg-black/40 p-2 rounded-xl border border-white/10">
                    <div>
                        <label class="text-[9px] font-bold text-blue-300 block mb-0.5">Character 1 Voice:</label>
                        <select onchange="window.ZenoVideo.setCharacterVoiceOverride('e1', this.value)" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-1.5 py-1 text-[10px] text-white">
                            <option value="auto">Auto (AI Match)</option>
                            <option value="male">Male Human</option>
                            <option value="female">Female Human</option>
                            <option value="child">Child Human</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[9px] font-bold text-rose-300 block mb-0.5">Character 2 Voice:</label>
                        <select onchange="window.ZenoVideo.setCharacterVoiceOverride('e2', this.value)" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-1.5 py-1 text-[10px] text-white">
                            <option value="auto">Auto (AI Match)</option>
                            <option value="female">Female Human</option>
                            <option value="male">Male Human</option>
                            <option value="child">Child Human</option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[9px] font-bold text-amber-300 block mb-0.5">Character 3 Voice:</label>
                        <select onchange="window.ZenoVideo.setCharacterVoiceOverride('e3', this.value)" class="w-full bg-zinc-900 border border-white/15 rounded-lg px-1.5 py-1 text-[10px] text-white">
                            <option value="auto">Auto (AI Match)</option>
                            <option value="child">Child Human</option>
                            <option value="female">Female Human</option>
                            <option value="male">Male Human</option>
                        </select>
                    </div>
                </div>

                <!-- 2D & 3D Buttons + Duration (10s / 20s / 30s) + Aspect Ratio + Create Button -->
                <div class="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <!-- 2D & 3D Dimension Buttons -->
                        <div class="flex items-center bg-black/65 p-0.5 rounded-lg border border-indigo-400/40">
                            <button type="button" id="zwDim2D" onclick="window.ZenoVideo.setDimensionMode('2d')" class="px-2.5 py-1 rounded-md text-gray-300 hover:text-white text-[11px] font-extrabold transition">2D</button>
                            <button type="button" id="zwDim3D" onclick="window.ZenoVideo.setDimensionMode('3d')" class="px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-extrabold shadow transition">3D</button>
                        </div>

                        <!-- Duration Buttons: 10s, 20s, 30s -->
                        <div class="flex items-center bg-black/60 p-0.5 rounded-lg border border-emerald-500/35">
                            <button type="button" id="zwDur10" onclick="window.ZenoVideo.setDuration(10)" class="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold transition">10s</button>
                            <button type="button" id="zwDur20" onclick="window.ZenoVideo.setDuration(20)" class="px-2 py-1 rounded-md text-gray-300 hover:text-white text-[10px] font-bold transition">20s</button>
                            <button type="button" id="zwDur30" onclick="window.ZenoVideo.setDuration(30)" class="px-2 py-1 rounded-md text-gray-300 hover:text-white text-[10px] font-bold transition">30s</button>
                        </div>

                        <!-- Aspect Ratio -->
                        <div class="flex items-center bg-black/50 p-0.5 rounded-lg border border-white/15">
                            <button type="button" id="zwRatio169" onclick="window.ZenoVideo.setAspectRatio('16:9')" class="px-2 py-1 rounded-md bg-fuchsia-600 text-white text-[10px] font-extrabold">16:9</button>
                            <button type="button" id="zwRatio916" onclick="window.ZenoVideo.setAspectRatio('9:16')" class="px-2 py-1 rounded-md text-gray-300 text-[10px] font-bold">9:16</button>
                        </div>
                    </div>

                    <button type="button" onclick="window.ZenoVideo.triggerInstantVideoFromChat()" class="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-[11px] font-extrabold shadow transition">
                        Create <span id="zwCreateBtnDurLabel">10s 3D</span> Video
                    </button>
                </div>
            `;

            chatCard.insertBefore(panel, chatCard.firstChild);
        },

        setDimensionMode(mode) {
            this.renderDimension = mode === '2d' ? '2d' : '3d';
            const btn2D = document.getElementById('zwDim2D');
            const btn3D = document.getElementById('zwDim3D');
            if (btn2D && btn3D) {
                btn2D.className = this.renderDimension === '2d'
                    ? "px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-extrabold shadow transition"
                    : "px-2.5 py-1 rounded-md text-gray-300 hover:text-white text-[11px] font-extrabold transition";
                btn3D.className = this.renderDimension === '3d'
                    ? "px-2.5 py-1 rounded-md bg-indigo-600 text-white text-[11px] font-extrabold shadow transition"
                    : "px-2.5 py-1 rounded-md text-gray-300 hover:text-white text-[11px] font-extrabold transition";
            }
            const badge = document.getElementById('zwModeDimensionBadge');
            if (badge) badge.innerText = `${this.renderDimension.toUpperCase()} MODE`;
            const lbl = document.getElementById('zwCreateBtnDurLabel');
            if (lbl) lbl.innerText = `${this.selectedDuration}s ${this.renderDimension.toUpperCase()}`;
        },

        setCharacterVoiceOverride(slotId, voiceRole) {
            this.voiceSlotOverrides[slotId] = voiceRole;
        },

        setDuration(seconds) {
            this.selectedDuration = seconds;
            [10, 20, 30].forEach(d => {
                const btn = document.getElementById('zwDur' + d);
                if (btn) {
                    btn.className = (d === seconds)
                        ? "px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-extrabold shadow transition"
                        : "px-2 py-1 rounded-md text-gray-300 hover:text-white text-[10px] font-bold transition";
                }
            });
            const lbl = document.getElementById('zwCreateBtnDurLabel');
            if (lbl) lbl.innerText = `${seconds}s ${this.renderDimension.toUpperCase()}`;
        },

        setAspectRatio(ratio) {
            this.aspectRatio = ratio;
            const b16 = document.getElementById('zwRatio169');
            const b9 = document.getElementById('zwRatio916');
            if (b16 && b9) {
                b16.className = ratio === '16:9' ? "px-2 py-1 rounded-md bg-fuchsia-600 text-white text-[10px] font-extrabold" : "px-2 py-1 rounded-md text-gray-300 text-[10px] font-bold";
                b9.className = ratio === '9:16' ? "px-2 py-1 rounded-md bg-fuchsia-600 text-white text-[10px] font-extrabold" : "px-2 py-1 rounded-md text-gray-300 text-[10px] font-bold";
            }
        },

        toggleVideoMode(enable) {
            this.videoModeActive = enable;
            const panel = document.getElementById('zenoVideoChatPanel');
            const chatInput = document.getElementById('chatInput');
            const topBtn = document.getElementById('topGenerateVideoBtn');

            if (enable) {
                panel?.classList.remove('hidden');
                if (chatInput) {
                    chatInput.placeholder = `Describe your ${this.selectedDuration}s ${this.renderDimension.toUpperCase()} story (what characters say & do)...`;
                    chatInput.focus();
                }
                topBtn?.classList.add('ring-2', 'ring-fuchsia-300');
            } else {
                panel?.classList.add('hidden');
                if (chatInput) {
                    chatInput.placeholder = "Describe the exact website or feature you want the AI to build...";
                }
                topBtn?.classList.remove('ring-2', 'ring-fuchsia-300');
            }
        },

        triggerInstantVideoFromChat() {
            const chatInput = document.getElementById('chatInput');
            const promptText = (chatInput?.value || '').trim();
            if (!promptText) {
                chatInput?.focus();
                return alert("Please write your video story first!");
            }
            chatInput.value = '';
            this.createAnimatedVideo(promptText);
        },

        hookChatSubmissionForVideo() {
            const origSend = window.sendUserMessage;
            window.sendUserMessage = async () => {
                const chatInput = document.getElementById('chatInput');
                const text = (chatInput?.value || '').trim();

                if (this.videoModeActive || /\b(generate video|create video|make a video|make video|ڤیدیۆ دروست بکە|ڤیدیۆیەک دروست بکە)\b/i.test(text)) {
                    if (!text) return;
                    chatInput.value = '';
                    await this.createAnimatedVideo(text);
                    return;
                }

                if (typeof origSend === 'function') {
                    return origSend();
                }
            };
        },

        // =========================================================================
        // 2. MAIN VIDEO PIPELINE (SUPPORTS BOTH 2D & 3D MODES WITH REAL HUMAN TTS)
        // =========================================================================
        async createAnimatedVideo(userPrompt) {
            if (this.isGeneratingVideo) return;

            if (window.ZenoUltimate && window.ZenoUltimate.forbiddenPattern && window.ZenoUltimate.forbiddenPattern.test(userPrompt)) {
                if (typeof window.appendMessage === 'function') {
                    window.appendMessage('user', userPrompt);
                    window.appendMessage('ai', "Security Alert: Adult, hacking, or malware video generation is not allowed.");
                }
                return;
            }

            this.isGeneratingVideo = true;
            const durationSec = this.selectedDuration || 10;
            const dimMode = this.renderDimension || '3d';
            const actCount = durationSec === 30 ? 9 : (durationSec === 20 ? 6 : 3);

            document.getElementById('heroPrompt')?.classList.add('hidden');
            if (typeof window.appendMessage === 'function') {
                window.appendMessage('user', `[${durationSec}s ${dimMode.toUpperCase()} Human-Voice Video] ${userPrompt}`);
            }

            const feed = document.getElementById('chatFeed');
            const cardId = 'zw_vid_' + Date.now();
            const startTime = performance.now();

            const cardWrap = document.createElement('div');
            cardWrap.id = cardId;
            cardWrap.className = "flex justify-start w-full my-3";
            cardWrap.innerHTML = `
                <div class="w-full max-w-[94%] rounded-2xl p-4 card-bg border border-fuchsia-500/40 shadow-2xl space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2.5">
                            <div class="w-8 h-8 rounded-xl bg-fuchsia-600 text-white flex items-center justify-center">
                                <i class="fa-solid fa-film fa-beat text-xs"></i>
                            </div>
                            <div>
                                <p id="${cardId}_phase" class="text-xs md:text-sm font-extrabold text-white">Step 1/3: Directing ${dimMode.toUpperCase()} Characters & Dialogue...</p>
                                <p id="${cardId}_detail" class="text-[11px] text-fuchsia-300">Writing exact character lines & preparing human voices...</p>
                            </div>
                        </div>
                        <div class="text-right shrink-0">
                            <span id="${cardId}_pct" class="text-sm font-mono font-black text-emerald-400 block">0%</span>
                            <span id="${cardId}_timer" class="text-[10px] font-mono text-gray-400">0.0s</span>
                        </div>
                    </div>

                    <div class="w-full h-2.5 bg-black/70 rounded-full overflow-hidden border border-white/10">
                        <div id="${cardId}_bar" class="h-full bg-gradient-to-r from-fuchsia-600 via-indigo-500 to-emerald-400 transition-all duration-100" style="width:0%;"></div>
                    </div>

                    <div class="rounded-2xl overflow-hidden border-2 border-white/15 bg-black relative shadow-inner">
                        <canvas id="${cardId}_stageCanvas" class="w-full max-h-80 object-contain mx-auto block bg-black"></canvas>
                        <div class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/75 border border-white/15 text-[10px] font-bold text-emerald-300 flex items-center gap-1.5">
                            <span class="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                            <span id="${cardId}_actBadge">${dimMode.toUpperCase()} RENDER + HUMAN VOICE</span>
                        </div>
                    </div>
                </div>
            `;
            feed?.appendChild(cardWrap);
            window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });

            const timerInterval = setInterval(() => {
                const tEl = document.getElementById(`${cardId}_timer`);
                if (tEl) tEl.innerText = `${((performance.now() - startTime) / 1000).toFixed(1)}s`;
            }, 100);

            const updateProgress = (pct, phase, detail, actText) => {
                const pEl = document.getElementById(`${cardId}_pct`);
                const bEl = document.getElementById(`${cardId}_bar`);
                const phEl = document.getElementById(`${cardId}_phase`);
                const dtEl = document.getElementById(`${cardId}_detail`);
                const acEl = document.getElementById(`${cardId}_actBadge`);
                if (pEl) pEl.innerText = `${Math.min(100, Math.round(pct))}%`;
                if (bEl) bEl.style.width = `${Math.min(100, Math.round(pct))}%`;
                if (phEl && phase) phEl.innerText = phase;
                if (dtEl && detail) dtEl.innerText = detail;
                if (acEl && actText) acEl.innerText = actText;
            };

            try {
                if (dimMode === '3d') {
                    await this.ensureThreeJsLoaded();
                }

                updateProgress(10, `Step 1/3: Directing ${durationSec}s ${dimMode.toUpperCase()} Story...`, "Assigning exact dialogue & Male, Female, Child voices...");
                const script = await this.generateFullDurationScript(userPrompt, durationSec, actCount);

                updateProgress(20, "Step 2/3: Generating Real Human TTS Voices...", "Synthesizing natural human speech audio...");
                const stageCanvas = document.getElementById(`${cardId}_stageCanvas`);

                const { blob, extension } = await this.renderAndRecordVideo(
                    stageCanvas,
                    script,
                    durationSec,
                    dimMode,
                    (doneTts, totalTts) => {
                        const ttsPct = 20 + Math.round((doneTts / Math.max(1, totalTts)) * 18);
                        updateProgress(ttsPct, "Step 2/3: Generating Real Human TTS Voices...", `Voiced character line ${doneTts} of ${totalTts}...`);
                    },
                    (frame, totalFrames, currentActIdx, speakingName) => {
                        const pct = 38 + Math.round((frame / totalFrames) * 62);
                        const badgeText = speakingName
                            ? `SPEAKING NOW: ${speakingName.toUpperCase()}`
                            : `${dimMode.toUpperCase()} SCENE ${currentActIdx + 1}/${script.acts.length}`;
                        updateProgress(
                            pct,
                            `Step 3/3: Rendering ${durationSec}.0s ${dimMode.toUpperCase()} Video...`,
                            `Scene ${currentActIdx + 1}/${script.acts.length} • ${(frame / 30).toFixed(1)}s / ${durationSec}.0s`,
                            badgeText
                        );
                    }
                );

                clearInterval(timerInterval);
                const videoUrl = URL.createObjectURL(blob);
                this.renderCompletedVideoPlayer(cardWrap, videoUrl, userPrompt, extension, durationSec, dimMode);

            } catch (err) {
                clearInterval(timerInterval);
                cardWrap.innerHTML = `
                    <div class="w-full max-w-[92%] rounded-2xl p-4 card-bg border border-red-500/40 text-xs text-red-300 space-y-2">
                        <p class="font-bold">Render Notice: ${err.message}</p>
                        <button onclick="window.ZenoVideo.createAnimatedVideo(\`${userPrompt.replace(/`/g, '')}\`)" class="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold">Retry</button>
                    </div>
                `;
            } finally {
                this.isGeneratingVideo = false;
                this.toggleVideoMode(false);
                window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            }
        },

        // =========================================================================
        // 3. AI STORY DIRECTOR & EXACT DIALOGUE PARSER
        // =========================================================================
        detectCharacterRolesFromPrompt(promptText) {
            const p = (promptText || '').toLowerCase();
            const hasMale = /\b(man|men|husband|father|dad|brother|boyfriend|king|prince|policeman|he|him|his)\b|پیاو|باوک|کوڕ|مێرد|پاشا|رجل|أب|زوج/i.test(p);
            const hasFemale = /\b(woman|women|wife|mother|mom|sister|girlfriend|queen|princess|lady|she|her)\b|ئافرەت|ژن|دایک|کچ|هاوسەر|شاژن|امرأة|أم|زوجة|بنت/i.test(p);
            const hasChild = /\b(child|children|kid|kids|baby|son|daughter|little boy|little girl|toddler)\b|منداڵ|مناڵ|بچکۆلە|طفل|أطفال|ولد|صغير/i.test(p);
            return { hasMale, hasFemale, hasChild };
        },

        enforceAccurateVoiceTypes(script, promptText) {
            const roles = this.detectCharacterRolesFromPrompt(promptText);
            const entities = script.entities || [];

            entities.forEach((ent, idx) => {
                const slotKey = ent.id || `e${idx + 1}`;
                const manualOverride = this.voiceSlotOverrides[slotKey];

                if (manualOverride && manualOverride !== 'auto') {
                    ent.gender = manualOverride;
                    ent.scale = manualOverride === 'child' ? 0.74 : (manualOverride === 'female' ? 0.96 : 1.05);
                } else {
                    const nameLower = `${ent.name || ''} ${ent.gender || ''}`.toLowerCase();
                    if (/(child|kid|baby|son|daughter|boy|girl|منداڵ|طفل)/i.test(nameLower)) {
                        ent.gender = 'child';
                        ent.scale = Math.min(ent.scale || 0.74, 0.76);
                    } else if (/(wife|woman|female|mother|mom|girl|sister|queen|ئافرەت|ژن|دایک|امرأة|زوجة)/i.test(nameLower)) {
                        ent.gender = 'female';
                        ent.scale = ent.scale || 0.96;
                    } else if (/(man|male|husband|father|dad|king|پیاو|باوک|رجل)/i.test(nameLower)) {
                        ent.gender = 'male';
                        ent.scale = ent.scale || 1.05;
                    } else {
                        if (idx === 0 && roles.hasMale) ent.gender = 'male';
                        else if (idx === 1 && roles.hasFemale) ent.gender = 'female';
                        else if (idx === 2 && roles.hasChild) ent.gender = 'child';
                    }
                }
            });

            const genderMap = {};
            entities.forEach(e => { genderMap[e.id] = e.gender || 'male'; });

            (script.acts || []).forEach(act => {
                (act.actors || []).forEach(actor => {
                    const boundRole = genderMap[actor.id] || actor.voiceType || 'male';
                    actor.voiceType = boundRole;
                    if (boundRole === 'child' && /(cry|crying|tears|sad|گریان)/i.test(`${act.subtitle || ''} ${actor.expression || ''}`)) {
                        actor.expression = 'crying';
                        act.sound = 'child_cry';
                    }
                });
            });

            return script;
        },

        async generateFullDurationScript(userPrompt, durationSec, actCount) {
            const schemaPrompt = `You are a Cinema Screenwriter & Animation Director.
The user selected a ${durationSec}-SECOND video. Generate EXACTLY ${actCount} sequential scenes ("acts") so ALL ${durationSec} seconds are filled with continuous action and natural spoken human dialogue.
CRITICAL RULES:
- Follow the user's exact dialogue instructions! If the user says "make a man ask X and make the woman say Y", write those exact questions and answers into "spokenLine" for each character!
- Assign "gender": "male" | "female" | "child" accurately to each entity ("e1", "e2", "e3") AND matching "voiceType": "male" | "female" | "child" to their actors.
- Choose the matching setting: "room" (house/office/indoor), "golden_city" or "night_city" (street/city), "forest", "space", "desert", "beach".

Return ONLY valid JSON:
{
  "setting": "room" | "night_city" | "golden_city" | "forest" | "space" | "desert" | "beach",
  "mood": "dramatic" | "happy" | "action" | "sad",
  "entities": [
    {
      "id": "e1",
      "kind": "human" | "robot" | "monster" | "car" | "rocket" | "animal",
      "gender": "male" | "female" | "child",
      "name": "Man",
      "scale": 1.05,
      "primaryColor": "#2563eb",
      "secondaryColor": "#0f172a",
      "hairColor": "#1e293b",
      "beard": false
    }
  ],
  "acts": [
    {
      "title": "Scene 1",
      "subtitle": "Narrative caption (max 62 chars)",
      "sound": "speech" | "child_cry" | "door_slam" | "footsteps" | "coin_jackpot" | "explosion",
      "actors": [
        {
          "id": "e1",
          "startX": 0.30,
          "endX": 0.36,
          "startY": 0.83,
          "endY": 0.83,
          "facing": 1,
          "pose": "argue" | "walk" | "run" | "idle" | "beg" | "point" | "celebrate" | "fall" | "cry",
          "expression": "happy" | "angry" | "crying" | "sad" | "shocked" | "neutral",
          "holding": "none" | "suitcase" | "money" | "gold_bag",
          "speaking": true,
          "voiceType": "male" | "female" | "child",
          "spokenLine": "Exact spoken line for this character"
        }
      ]
    }
  ]
}
USER PROMPT (${durationSec}s, ${actCount} Acts): "${userPrompt}"`;

            const rawKey = (window.state?.apiKey || localStorage.getItem('zw_api_key') || '').replace(/[\s"'`]/g, '').trim();
            let rawText = '';

            if (rawKey.startsWith('AIza')) {
                for (const m of ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash-latest']) {
                    try {
                        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(rawKey)}`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ parts: [{ text: schemaPrompt }] }],
                                generationConfig: { temperature: 0.7, maxOutputTokens: 4096, responseMimeType: "application/json" }
                            })
                        });
                        if (res.ok) {
                            const data = await res.json();
                            const txt = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
                            if (txt.includes('{')) {
                                rawText = txt;
                                break;
                            }
                        }
                    } catch (e) {}
                }
            } else if (rawKey.startsWith('sk-') || rawKey.startsWith('gsk_')) {
                try {
                    const isGroq = rawKey.startsWith('gsk_');
                    const url = isGroq ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
                    const model = isGroq ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';
                    const res = await fetch(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${rawKey}` },
                        body: JSON.stringify({ model, messages: [{ role: 'user', content: schemaPrompt }] })
                    });
                    if (res.ok) {
                        const data = await res.json();
                        rawText = data.choices?.[0]?.message?.content || '';
                    }
                } catch (e) {}
            }

            if (!rawText) {
                try {
                    const res = await fetch('https://text.pollinations.ai/openai', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ model: 'openai', messages: [{ role: 'user', content: schemaPrompt }] })
                    });
                    if (res.ok) {
                        const data = await res.json();
                        rawText = data.choices?.[0]?.message?.content || '';
                    }
                } catch (e) {}
            }

            if (rawText) {
                try {
                    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        const parsed = JSON.parse(jsonMatch[0]);
                        if (Array.isArray(parsed.entities) && parsed.entities.length > 0 && Array.isArray(parsed.acts) && parsed.acts.length >= 2) {
                            while (parsed.acts.length < actCount) {
                                const clone = JSON.parse(JSON.stringify(parsed.acts[parsed.acts.length - 1]));
                                clone.title = `Scene ${parsed.acts.length + 1}`;
                                parsed.acts.push(clone);
                            }
                            parsed.acts = parsed.acts.slice(0, actCount);
                            return this.enforceAccurateVoiceTypes(parsed, userPrompt);
                        }
                    }
                } catch (e) {}
            }

            return this.enforceAccurateVoiceTypes(this.buildSmartFallbackScript(userPrompt, actCount), userPrompt);
        },

        // Extracts exact "ask ... say ..." dialogue even if offline!
        buildSmartFallbackScript(promptText, actCount) {
            const roles = this.detectCharacterRolesFromPrompt(promptText);
            const p = (promptText || '').trim();
            const lower = p.toLowerCase();

            // Check if prompt has explicit conversation ("asking ... says ...")
            const askMatch = p.match(/(?:asking|asks|ask)\s+(?:a\s+|the\s+)?(?:woman|man|girl|boy|her|him)?\s*(?:for|about)?\s*([^,.]+?)(?:\s+and|\s+then|$)/i);
            const sayMatch = p.match(/(?:says|say|saying|answers|replies)\s+(?:that\s+)?(.+)$/i);

            if (roles.hasMale && roles.hasFemale) {
                const entities = [
                    { id: 'e1', kind: 'human', gender: 'male', name: 'Man', scale: 1.05, primaryColor: '#2563eb', secondaryColor: '#0f172a', hairColor: '#1e293b', beard: true },
                    { id: 'e2', kind: 'human', gender: 'female', name: 'Woman', scale: 0.96, primaryColor: '#e11d48', secondaryColor: '#4c0519', hairColor: '#451a03' }
                ];
                if (roles.hasChild) {
                    entities.push({ id: 'e3', kind: 'human', gender: 'child', name: 'Child', scale: 0.74, primaryColor: '#f59e0b', secondaryColor: '#1e293b', hairColor: '#451a03' });
                }

                const isSadDrama = /(fight|break up|broke up|cheat|cry|leave|move out|revenge|شەڕ|گریان)/i.test(lower);
                const qLine = askMatch ? askMatch[1].trim() : (isSadDrama ? 'Why did you break my trust?' : 'Can you tell me how this works?');
                const aLine = sayMatch ? sayMatch[1].trim() : (isSadDrama ? 'I am sorry, I have to leave now.' : 'It lets you build your own website and start your business!');

                const acts = [];
                for (let i = 0; i < actCount; i++) {
                    const isEven = i % 2 === 0;
                    acts.push({
                        title: `Scene ${i + 1}`,
                        subtitle: isEven ? qLine.slice(0, 60) : aLine.slice(0, 60),
                        sound: isSadDrama && roles.hasChild && i === 1 ? 'child_cry' : 'speech',
                        actors: [
                            {
                                id: 'e1',
                                startX: 0.32,
                                endX: 0.36,
                                startY: 0.83,
                                endY: 0.83,
                                facing: 1,
                                pose: isEven ? 'point' : 'idle',
                                expression: isSadDrama ? 'angry' : 'happy',
                                holding: 'none',
                                speaking: isEven,
                                voiceType: 'male',
                                spokenLine: isEven ? qLine : ''
                            },
                            {
                                id: 'e2',
                                startX: 0.62,
                                endX: 0.58,
                                startY: 0.83,
                                endY: 0.83,
                                facing: -1,
                                pose: !isEven ? 'point' : 'idle',
                                expression: isSadDrama ? 'sad' : 'happy',
                                holding: 'none',
                                speaking: !isEven,
                                voiceType: 'female',
                                spokenLine: !isEven ? aLine : ''
                            },
                            ...(roles.hasChild ? [{
                                id: 'e3',
                                startX: 0.74,
                                endX: 0.72,
                                startY: 0.83,
                                endY: 0.83,
                                facing: -1,
                                pose: isSadDrama ? 'cry' : 'idle',
                                expression: isSadDrama ? 'crying' : 'happy',
                                holding: 'none',
                                speaking: isSadDrama && i === 1,
                                voiceType: 'child',
                                spokenLine: isSadDrama && i === 1 ? 'Please stop fighting!' : ''
                            }] : [])
                        ]
                    });
                }

                return {
                    setting: 'room',
                    mood: isSadDrama ? 'dramatic' : 'happy',
                    entities,
                    acts
                };
            }

            const entities = [
                { id: 'e1', kind: 'human', gender: roles.hasFemale ? 'female' : (roles.hasChild ? 'child' : 'male'), name: 'Hero', scale: 1.05, primaryColor: '#3b82f6', secondaryColor: '#1e293b', hairColor: '#1f2937' }
            ];
            const acts = [];
            for (let i = 0; i < actCount; i++) {
                acts.push({
                    title: `Scene ${i + 1}`,
                    subtitle: p.slice(0, 60),
                    sound: 'speech',
                    actors: [{
                        id: 'e1',
                        startX: 0.30 + (i / actCount) * 0.35,
                        endX: 0.38 + (i / actCount) * 0.35,
                        startY: 0.83,
                        endY: 0.83,
                        facing: 1,
                        pose: i === actCount - 1 ? 'celebrate' : 'walk',
                        expression: 'happy',
                        holding: 'none',
                        speaking: true,
                        voiceType: entities[0].gender,
                        spokenLine: p.slice(0, 90)
                    }]
                });
            }
            return { setting: 'golden_city', mood: 'happy', entities, acts };
        },

        // =========================================================================
        // 4. UNIFIED RENDERER: ROUTES TO 2D CANVAS ENGINE OR 3D THREE.JS ENGINE
        // =========================================================================
        async renderAndRecordVideo(compositeCanvas, script, durationSec, dimMode, onTtsProgress, onFrameProgress) {
            const isVertical = this.aspectRatio === '9:16';
            const width = isVertical ? 480 : 854;
            const height = isVertical ? 854 : 480;

            if (!compositeCanvas) compositeCanvas = document.createElement('canvas');
            compositeCanvas.width = width;
            compositeCanvas.height = height;
            const compCtx = compositeCanvas.getContext('2d');

            if (!compositeCanvas.captureStream || typeof MediaRecorder === 'undefined') {
                throw new Error("Video recording is not supported on this browser.");
            }

            const stage3D = (dimMode === '3d' && window.THREE)
                ? this.buildThreeJsStage(width, height, script)
                : null;

            const entityNameMap = {};
            (script.entities || []).forEach(e => { entityNameMap[e.id] = e.name || e.gender || 'Character'; });

            const fps = 30;
            const totalFrames = fps * durationSec;
            const actCount = script.acts.length;
            const framesPerAct = totalFrames / actCount;

            let mixedStream = compositeCanvas.captureStream(fps);
            const soundSession = window.ZenoSounds
                ? window.ZenoSounds.createRecordingSession(script.mood || 'dramatic')
                : null;

            if (soundSession && soundSession.audioCtx && window.ZenoSounds.preloadHumanDialogueBuffers) {
                const voiceBuffers = await window.ZenoSounds.preloadHumanDialogueBuffers(
                    soundSession.audioCtx,
                    script.acts,
                    onTtsProgress
                );
                soundSession.setVoiceBuffers(voiceBuffers);
            }

            if (soundSession && soundSession.streamTrack) {
                mixedStream.addTrack(soundSession.streamTrack);
            }

            return await new Promise((resolve) => {
                const mimeTypes = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
                const chosenMime = mimeTypes.find(m => MediaRecorder.isTypeSupported(m)) || '';
                const recorder = chosenMime
                    ? new MediaRecorder(mixedStream, { mimeType: chosenMime, videoBitsPerSecond: 3800000 })
                    : new MediaRecorder(mixedStream);

                const chunks = [];
                recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
                recorder.onstop = () => {
                    if (soundSession) soundSession.stopAll();
                    if (stage3D && stage3D.renderer) stage3D.renderer.dispose();
                    const isMp4 = (chosenMime || '').includes('mp4');
                    resolve({
                        blob: new Blob(chunks, { type: chosenMime || 'video/webm' }),
                        extension: isMp4 ? 'mp4' : 'webm'
                    });
                };

                recorder.start(250);
                let frame = 0;

                const renderLoop = setInterval(() => {
                    if (frame >= totalFrames) {
                        clearInterval(renderLoop);
                        if (recorder.state !== 'inactive') recorder.stop();
                        return;
                    }

                    const t = frame / fps;
                    const actIdx = Math.min(actCount - 1, Math.floor(frame / framesPerAct));
                    const localFrame = Math.floor(frame - actIdx * framesPerAct);
                    const localT = localFrame / framesPerAct;
                    const currentAct = script.acts[actIdx] || script.acts[0];

                    // Play Sequential Human Voices for Characters in Current Scene
                    if (soundSession) {
                        if (localFrame === 3) {
                            const speakers = (currentAct.actors || []).filter(a => a.speaking && a.spokenLine && a.spokenLine.trim().length > 0);
                            if (speakers.length > 0 && typeof soundSession.playActDialogueSequence === 'function') {
                                soundSession.playActDialogueSequence(actIdx, speakers);
                            }
                            const snd = currentAct.sound || '';
                            if (['child_cry', 'door_slam', 'coin_jackpot', 'explosion'].includes(snd)) {
                                const cryingActor = (currentAct.actors || []).find(a => a.expression === 'crying' || a.voiceType === 'child');
                                soundSession.trigger(snd, cryingActor ? cryingActor.id : null);
                            }
                        } else if (currentAct.sound === 'footsteps' && frame % 12 === 0) {
                            soundSession.trigger('footsteps');
                        }
                    }

                    const activeVoice = soundSession && typeof soundSession.getActiveSpeakerState === 'function'
                        ? soundSession.getActiveSpeakerState()
                        : { speakerId: null, aperture: 0 };

                    if (stage3D) {
                        // === 3D RENDER PATH ===
                        this.render3DFrame(stage3D, script, currentAct, actIdx, actCount, t, localT, activeVoice);
                        compCtx.drawImage(stage3D.webglCanvas, 0, 0, width, height);
                    } else {
                        // === 2D RENDER PATH ===
                        this.render2DFrame(compCtx, width, height, script, currentAct, actIdx, t, localT, frame, activeVoice);
                    }

                    this.drawCinemaSubtitle(compCtx, currentAct.subtitle, width, height);

                    if (localT < 0.06) {
                        compCtx.fillStyle = `rgba(0,0,0,${1 - localT / 0.06})`;
                        compCtx.fillRect(0, 0, width, height);
                    }

                    frame++;
                    if (onFrameProgress && (frame % 4 === 0 || frame === totalFrames)) {
                        const speakerLabel = activeVoice.speakerId ? (entityNameMap[activeVoice.speakerId] || '') : '';
                        onFrameProgress(frame, totalFrames, actIdx, speakerLabel);
                    }
                }, 1000 / fps);
            });
        },

        // =========================================================================
        // 5. 2D SHADED CANVAS RENDER ENGINE (WHEN "2D" BUTTON IS SELECTED)
        // =========================================================================
        roundBox2D(ctx, x, y, w, h, r) {
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + w - r, y);
            ctx.quadraticCurveTo(x + w, y, x + w, y + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + r);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        },

        render2DFrame(ctx, w, h, script, currentAct, actIdx, t, localT, frame, activeVoice) {
            const groundY = h * 0.83;
            const setting = script.setting || 'room';

            ctx.save();
            const camZoom = (actIdx % 2 === 1) ? (1.03 + localT * 0.04) : (1.0 + Math.sin(t * 0.5) * 0.02);
            ctx.translate(w * 0.5, h * 0.5);
            ctx.scale(camZoom, camZoom);
            ctx.translate(-w * 0.5, -h * 0.5);

            // 2D Background Stage
            if (setting === 'room') {
                const wall = ctx.createLinearGradient(0, 0, 0, groundY);
                wall.addColorStop(0, '#1e1b4b');
                wall.addColorStop(1, '#312e81');
                ctx.fillStyle = wall;
                ctx.fillRect(0, 0, w, groundY);

                // 2D Framed Window
                ctx.fillStyle = '#38bdf8';
                ctx.fillRect(w * 0.12, h * 0.16, w * 0.20, h * 0.28);
                ctx.strokeStyle = '#f8fafc';
                ctx.lineWidth = 4;
                ctx.strokeRect(w * 0.12, h * 0.16, w * 0.20, h * 0.28);

                // 2D Sofa
                ctx.fillStyle = '#475569';
                this.roundBox2D(ctx, w * 0.36, groundY - 56, w * 0.28, 56, 10);
                ctx.fill();

                // 2D Wooden Door
                ctx.fillStyle = '#78350f';
                this.roundBox2D(ctx, w * 0.83, groundY - h * 0.46, w * 0.12, h * 0.46, 6);
                ctx.fill();

                // 2D Hardwood Floor
                ctx.fillStyle = '#92400e';
                ctx.fillRect(0, groundY, w, h - groundY);
            } else if (setting === 'forest') {
                const sky = ctx.createLinearGradient(0, 0, 0, groundY);
                sky.addColorStop(0, '#0284c7');
                sky.addColorStop(1, '#bae6fd');
                ctx.fillStyle = sky;
                ctx.fillRect(0, 0, w, groundY);
                for (let i = 0; i < 8; i++) {
                    const tx = (i + 0.5) * (w / 8);
                    ctx.fillStyle = '#451a03';
                    ctx.fillRect(tx - 7, groundY - 55, 14, 55);
                    ctx.fillStyle = '#16a34a';
                    ctx.beginPath();
                    ctx.arc(tx, groundY - 82, 34, 0, Math.PI * 2);
                    ctx.fill();
                }
                ctx.fillStyle = '#15803d';
                ctx.fillRect(0, groundY, w, h - groundY);
            } else {
                const sky = ctx.createLinearGradient(0, 0, 0, groundY);
                sky.addColorStop(0, '#090d1e');
                sky.addColorStop(1, '#1e3a8a');
                ctx.fillStyle = sky;
                ctx.fillRect(0, 0, w, groundY);
                const cols = 10;
                const bw = w / cols;
                for (let i = 0; i < cols; i++) {
                    const bh = h * (0.24 + ((i * 31) % 24) / 100);
                    ctx.fillStyle = '#0f172a';
                    ctx.fillRect(i * bw + 3, groundY - bh, bw - 6, bh);
                }
                ctx.fillStyle = '#1e293b';
                ctx.fillRect(0, groundY, w, h - groundY);
            }

            // 2D Articulated Characters
            const entityMap = {};
            (script.entities || []).forEach(e => { entityMap[e.id] = e; });

            (currentAct.actors || []).forEach((actorState, idx) => {
                const meta = entityMap[actorState.id] || script.entities[idx] || { gender: 'male', primaryColor: '#3b82f6' };
                const ease = localT * localT * (3 - 2 * localT);
                const px = (actorState.startX + (actorState.endX - actorState.startX) * ease) * w;
                const py = (actorState.startY + (actorState.endY - actorState.startY) * ease) * h;
                const isSpeaking = (activeVoice.speakerId === actorState.id);
                const mouthOpen = isSpeaking
                    ? Math.min(1, activeVoice.aperture * 1.15)
                    : (actorState.expression === 'crying' ? Math.abs(Math.sin(t * 18)) * 0.55 : 0);

                this.drawSingle2DCharacter(ctx, {
                    x: px,
                    y: py,
                    scale: meta.scale || 1.05,
                    facing: actorState.facing || 1,
                    pose: actorState.pose || 'idle',
                    expr: actorState.expression || 'neutral',
                    gender: meta.gender || 'male',
                    shirtColor: meta.primaryColor || '#2563eb',
                    pantsColor: meta.secondaryColor || '#1e293b',
                    hairColor: meta.hairColor || '#1f2937',
                    beard: Boolean(meta.beard),
                    holding: actorState.holding || 'none',
                    mouthOpen,
                    isSpeaking,
                    t,
                    frame
                });
            });

            ctx.restore();
        },

        drawSingle2DCharacter(ctx, opts) {
            const { x, y, scale, facing, pose, expr, gender, shirtColor, pantsColor, hairColor, beard, holding, mouthOpen, isSpeaking, t, frame } = opts;
            const isFemale = gender === 'female';
            const isChild = gender === 'child';
            const isMoving = pose === 'walk' || pose === 'run';
            const legAngle = isMoving ? Math.sin(t * 11) * 0.5 : 0;
            const bounceY = isMoving ? Math.abs(Math.sin(t * 11)) * 6 : (pose === 'celebrate' ? Math.abs(Math.sin(t * 10)) * 14 : 0);

            // Ground Shadow & Active Speaker Glow Ring
            ctx.save();
            ctx.fillStyle = 'rgba(0,0,0,0.45)';
            ctx.beginPath();
            ctx.ellipse(x, y + 4, 28 * scale, 8 * scale, 0, 0, Math.PI * 2);
            ctx.fill();
            if (isSpeaking) {
                ctx.strokeStyle = isFemale ? '#f43f5e' : (isChild ? '#fbbf24' : '#38bdf8');
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.ellipse(x, y + 4, (34 + mouthOpen * 8) * scale, 10 * scale, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();

            ctx.save();
            ctx.translate(x, y - bounceY);
            ctx.scale(scale * facing, scale);

            if (isFemale) {
                ctx.fillStyle = hairColor;
                this.roundBox2D(ctx, -24, -160, 32, 72, 15);
                ctx.fill();
            }

            // Legs
            [-7, 7].forEach((hipX, idx) => {
                ctx.save();
                ctx.translate(hipX, -54);
                ctx.rotate(idx === 0 ? legAngle : -legAngle);
                ctx.fillStyle = isFemale ? '#fcd34d' : pantsColor;
                this.roundBox2D(ctx, -6, 0, 12, 46, 6);
                ctx.fill();
                ctx.fillStyle = isFemale ? shirtColor : '#f8fafc';
                this.roundBox2D(ctx, -6.5, 44, 19, 10, 5);
                ctx.fill();
                ctx.restore();
            });

            // Torso
            ctx.fillStyle = shirtColor;
            if (isFemale) {
                ctx.beginPath();
                ctx.moveTo(-15, -115);
                ctx.lineTo(15, -115);
                ctx.lineTo(27, -40);
                ctx.lineTo(-27, -40);
                ctx.closePath();
                ctx.fill();
            } else {
                this.roundBox2D(ctx, -19, -115, 38, 63, 13);
                ctx.fill();
            }

            // Front Arm
            ctx.save();
            ctx.translate(11, -104);
            const armRot = isSpeaking ? (-0.9 + Math.sin(t * 14) * 0.25) : (isMoving ? -Math.sin(t * 11) * 0.45 : -0.15);
            ctx.rotate(armRot);
            ctx.fillStyle = shirtColor;
            this.roundBox2D(ctx, -5.5, 0, 11, 35, 5.5);
            ctx.fill();
            ctx.fillStyle = '#fcd34d';
            ctx.beginPath();
            ctx.arc(0, 39, 6.5, 0, Math.PI * 2);
            ctx.fill();
            if (holding === 'suitcase') {
                ctx.fillStyle = '#78350f';
                this.roundBox2D(ctx, -14, 43, 28, 20, 4);
                ctx.fill();
            }
            ctx.restore();

            // Head
            const headY = -142;
            const headR = isChild ? 25 : 23;
            ctx.fillStyle = '#fcd34d';
            ctx.beginPath();
            ctx.arc(0, headY, headR, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = hairColor;
            ctx.beginPath();
            ctx.arc(-1, headY - 4, headR + 0.8, Math.PI * 0.88, Math.PI * 2.12);
            ctx.fill();

            if (beard && !isFemale && !isChild) {
                ctx.beginPath();
                ctx.arc(3, headY + 8, 15, 0, Math.PI);
                ctx.fill();
            }

            // Eyes
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(8.5, headY - 3, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.arc(9.8, headY - 3, 2.8, 0, Math.PI * 2);
            ctx.fill();

            if (expr === 'crying') {
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(11, headY + 4 + ((t * 45) % 22), 2.6, 0, Math.PI * 2);
                ctx.fill();
            }

            // 2D Audio-Synced Mouth
            if (mouthOpen > 0.08) {
                const mh = mouthOpen * 9.5;
                ctx.fillStyle = '#4c0519';
                ctx.beginPath();
                ctx.ellipse(8, headY + 9, 7, Math.max(2.5, mh), 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(3.5, headY + 9 - Math.max(2.5, mh) + 0.8, 9, 2.5);
            } else {
                ctx.strokeStyle = isFemale ? '#be123c' : '#0f172a';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                if (expr === 'happy') ctx.arc(7, headY + 6, 7.5, 0.1 * Math.PI, 0.9 * Math.PI);
                else if (expr === 'sad' || expr === 'angry' || expr === 'crying') ctx.arc(7, headY + 14, 6.5, 1.1 * Math.PI, 1.9 * Math.PI);
                else { ctx.moveTo(3, headY + 8); ctx.lineTo(13, headY + 8); }
                ctx.stroke();
            }

            ctx.restore();
        },

        // =========================================================================
        // 6. 3D THREE.JS RENDER ENGINE (WHEN "3D" BUTTON IS SELECTED)
        // =========================================================================
        buildThreeJsStage(width, height, script) {
            const THREE = window.THREE;
            const webglCanvas = document.createElement('canvas');
            webglCanvas.width = width;
            webglCanvas.height = height;

            const renderer = new THREE.WebGLRenderer({ canvas: webglCanvas, antialias: true, preserveDrawingBuffer: true });
            renderer.setSize(width, height, false);
            renderer.shadowMap.enabled = true;

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
            camera.position.set(0, 2.5, 9.2);
            camera.lookAt(0, 1.55, 0);

            const setting = script.setting || 'room';
            scene.add(new THREE.HemisphereLight(setting === 'room' ? 0xffe4e6 : 0xbae6fd, 0x1e293b, 0.9));
            const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
            keyLight.position.set(4.5, 8.5, 6.5);
            scene.add(keyLight);

            let doorPivot = null;
            if (setting === 'room') {
                scene.background = new THREE.Color(0x1e1b4b);
                const floor = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 14), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.45 }));
                floor.position.set(0, -0.2, 0);
                scene.add(floor);

                const backWall = new THREE.Mesh(new THREE.BoxGeometry(24, 9, 0.4), new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.75 }));
                backWall.position.set(0, 4.3, -3.5);
                scene.add(backWall);

                const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 0.25), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
                winFrame.position.set(-4.2, 3.2, -3.25);
                scene.add(winFrame);

                const winGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.1, 0.3), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
                winGlass.position.set(-4.2, 3.2, -3.22);
                scene.add(winGlass);

                const sofaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
                const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.75, 1.3), sofaMat);
                sofaBase.position.set(-0.2, 0.38, -2.3);
                scene.add(sofaBase);

                const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.1, 0.35), sofaMat);
                sofaBack.position.set(-0.2, 1.1, -2.78);
                scene.add(sofaBack);

                const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.8, 0.3), new THREE.MeshStandardMaterial({ color: 0x451a03 }));
                doorFrame.position.set(4.6, 1.9, -3.25);
                scene.add(doorFrame);

                doorPivot = new THREE.Group();
                doorPivot.position.set(3.75, 0, -3.1);
                const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.6, 0.14), new THREE.MeshStandardMaterial({ color: 0x92400e }));
                doorLeaf.position.set(0.85, 1.8, 0);
                doorPivot.add(doorLeaf);
                scene.add(doorPivot);
            } else {
                scene.background = new THREE.Color(0x090d1e);
                const road = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 18), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
                road.position.set(0, -0.2, 0);
                scene.add(road);
                for (let i = -5; i <= 5; i++) {
                    const bh = 3.5 + ((Math.abs(i) * 1.3) % 3.5);
                    const bldg = new THREE.Mesh(new THREE.BoxGeometry(1.8, bh, 1.8), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
                    bldg.position.set(i * 2.3, bh / 2, -4.5);
                    scene.add(bldg);
                }
            }

            const modelMap = {};
            (script.entities || []).forEach(ent => {
                modelMap[ent.id] = this.create3DEntityRig(THREE, ent);
                scene.add(modelMap[ent.id].root);
            });

            return { THREE, renderer, scene, camera, webglCanvas, modelMap, doorPivot };
        },

        create3DEntityRig(THREE, meta) {
            const gender = meta.gender || 'male';
            const isFemale = gender === 'female';
            const isChild = gender === 'child';

            const root = new THREE.Group();
            const bodyPivot = new THREE.Group();
            root.add(bodyPivot);

            const ringGeo = new THREE.RingGeometry(0.55, 0.72, 32);
            ringGeo.rotateX(-Math.PI / 2);
            const speakerRing = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
                color: isFemale ? 0xf43f5e : (isChild ? 0xfbbf24 : 0x38bdf8),
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.85
            }));
            speakerRing.position.y = 0.02;
            speakerRing.visible = false;
            root.add(speakerRing);

            const primaryMat = new THREE.MeshStandardMaterial({ color: meta.primaryColor || '#2563eb', roughness: 0.45 });
            const secondaryMat = new THREE.MeshStandardMaterial({ color: meta.secondaryColor || '#1e293b', roughness: 0.55 });
            const skinMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.4 });
            const hairMat = new THREE.MeshStandardMaterial({ color: meta.hairColor || '#1f2937', roughness: 0.6 });

            const legMat = isFemale ? skinMat : secondaryMat;
            const shoeMat = new THREE.MeshStandardMaterial({ color: isFemale ? (meta.primaryColor || '#e11d48') : 0xf8fafc });

            const makeLeg = (xOffset) => {
                const pivot = new THREE.Group();
                pivot.position.set(xOffset, 0.96, 0);
                const legMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.88, 16), legMat);
                legMesh.position.y = -0.44;
                pivot.add(legMesh);
                const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.38), shoeMat);
                shoe.position.set(0, -0.88, 0.06);
                pivot.add(shoe);
                return pivot;
            };
            const leftLegPivot = makeLeg(-0.19);
            const rightLegPivot = makeLeg(0.19);
            bodyPivot.add(leftLegPivot);
            bodyPivot.add(rightLegPivot);

            if (isFemale) {
                const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.56, 20), primaryMat);
                bodice.position.y = 1.68;
                bodyPivot.add(bodice);
                const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.52, 0.65, 24), primaryMat);
                skirt.position.y = 1.12;
                bodyPivot.add(skirt);
            } else {
                const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.29, 0.96, 20), primaryMat);
                torso.position.y = 1.46;
                bodyPivot.add(torso);
            }

            const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.22, 16), skinMat);
            neck.position.y = 2.02;
            bodyPivot.add(neck);

            const makeArm = (xOffset) => {
                const pivot = new THREE.Group();
                pivot.position.set(xOffset, 1.88, 0);
                const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.72, 14), primaryMat);
                sleeve.position.y = -0.36;
                pivot.add(sleeve);
                const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), skinMat);
                hand.position.y = -0.76;
                pivot.add(hand);
                return pivot;
            };
            const leftArmPivot = makeArm(-0.42);
            const rightArmPivot = makeArm(0.42);
            bodyPivot.add(leftArmPivot);
            bodyPivot.add(rightArmPivot);

            const headGroup = new THREE.Group();
            headGroup.position.y = 2.42;
            bodyPivot.add(headGroup);

            const headRadius = isChild ? 0.38 : 0.35;
            headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(headRadius, 28, 28), skinMat));

            const hairCap = new THREE.Mesh(new THREE.SphereGeometry(headRadius * 1.04, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
            hairCap.position.y = 0.03;
            headGroup.add(hairCap);

            if (isFemale) {
                const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.95, 20), hairMat);
                longHair.position.set(0, -0.32, -0.14);
                headGroup.add(longHair);
            } else if (meta.beard && !isChild) {
                headGroup.add(new THREE.Mesh(new THREE.SphereGeometry(headRadius * 1.01, 20, 20, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), hairMat));
            }

            [-0.12, 0.12].forEach(ex => {
                const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
                eyeWhite.position.set(ex, 0.05, headRadius * 0.88);
                headGroup.add(eyeWhite);
                const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), new THREE.MeshBasicMaterial({ color: 0x090a0f }));
                pupil.position.set(ex, 0.05, headRadius * 0.98);
                headGroup.add(pupil);
            });

            const tearsGroup = new THREE.Group();
            const tearMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            const tearL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), tearMat);
            tearL.position.set(-0.13, -0.06, headRadius * 0.95);
            const tearR = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 10), tearMat);
            tearR.position.set(0.13, -0.06, headRadius * 0.95);
            tearsGroup.add(tearL, tearR);
            tearsGroup.visible = false;
            headGroup.add(tearsGroup);

            const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 16), new THREE.MeshBasicMaterial({ color: 0x4c0519 }));
            mouthCavity.scale.set(1.25, 0.25, 0.65);
            mouthCavity.position.set(0, -0.13, headRadius * 0.88);
            headGroup.add(mouthCavity);

            const teethMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff }));
            teethMesh.position.set(0, -0.10, headRadius * 0.92);
            headGroup.add(teethMesh);

            const jawPivot = new THREE.Group();
            jawPivot.position.set(0, -0.11, headRadius * 0.65);
            const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.058, 0.14), new THREE.MeshStandardMaterial({ color: isFemale ? 0xe11d48 : 0xd97706 }));
            lowerLip.position.set(0, -0.03, 0.10);
            jawPivot.add(lowerLip);
            headGroup.add(jawPivot);

            const baseScale = meta.scale || (isChild ? 0.74 : (isFemale ? 0.96 : 1.05));
            root.scale.set(baseScale, baseScale, baseScale);

            return { root, bodyPivot, speakerRing, leftLegPivot, rightLegPivot, leftArmPivot, rightArmPivot, headGroup, jawPivot, mouthCavity, tearsGroup };
        },

        render3DFrame(stage3D, script, currentAct, actIdx, actCount, t, localT, activeVoice) {
            const camAngle = Math.sin(t * 0.45) * 0.16;
            const camZoomZ = (actIdx % 2 === 1) ? (8.3 - localT * 0.5) : 9.1;
            stage3D.camera.position.set(Math.sin(camAngle) * 1.4, 2.55, camZoomZ);
            stage3D.camera.lookAt(0, 1.5, 0);

            if (stage3D.doorPivot) {
                const shouldOpenDoor = (currentAct.sound === 'door_slam' || actIdx >= Math.floor(actCount * 0.6));
                const targetDoorRot = shouldOpenDoor ? -1.25 : 0;
                stage3D.doorPivot.rotation.y += (targetDoorRot - stage3D.doorPivot.rotation.y) * 0.12;
            }

            (currentAct.actors || []).forEach((actorState, idx) => {
                const rig = stage3D.modelMap[actorState.id];
                if (!rig) return;

                const ease = localT * localT * (3 - 2 * localT);
                const normX = actorState.startX + (actorState.endX - actorState.startX) * ease;
                rig.root.position.set((normX - 0.5) * 8.8, 0, (idx - 1) * 0.35);
                rig.root.rotation.y = (actorState.facing || 1) >= 0 ? Math.PI * 0.42 : -Math.PI * 0.42;

                const isSpeaking = (activeVoice.speakerId === actorState.id);
                const pose = actorState.pose || 'idle';
                const expr = actorState.expression || 'neutral';
                const isWalking = pose === 'walk' || pose === 'run';

                if (rig.speakerRing) {
                    rig.speakerRing.visible = isSpeaking;
                    if (isSpeaking) {
                        const ringPulse = 1.0 + activeVoice.aperture * 0.35;
                        rig.speakerRing.scale.set(ringPulse, ringPulse, 1);
                    }
                }

                if (rig.leftLegPivot && rig.rightLegPivot) {
                    if (isWalking) {
                        rig.leftLegPivot.rotation.x = Math.sin(t * 10) * 0.65;
                        rig.rightLegPivot.rotation.x = -Math.sin(t * 10) * 0.65;
                        rig.bodyPivot.position.y = Math.abs(Math.sin(t * 10)) * 0.08;
                    } else {
                        rig.leftLegPivot.rotation.x = 0;
                        rig.rightLegPivot.rotation.x = 0;
                        rig.bodyPivot.position.y = Math.sin(t * 3) * 0.015;
                    }
                }

                if (rig.leftArmPivot && rig.rightArmPivot) {
                    if (isSpeaking && !isWalking) {
                        rig.rightArmPivot.rotation.x = -0.85 + Math.sin(t * 14) * 0.32;
                        rig.leftArmPivot.rotation.x = -0.45 + Math.cos(t * 12) * 0.22;
                    } else if (isWalking) {
                        rig.rightArmPivot.rotation.x = Math.sin(t * 10) * 0.55;
                        rig.leftArmPivot.rotation.x = -Math.sin(t * 10) * 0.55;
                    } else {
                        rig.rightArmPivot.rotation.x = 0;
                        rig.leftArmPivot.rotation.x = 0;
                    }
                }

                if (rig.headGroup) {
                    rig.headGroup.rotation.x = isSpeaking ? Math.sin(t * 12) * 0.08 : 0;
                    rig.headGroup.rotation.y = isSpeaking ? Math.sin(t * 6) * 0.06 : (activeVoice.speakerId ? 0.12 : 0);
                }

                if (rig.tearsGroup) {
                    rig.tearsGroup.visible = (expr === 'crying');
                    if (expr === 'crying') rig.tearsGroup.position.y = -((t * 0.4) % 0.22);
                }

                const mouthOpen = isSpeaking
                    ? Math.min(1, activeVoice.aperture * 1.15)
                    : (expr === 'crying' ? Math.abs(Math.sin(t * 18)) * 0.55 : 0);

                if (rig.jawPivot) rig.jawPivot.rotation.x = mouthOpen * 0.58;
                if (rig.mouthCavity) rig.mouthCavity.scale.y = 0.22 + mouthOpen * 1.45;
            });

            stage3D.renderer.render(stage3D.scene, stage3D.camera);
        },

        drawCinemaSubtitle(ctx, text, w, h) {
            if (!text) return;
            ctx.save();
            ctx.font = 'bold 18px Segoe UI, sans-serif';
            const maxW = w * 0.86;
            const words = String(text).split(' ');
            const lines = [];
            let cur = '';
            for (const wd of words) {
                const test = cur ? `${cur} ${wd}` : wd;
                if (ctx.measureText(test).width > maxW && cur) {
                    lines.push(cur);
                    cur = wd;
                } else {
                    cur = test;
                }
            }
            if (cur) lines.push(cur);

            const show = lines.slice(0, 2);
            const boxH = show.length * 24 + 14;
            const boxY = h - boxH - 14;

            ctx.fillStyle = 'rgba(6, 8, 16, 0.82)';
            this.roundBox2D(ctx, w * 0.06, boxY, w * 0.88, boxH, 12);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            show.forEach((ln, idx) => {
                ctx.fillText(ln, w / 2, boxY + 22 + idx * 24);
            });
            ctx.restore();
        },

        renderCompletedVideoPlayer(cardWrap, videoUrl, promptText, ext, durationSec, dimMode) {
            const fileName = `zoneweb-${durationSec}s-${dimMode}-video.${ext}`;
            window.__lastGeneratedVideoUrl = videoUrl;
            window.__lastGeneratedVideoPrompt = promptText;

            cardWrap.innerHTML = `
                <div class="w-full max-w-[94%] rounded-2xl p-4 card-bg border border-fuchsia-500/40 shadow-2xl space-y-3">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-2">
                            ${this.getCustomLogoSvg(18)}
                            <span class="text-xs md:text-sm font-extrabold text-white">${dimMode.toUpperCase()} Human-Voice Video Ready</span>
                        </div>
                        <span class="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">${durationSec}.0s • ${dimMode.toUpperCase()} • HUMAN TTS</span>
                    </div>

                    <p class="text-xs text-gray-300">Scene: <b class="text-white">${promptText.replace(/</g, '&lt;')}</b></p>

                    <div class="rounded-2xl overflow-hidden border border-white/15 bg-black shadow-xl flex justify-center">
                        <video src="${videoUrl}" controls autoplay loop playsinline class="w-full max-h-96 object-contain bg-black"></video>
                    </div>

                    <div class="flex flex-wrap gap-2 pt-1">
                        <a href="${videoUrl}" download="${fileName}" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow transition">
                            <i class="fa-solid fa-download"></i> Download ${durationSec}s ${dimMode.toUpperCase()} Video
                        </a>
                        <button onclick="window.ZenoVideo.embedVideoIntoCurrentWebsite()" class="px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow transition">
                            <i class="fa-solid fa-plus-circle"></i> Add Video to Website
                        </button>
                    </div>
                </div>
            `;
        },

        embedVideoIntoCurrentWebsite() {
            if (!window.__lastGeneratedVideoUrl) return;
            const videoSection = `
            <section class="max-w-4xl mx-auto my-8 px-4 relative z-20">
                <div class="rounded-3xl overflow-hidden border border-white/15 bg-zinc-950 p-4 shadow-2xl text-center">
                    <h3 class="text-lg font-extrabold text-white mb-3">${(window.__lastGeneratedVideoPrompt || 'Featured AI Video').replace(/</g, '&lt;')}</h3>
                    <video src="${window.__lastGeneratedVideoUrl}" controls playsinline class="w-full rounded-2xl max-h-[480px] bg-black mx-auto"></video>
                </div>
            </section>`;

            if (window.state?.currentSiteHtml) {
                let updated = window.state.currentSiteHtml;
                if (updated.includes('</body>')) {
                    updated = updated.replace(/<\/body>/i, `${videoSection}\n</body>`);
                } else {
                    updated += videoSection;
                }
                window.state.currentSiteHtml = updated;
                localStorage.setItem('zw_current_site_html', updated);
                if (typeof window.updatePublicLinkUI === 'function') {
                    window.updatePublicLinkUI(window.state.currentSiteName || 'website', updated);
                }
                if (typeof window.openPreviewModal === 'function') {
                    window.openPreviewModal();
                }
            } else {
                alert("Please build or select a website first, then click Add Video to Website!");
            }
        }
    };

    ZenoVideo.init();
})();
