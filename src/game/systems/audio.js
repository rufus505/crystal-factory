/* Audio subsystem for CRYSTAL FACTORY. Keeps Web Audio optional and non-blocking. */

export function ensureAudioContext(scene) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;

    scene.audioContext ??= new AudioContextClass();
    if (scene.audioContext.state === 'closed') return null;

    if (!scene.audioMasterGain) {
      scene.audioMasterGain = scene.audioContext.createGain();
      scene.audioMasterGain.gain.value = 0.8;
      scene.audioMasterGain.connect(scene.audioContext.destination);
    }

    if (scene.audioContext.state === 'suspended') {
      scene.audioContext.resume().catch(() => {
        // Audio is optional; a resume failure must never interrupt gameplay.
      });
    }
    return scene.audioContext;
  }

export function startBgm(scene) {
    if (!scene.bgmEnabled || scene.bgmNodes.length) return;
    try {
      const context = ensureAudioContext(scene);
      if (!context) return;

      const now = context.currentTime;
      const master = context.createGain();
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, now);
      filter.Q.setValueAtTime(0.65, now);
      master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(0.18 * scene.bgmVolume, now + 3.5);
      filter.connect(master);
      master.connect(context.destination);

      // Evolving Crystal: a calm, original ambient bed that gradually gains detail.
      const padNotes = [
        { frequency: 146.83, gain: 0.20, detune: -3 },
        { frequency: 220.00, gain: 0.14, detune: 2 },
        { frequency: 293.66, gain: 0.10, detune: -2 },
        { frequency: 349.23, gain: 0.065, detune: 3 },
      ];
      const nodes = [master, filter];
      for (const note of padNotes) {
        const oscillator = context.createOscillator();
        const voiceGain = context.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(note.frequency, now);
        oscillator.detune.setValueAtTime(note.detune, now);
        voiceGain.gain.setValueAtTime(note.gain, now);
        oscillator.connect(voiceGain);
        voiceGain.connect(filter);
        oscillator.start(now);
        nodes.push(oscillator, voiceGain);
      }

      const lfo = context.createOscillator();
      const lfoGain = context.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.028, now);
      lfoGain.gain.setValueAtTime(220, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);
      nodes.push(lfo, lfoGain);

      scene.bgmGain = master;
      scene.bgmNodes = nodes;
      scene.bgmStartedAt = now;
      scene.bgmStep = 0;

      const melody = [293.66, 349.23, 440.00, 523.25, 587.33, 523.25, 440.00, 349.23];
      const playEvolvingNote = () => {
        if (!scene.audioContext || scene.audioContext.state === 'closed' || !scene.bgmNodes.length) return;
        const elapsed = scene.audioContext.currentTime - scene.bgmStartedAt;
        const beatNow = scene.audioContext.currentTime;
        const note = melody[scene.bgmStep % melody.length];
        const layers = elapsed >= 36 ? 3 : elapsed >= 18 ? 2 : 1;

        const addTone = (frequency, volume, duration, detune = 0) => {
          const oscillator = context.createOscillator();
          const voiceGain = context.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(frequency, beatNow);
          oscillator.detune.setValueAtTime(detune, beatNow);
          voiceGain.gain.setValueAtTime(0.0001, beatNow);
          voiceGain.gain.linearRampToValueAtTime(volume, beatNow + 0.12);
          voiceGain.gain.exponentialRampToValueAtTime(0.0001, beatNow + duration);
          oscillator.connect(voiceGain);
          voiceGain.connect(filter);
          oscillator.onended = () => {
            try { oscillator.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
            try { voiceGain.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
            const oscillatorIndex = scene.bgmNodes.indexOf(oscillator);
            if (oscillatorIndex >= 0) scene.bgmNodes.splice(oscillatorIndex, 1);
            const gainIndex = scene.bgmNodes.indexOf(voiceGain);
            if (gainIndex >= 0) scene.bgmNodes.splice(gainIndex, 1);
          };
          oscillator.start(beatNow);
          oscillator.stop(beatNow + duration + 0.05);
          scene.bgmNodes.push(oscillator, voiceGain);
        };

        addTone(note, 0.045 * scene.bgmVolume, 2.1);
        if (layers >= 2 && scene.bgmStep % 2 === 0) {
          addTone(note * 2, 0.022 * scene.bgmVolume, 1.6, 2);
        }
        if (layers >= 3 && scene.bgmStep % 4 === 2) {
          addTone(melody[(scene.bgmStep + 3) % melody.length] * 1.5, 0.014 * scene.bgmVolume, 2.8, -3);
        }
        scene.bgmStep += 1;
      };

      playEvolvingNote();
      scene.bgmTimer = window.setInterval(playEvolvingNote, 2600);
    } catch (error) {
      // Background music is optional and must never interrupt gameplay.
    }
  }

export function stopBgm(scene) {
    if (scene.bgmTimer !== null) {
      window.clearInterval(scene.bgmTimer);
      scene.bgmTimer = null;
    }
    if (!scene.bgmNodes.length || !scene.audioContext || scene.audioContext.state === 'closed') return;
    const now = scene.audioContext.currentTime;
    const nodes = scene.bgmNodes;
    scene.bgmNodes = [];
    scene.bgmGain?.gain.cancelScheduledValues(now);
    scene.bgmGain?.gain.setValueAtTime(scene.bgmGain.gain.value, now);
    scene.bgmGain?.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    for (const node of nodes) {
      if (typeof node.stop === 'function') {
        try { node.stop(now + 0.4); } catch (error) { /* Already stopped. */ }
      }
      if (node !== scene.bgmGain) {
        window.setTimeout(() => {
          try { node.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
        }, 500);
      }
    }
    scene.bgmGain = null;
  }

export function setBgmEnabled(scene, enabled) {
    scene.bgmEnabled = Boolean(enabled);
    if (scene.bgmEnabled) startBgm(scene);
    else stopBgm(scene);
  }

export function setBgmVolume(scene, volume) {
    scene.bgmVolume = Math.min(1, Math.max(0, Number(volume) || 0));
    if (scene.bgmGain && scene.audioContext?.state !== 'closed') {
      const now = scene.audioContext.currentTime;
      scene.bgmGain.gain.setTargetAtTime(0.22 * scene.bgmVolume, now, 0.08);
    }
  }

export function playSound(scene, kind = 'mine') {
    if (!scene.soundEnabled) return;

    try {
      ensureAudioContext(scene);
      if (!scene.audioContext || scene.audioContext.state === 'closed') return;
      if (scene.audioContext.state === 'suspended') {
        scene.audioContext.resume().catch(() => {
          // Audio is optional; a resume failure must never interrupt gameplay.
        });
      }

      const now = scene.audioContext.currentTime;

      // Throttle only repetitive mining sounds; important UI/reward sounds remain responsive.
      if (kind === 'mine') {
        const wallNow = performance.now();
        if (wallNow - scene.lastMineSoundAt < scene.mineSoundInterval) return;
        scene.lastMineSoundAt = wallNow;
      }

      // Keep a hard cap on simultaneous voices. Recycle the oldest voice if necessary.
      if (scene.activeSoundVoices.size >= scene.maxConcurrentSounds) {
        const oldestVoice = scene.activeSoundVoices.values().next().value;
        if (oldestVoice) {
          try { oldestVoice.oscillator.stop(); } catch (error) { /* Already stopped. */ }
        }
      }

      const oscillator = scene.audioContext.createOscillator();
      const gain = scene.audioContext.createGain();
      const tones = { mine: [620, 920], buy: [420, 760], reward: [520, 1040], upgrade: [360, 880] };
      const [start, end] = tones[kind] || tones.mine;
      const voice = { oscillator, gain };
      scene.activeSoundVoices.add(voice);

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(start, now);
      oscillator.frequency.exponentialRampToValueAtTime(end, now + 0.09);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.07, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      oscillator.connect(gain);
      gain.connect(scene.audioMasterGain);

      oscillator.onended = () => {
        scene.activeSoundVoices.delete(voice);
        try { oscillator.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
        try { gain.disconnect(); } catch (error) { /* Ignore cleanup errors. */ }
      };

      oscillator.start(now);
      oscillator.stop(now + 0.17);
    } catch (error) {
      // Sound failures are non-fatal and must not affect crystal collection or gameplay.
    }
  }

