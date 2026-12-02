/**
 * ZENO-SOUNDS.JS - Full Neural Human TTS & Sound Engine
 * Preserves authentic human voices (Male, Female, Child) across video playback and replays,
 * with strong, clear male voice output and clean audio stream recording.
 */
(function () {
    const ZenoSounds = {
        tiktokVoices: {
            male: 'en_us_006',
            female: 'en_us_001',
            child: 'en_us_002'
        },

        geminiVoices: {
            male: 'Charon',
            female: 'Aoede',
            child: 'Leda'
        },

        openaiVoices: {
            male: 'onyx',
            female: 'nova',
            child: 'shimmer'
        },

        init() {
            window.ZenoSounds = this;
            if ('speechSynthesis' in window) {
                try { window.speechSynthesis.getVoices(); } catch (e) {}
            }
            console.log("ZenoSounds Full Human TTS & Audio Engine Ready.");
        },

        decodeLinear16PcmToAudioBuffer(audioCtx, base64Data, mimeType = '') {
            const rateMatch = String(mimeType).match(/rate=(\d+)/i);
            const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;

            const binaryStr = atob(base64Data);
            const len = binaryStr.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
            }

            const sampleCount = Math.floor(bytes.byteLength / 2);
            const view = new DataView(bytes.buffer);
            const float32 = new Float32Array(sampleCount);
            for (let i = 0; i < sampleCount; i++) {
                float32[i] = view.getInt16(i * 2, true) / 32768.0;
            }

            const audioBuffer = audioCtx.createBuffer(1, sampleCount, sampleRate);
            audioBuffer.copyToChannel(float32, 0);
            return audioBuffer;
        },

        async decodeBase64AudioToBuffer(audioCtx, base64Str) {
            const cleanB64 = String(base64Str).replace(/^data:audio\/[^;]+;base64,/, '').trim();
            const bin = atob(cleanB64);
            const len = bin.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
                bytes[i] = bin.charCodeAt(i);
            }
            const copyBuf = bytes.buffer.slice(0);
            return await audioCtx.decodeAudioData(copyBuf);
        },

        pickBestBrowserVoice(role) {
            if (!('speechSynthesis' in window)) return null;
            const voices = window.speechSynthesis.getVoices() || [];
            if (!voices.length) return null;

            const enVoices = voices.filter(v => /^en/i.test(v.lang));
            const pool = enVoices.length ? enVoices : voices;

            if (role === 'male') {
                return pool.find(v => /male|daniel|david|arthur|alex|ryan|guy|george|mark|james|paul|thomas/i.test(v.name)) || pool[0];
            }
            if (role === 'female') {
                return pool.find(v => /female|samantha|victoria|karen|zira|aria|jenny|olivia|emma|ava/i.test(v.name)) || pool[1] || pool[0];
            }
            return pool.find(v => /child|kid|junior|samantha|moira|aria/i.test(v.name)) || pool[0];
        },

        async fetchHumanTtsBuffer(audioCtx, voiceType, text) {
            const cleanText = String(text || '').replace(/["*#]/g, '').trim().slice(0, 160);
            if (!cleanText || !audioCtx) return null;

            const role = (voiceType === 'female' || voiceType === 'child') ? voiceType : 'male';
            const rawKey = (window.state?.apiKey || localStorage.getItem('zw_api_key') || '').replace(/[\s"'`]/g, '').trim();

            // 1. Google Gemini Native Human Audio
            if (rawKey.startsWith('AIza')) {
                const geminiVoice = this.geminiVoices[role] || 'Charon';
                for (const model of ['gemini-2.5-flash', 'gemini-2.0-flash']) {
                    try {
                        const controller = new AbortController();
                        const timer = setTimeout(() => controller.abort(), 7000);
                        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(rawKey)}`;
                        const res = await fetch(url, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                contents: [{ parts: [{ text: `Read aloud naturally with clear human expression: ${cleanText}` }] }],
                                generationConfig: {
                                    responseModalities: ['AUDIO'],
                                    speechConfig: {
                                        voiceConfig: {
                                            prebuiltVoiceConfig: { voiceName: geminiVoice }
                                        }
                                    }
                                }
                            }),
                            signal: controller.signal
                        });
                        clearTimeout(timer);

                        if (res.ok) {
                            const data = await res.json();
                            const parts = data.candidates?.[0]?.content?.parts || [];
                            for (const p of parts) {
                                const inline = p.inlineData || p.inline_data;
                                if (inline && inline.data) {
                                    const mime = inline.mimeType || inline.mime_type || '';
                                    const buf = (mime.includes('pcm') || mime.includes('L16'))
                                        ? this.decodeLinear16PcmToAudioBuffer(audioCtx, inline.data, mime)
                                        : await this.decodeBase64AudioToBuffer(audioCtx, inline.data);
                                    if (buf) {
                                        buf.__playbackRate = role === 'male' ? 0.94 : (role === 'child' ? 1.15 : 1.02);
                                        return buf;
                                    }
                                }
                            }
                        }
                    } catch (e) {}
                }
            }

            // 2. OpenAI Neural TTS
            if (rawKey.startsWith('sk-') && !rawKey.startsWith('sk-ant-') && !rawKey.startsWith('sk-or-')) {
                try {
                    const oaVoice = this.openaiVoices[role] || 'onyx';
                    const res = await fetch('https://api.openai.com/v1/audio/speech', {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${rawKey}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({ model: 'tts-1', voice: oaVoice, input: cleanText })
                    });
                    if (res.ok) {
                        const arr = await res.arrayBuffer();
                        const buf = await audioCtx.decodeAudioData(arr);
                        buf.__playbackRate = role === 'male' ? 0.94 : 1.0;
                        return buf;
                    }
                } catch (e) {}
            }

            // 3. TikTok Neural Human TTS
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 5500);
                const ttVoice = this.tiktokVoices[role] || 'en_us_006';
                const res = await fetch('https://tiktok-tts.weilnet.workers.dev/api/generation', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ text: cleanText, voice: ttVoice }),
                    signal: controller.signal
                });
                clearTimeout(timer);

                if (res.ok) {
                    const data = await res.json();
                    if (data && data.data) {
                        const buf = await this.decodeBase64AudioToBuffer(audioCtx, data.data);
                        buf.__playbackRate = role === 'male' ? 0.94 : (role === 'child' ? 1.15 : 1.02);
                        return buf;
                    }
                }
            } catch (e) {}

            // 4. Google Neural TTS MP3 Relay
            const isArabicScript = /[\u0600-\u06FF]/.test(cleanText);
            const tl = isArabicScript ? 'ar' : 'en';
            const rawGoogleTts = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${tl}&client=tw-ob&q=${encodeURIComponent(cleanText)}`;
            const relayUrls = [
                `https://api.allorigins.win/raw?url=${encodeURIComponent(rawGoogleTts)}`,
                `https://corsproxy.io/?${encodeURIComponent(rawGoogleTts)}`
            ];

            for (const rUrl of relayUrls) {
                try {
                    const controller = new AbortController();
                    const timer = setTimeout(() => controller.abort(), 5500);
                    const res = await fetch(rUrl, { signal: controller.signal });
                    clearTimeout(timer);
                    if (res.ok) {
                        const arr = await res.arrayBuffer();
                        if (arr && arr.byteLength > 800) {
                            const buf = await audioCtx.decodeAudioData(arr);
                            buf.__playbackRate = role === 'male' ? 0.87 : (role === 'child' ? 1.22 : 1.04);
                            return buf;
                        }
                    }
                } catch (e) {}
            }

            return null;
        },

        async preloadHumanDialogueBuffers(audioCtx, acts, onProgress) {
            const buffers = {};
            if (!audioCtx || !Array.isArray(acts)) return buffers;

            const tasks = [];
            acts.forEach((act, aIdx) => {
                (act.actors || []).forEach((actor) => {
                    if (actor.speaking && actor.spokenLine && actor.spokenLine.trim().length > 0) {
                        tasks.push({
                            key: `${aIdx}_${actor.id}`,
                            voiceType: actor.voiceType || 'male',
                            text: actor.spokenLine.trim()
                        });
                    }
                });
            });

            let completed = 0;
            for (let i = 0; i < tasks.length; i += 2) {
                const batch = tasks.slice(i, i + 2);
                await Promise.all(batch.map(async (item) => {
                    const buf = await this.fetchHumanTtsBuffer(audioCtx, item.voiceType, item.text);
                    if (buf) {
                        buffers[item.key] = buf;
                    }
                    completed++;
                    if (onProgress) onProgress(completed, tasks.length);
                }));
            }

            return buffers;
        },

        createRecordingSession(mood = 'dramatic') {
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                const ctx = new AudioCtx();
                if (ctx.state === 'suspended') ctx.resume().catch(() => {});

                const dest = ctx.createMediaStreamDestination();
                const master = ctx.createGain();
                master.gain.value = 0.9;
                master.connect(dest);
                master.connect(ctx.destination);

                const session = this.createSoundSession(ctx, master, mood, true, {});
                session.audioCtx = ctx;
                session.streamTrack = dest.stream.getAudioTracks()[0] || null;
                return session;
            } catch (e) {
                return null;
            }
        },

        createSoundSession(ctx, masterGain, mood, withBackgroundScore, preloadedBuffers = {}) {
            const voiceGain = ctx.createGain();
            voiceGain.gain.value = 1.65;

            const voiceAnalyser = ctx.createAnalyser();
            voiceAnalyser.fftSize = 256;
            const timeDomainData = new Uint8Array(voiceAnalyser.frequencyBinCount);

            voiceGain.connect(voiceAnalyser);
            voiceAnalyser.connect(masterGain);

            let bgOsc1 = null;
            let bgOsc2 = null;
            let voiceBuffers = preloadedBuffers || {};

            let activeSpeakerId = null;
            let activeSpeechEndTime = 0;
            let currentSourceNode = null;
            let queueAbortToken = 0;

            if (withBackgroundScore) {
                bgOsc1 = ctx.createOscillator();
                bgOsc2 = ctx.createOscillator();
                const bgGain = ctx.createGain();

                bgOsc1.type = 'sine';
                bgOsc2.type = 'sine';
                bgOsc1.frequency.value = mood === 'action' ? 98.00 : (mood === 'sad' || mood === 'dramatic' ? 130.81 : 146.83);
                bgOsc2.frequency.value = mood === 'action' ? 146.83 : (mood === 'sad' || mood === 'dramatic' ? 155.56 : 220.00);
                bgGain.gain.value = 0.014;

                bgOsc1.connect(bgGain);
                bgOsc2.connect(bgGain);
                bgGain.connect(masterGain);
                bgOsc1.start();
                bgOsc2.start();
            }

            const foley = {
                child_cry() {
                    const now = ctx.currentTime;
                    for (let i = 0; i < 4; i++) {
                        const t0 = now + i * 0.45;
                        const t1 = t0 + 0.36;
                        const osc = ctx.createOscillator();
                        osc.type = 'triangle';
                        osc.frequency.setValueAtTime(340, t0);
                        osc.frequency.linearRampToValueAtTime(420, t0 + 0.12);
                        osc.frequency.exponentialRampToValueAtTime(270, t1);

                        const lp = ctx.createBiquadFilter();
                        lp.type = 'lowpass';
                        lp.frequency.value = 950;

                        const g = ctx.createGain();
                        g.gain.setValueAtTime(0.001, t0);
                        g.gain.linearRampToValueAtTime(0.28, t0 + 0.06);
                        g.gain.exponentialRampToValueAtTime(0.001, t1);

                        osc.connect(lp);
                        lp.connect(g);
                        g.connect(voiceGain);
                        osc.start(t0);
                        osc.stop(t1 + 0.01);
                    }
                },
                footsteps() {
                    const now = ctx.currentTime;
                    const o = ctx.createOscillator();
                    const g = ctx.createGain();
                    o.type = 'sine';
                    o.frequency.setValueAtTime(110, now);
                    o.frequency.exponentialRampToValueAtTime(36, now + 0.09);
                    g.gain.setValueAtTime(0.24, now);
                    g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
                    o.connect(g);
                    g.connect(masterGain);
                    o.start(now);
                    o.stop(now + 0.10);
                },
                door_slam() {
                    const now = ctx.currentTime;
                    const len = Math.floor(ctx.sampleRate * 0.28);
                    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                    const data = buf.getChannelData(0);
                    for (let i = 0; i < len; i++) {
                        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.06));
                    }
                    const src = ctx.createBufferSource();
                    src.buffer = buf;
                    const filter = ctx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.value = 240;
                    const g = ctx.createGain();
                    g.gain.setValueAtTime(0.55, now);
                    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
                    src.connect(filter);
                    filter.connect(g);
                    g.connect(masterGain);
                    src.start(now);
                },
                coin_jackpot() {
                    [987.77, 1318.51, 1567.98].forEach((f, idx) => {
                        const t0 = ctx.currentTime + idx * 0.08;
                        const o = ctx.createOscillator();
                        const g = ctx.createGain();
                        o.type = 'sine';
                        o.frequency.setValueAtTime(f, t0);
                        g.gain.setValueAtTime(0.25, t0);
                        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
                        o.connect(g);
                        g.connect(masterGain);
                        o.start(t0);
                        o.stop(t0 + 0.31);
                    });
                },
                explosion() {
                    const now = ctx.currentTime;
                    const len = Math.floor(ctx.sampleRate * 0.5);
                    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
                    const data = buf.getChannelData(0);
                    for (let i = 0; i < len; i++) {
                        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.15));
                    }
                    const src = ctx.createBufferSource();
                    src.buffer = buf;
                    const filter = ctx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.value = 320;
                    const g = ctx.createGain();
                    g.gain.setValueAtTime(0.55, now);
                    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
                    src.connect(filter);
                    filter.connect(g);
                    g.connect(masterGain);
                    src.start(now);
                }
            };

            const speakForCharacter = (actorId, voiceType, lineText, bufferKey) => {
                return new Promise((resolve) => {
                    try {
                        if (currentSourceNode) {
                            try { currentSourceNode.stop(); } catch (e) {}
                            currentSourceNode = null;
                        }
                    } catch (e) {}

                    const role = (voiceType === 'female' || voiceType === 'child') ? voiceType : 'male';
                    activeSpeakerId = actorId;

                    if (bufferKey && voiceBuffers[bufferKey]) {
                        try {
                            const buf = voiceBuffers[bufferKey];
                            const rate = buf.__playbackRate || (role === 'male' ? 0.90 : 1.0);
                            const durSec = buf.duration / rate;
                            activeSpeechEndTime = ctx.currentTime + durSec;

                            const src = ctx.createBufferSource();
                            src.buffer = buf;
                            src.playbackRate.value = rate;
                            src.connect(voiceGain);
                            currentSourceNode = src;

                            src.onended = () => {
                                if (activeSpeakerId === actorId) activeSpeakerId = null;
                                currentSourceNode = null;
                                resolve();
                            };

                            src.start(ctx.currentTime);
                            setTimeout(() => {
                                if (activeSpeakerId === actorId) activeSpeakerId = null;
                                resolve();
                            }, Math.ceil(durSec * 1000) + 120);
                            return;
                        } catch (e) {}
                    }

                    const fallbackDur = Math.min(2.6, Math.max(1.3, (lineText || '').length * 0.06));
                    activeSpeechEndTime = ctx.currentTime + fallbackDur;
                    if ('speechSynthesis' in window && lineText) {
                        try {
                            window.speechSynthesis.cancel();
                            const utter = new SpeechSynthesisUtterance(lineText);
                            const matchedVoice = ZenoSounds.pickBestBrowserVoice(role);
                            if (matchedVoice) utter.voice = matchedVoice;
                            utter.pitch = role === 'child' ? 1.52 : (role === 'female' ? 1.18 : 0.70);
                            utter.rate = role === 'male' ? 0.92 : 1.0;
                            utter.volume = 1.0;
                            window.speechSynthesis.speak(utter);
                        } catch (e) {}
                    }
                    setTimeout(() => {
                        if (activeSpeakerId === actorId) activeSpeakerId = null;
                        resolve();
                    }, Math.ceil(fallbackDur * 1000) + 100);
                });
            };

            return {
                streamTrack: null,
                setVoiceBuffers(bufMap) {
                    voiceBuffers = bufMap || {};
                },
                speakForCharacter,
                async playActDialogueSequence(actIdx, speakers) {
                    const myToken = ++queueAbortToken;
                    for (let i = 0; i < speakers.length; i++) {
                        if (myToken !== queueAbortToken) break;
                        const sp = speakers[i];
                        await speakForCharacter(
                            sp.id,
                            sp.voiceType || 'male',
                            sp.spokenLine,
                            `${actIdx}_${sp.id}`
                        );
                        if (myToken !== queueAbortToken) break;
                        await new Promise(r => setTimeout(r, 140));
                    }
                },
                trigger(soundName, actorIdForFoley = null) {
                    try {
                        if (soundName === 'child_cry' && actorIdForFoley) {
                            activeSpeakerId = actorIdForFoley;
                            activeSpeechEndTime = ctx.currentTime + 1.8;
                            setTimeout(() => {
                                if (activeSpeakerId === actorIdForFoley) activeSpeakerId = null;
                            }, 1850);
                        }
                        if (typeof foley[soundName] === 'function') {
                            foley[soundName]();
                        }
                    } catch (e) {}
                },
                getActiveSpeakerState() {
                    let aperture = 0;
                    try {
                        voiceAnalyser.getByteTimeDomainData(timeDomainData);
                        let sumSq = 0;
                        for (let i = 0; i < timeDomainData.length; i++) {
                            const v = (timeDomainData[i] - 128) / 128;
                            sumSq += v * v;
                        }
                        const rms = Math.sqrt(sumSq / timeDomainData.length);
                        aperture = Math.min(1, rms * 8.0);
                    } catch (e) {}

                    const stillSpeaking = activeSpeakerId && (ctx.currentTime <= activeSpeechEndTime + 0.05);
                    return {
                        speakerId: stillSpeaking ? activeSpeakerId : null,
                        aperture: stillSpeaking ? Math.max(aperture, 0.3) : 0
                    };
                },
                stopAll() {
                    queueAbortToken++;
                    activeSpeakerId = null;
                    try {
                        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
                        if (currentSourceNode) currentSourceNode.stop();
                        if (bgOsc1) bgOsc1.stop();
                        if (bgOsc2) bgOsc2.stop();
                        ctx.close();
                    } catch (e) {}
                }
            };
        }
    };

    ZenoSounds.init();
})();
