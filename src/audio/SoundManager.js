// Sound Manager - Audio effects for the game
export class SoundManager {
    constructor() {
        this.audioContext = null;
        this.sounds = {};
        this.masterVolume = 0.7;
        this.muted = false;

        this.init();
    }

    init() {
        // Create audio context on first user interaction
        const initAudio = () => {
            if (!this.audioContext) {
                this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
                this.createSounds();
            }
            document.removeEventListener('click', initAudio);
        };
        document.addEventListener('click', initAudio);
    }

    createSounds() {
        // Synthesize sounds using Web Audio API
        this.sounds = {
            fire: () => this.synthFire(),
            explosion: () => this.synthExplosion(),
            load: () => this.synthLoad(),
            breech: () => this.synthBreech(),
            drone: () => this.synthDrone()
        };
    }

    play(soundName) {
        if (this.muted || !this.audioContext) return;
        const sound = this.sounds[soundName];
        if (sound) sound();
    }

    synthFire() {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Low boom
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(80, now);
        osc.frequency.exponentialRampToValueAtTime(20, now + 0.5);
        gain.gain.setValueAtTime(this.masterVolume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.5);

        // Noise burst
        const noise = this.createNoise(0.3);
        const noiseGain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2000, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 0.3);
        noiseGain.gain.setValueAtTime(this.masterVolume * 0.5, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.3);
    }

    synthExplosion() {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Big boom
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.exponentialRampToValueAtTime(10, now + 1);
        gain.gain.setValueAtTime(this.masterVolume, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1);

        // Noise
        const noise = this.createNoise(1);
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(this.masterVolume * 0.8, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 1);
        noise.connect(noiseGain);
        noiseGain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 1);
    }

    synthLoad() {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Metallic clunk
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        gain.gain.setValueAtTime(this.masterVolume * 0.5, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
    }

    synthBreech() {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Heavy metal sound
        const noise = this.createNoise(0.2);
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        filter.type = 'bandpass';
        filter.frequency.value = 800;
        filter.Q.value = 2;
        gain.gain.setValueAtTime(this.masterVolume * 0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + 0.2);
    }

    synthDrone() {
        const ctx = this.audioContext;
        const now = ctx.currentTime;

        // Drone propeller hum
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        osc1.type = 'sawtooth';
        osc1.frequency.value = 120;
        osc2.type = 'sawtooth';
        osc2.frequency.value = 125;
        gain.gain.value = this.masterVolume * 0.2;
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ctx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 2);
        osc2.stop(now + 2);
    }

    createNoise(duration) {
        const ctx = this.audioContext;
        const bufferSize = ctx.sampleRate * duration;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        return source;
    }

    setVolume(v) { this.masterVolume = Math.max(0, Math.min(1, v)); }
    mute() { this.muted = true; }
    unmute() { this.muted = false; }
    toggleMute() { this.muted = !this.muted; return this.muted; }
}
