// 16-bit Retro Chiptune Web Audio Synthesizer + Calm & Playful Menu Music Sequencer

interface MenuTrack {
  name: string;
  bpm: number;
  leadType: OscillatorType;
  leadVol: number;
  // MIDI note numbers (null = rest), 32 eighth-note steps (4 bars of 4/4)
  lead: Array<number | null>;
  harmony: Array<number | null>;
  bass: Array<number | null>;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// 5 original calm, sunny, and playful 16-bit menu melodies
const MENU_TRACKS: MenuTrack[] = [
  {
    name: 'Sabah Esintisi',
    bpm: 112,
    leadType: 'triangle',
    leadVol: 0.068,
    // C Major: warm bouncy morning stroll
    lead: [
      72, null, 76, null, 79, null, 76, 74,
      72, null, 69, null, 67, null, null, null,
      69, null, 72, null, 76, null, 74, 72,
      74, null, 71, null, 67, null, null, null,
    ],
    harmony: [
      64, null, null, 67, null, null, 64, null,
      65, null, null, 69, 64, null, 67, null,
      65, null, null, 69, 64, null, null, 67,
      62, null, 67, null, 62, null, 67, null,
    ],
    bass: [
      48, null, null, null, 55, null, null, null,
      53, null, null, null, 48, null, 55, null,
      53, null, null, null, 48, null, null, null,
      55, null, null, null, 43, null, 47, null,
    ],
  },
  {
    name: 'Güneşli Bahçe',
    bpm: 108,
    leadType: 'sine',
    leadVol: 0.075,
    // G Major: cheerful garden hop
    lead: [
      79, null, 76, 74, 71, null, 74, null,
      76, null, 74, 71, 67, null, null, null,
      72, null, 76, null, 74, null, 71, 69,
      71, null, 74, null, 79, null, null, null,
    ],
    harmony: [
      71, null, null, 67, null, null, 71, null,
      69, null, null, 67, 62, null, 67, null,
      67, null, 72, null, 66, null, 69, null,
      67, null, 71, null, 74, null, 71, null,
    ],
    bass: [
      43, null, null, null, 50, null, null, null,
      48, null, null, null, 43, null, 50, null,
      48, null, null, null, 50, null, null, null,
      43, null, 47, null, 50, null, null, null,
    ],
  },
  {
    name: 'Mavi Bulutlar',
    bpm: 102,
    leadType: 'triangle',
    leadVol: 0.07,
    // F Major: cozy floating sky melody
    lead: [
      77, null, null, 76, 74, null, 72, null,
      69, null, 72, null, 74, null, null, null,
      70, null, 74, null, 72, null, 69, 67,
      69, null, 72, null, 77, null, null, null,
    ],
    harmony: [
      69, null, 72, null, 65, null, 69, null,
      65, null, null, 69, 70, null, 65, null,
      65, null, 70, null, 64, null, 67, null,
      65, null, 69, null, 72, null, 69, null,
    ],
    bass: [
      53, null, null, null, 48, null, null, null,
      50, null, null, null, 46, null, null, null,
      46, null, null, null, 48, null, null, null,
      53, null, 48, null, 53, null, null, null,
    ],
  },
  {
    name: 'Neşeli Tiktak',
    bpm: 118,
    leadType: 'triangle',
    leadVol: 0.068,
    // D Major: playful clock-shop toy melody
    lead: [
      74, 78, 81, null, 78, null, 76, null,
      74, null, 71, null, 73, null, null, null,
      71, 74, 79, null, 78, null, 74, null,
      76, null, 73, null, 74, null, null, null,
    ],
    harmony: [
      66, null, 69, null, 66, null, 69, null,
      67, null, 71, null, 69, null, 64, null,
      67, null, 71, null, 66, null, 69, null,
      64, null, 69, null, 66, null, 69, null,
    ],
    bass: [
      50, null, 57, null, 50, null, 57, null,
      43, null, 47, null, 45, null, 52, null,
      43, null, 50, null, 50, null, 57, null,
      45, null, 52, null, 50, null, null, null,
    ],
  },
  {
    name: 'Yıldız Masalı',
    bpm: 96,
    leadType: 'sine',
    leadVol: 0.072,
    // Bb Major: calm, twinkling bedtime/evening chime
    lead: [
      70, null, 74, null, 77, null, 82, null,
      81, null, 77, null, 74, null, null, null,
      75, null, 79, null, 77, null, 74, 72,
      74, null, 72, null, 70, null, null, null,
    ],
    harmony: [
      62, null, 65, null, 70, null, 65, null,
      65, null, 69, null, 62, null, 65, null,
      63, null, 67, null, 65, null, 69, null,
      62, null, 65, null, 62, null, 65, null,
    ],
    bass: [
      46, null, null, null, 53, null, null, null,
      50, null, null, null, 46, null, null, null,
      51, null, null, null, 48, null, null, null,
      46, null, 53, null, 46, null, null, null,
    ],
  },
];

class Sound16BitEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  // Menu BGM sequencer state
  private bgmBus: GainNode | null = null;
  private bgmFilter: BiquadFilterNode | null = null;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private menuMusicWanted = false;
  private currentTrackIndex = Math.floor(Math.random() * MENU_TRACKS.length);
  private currentStep = 0;
  private loopsOnCurrentTrack = 0;
  private nextStepTime = 0;
  private trackListeners = new Set<(trackName: string) => void>();

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureBgmBus(ctx: AudioContext): GainNode {
    if (!this.bgmBus || !this.bgmFilter) {
      this.bgmFilter = ctx.createBiquadFilter();
      this.bgmFilter.type = 'lowpass';
      this.bgmFilter.frequency.setValueAtTime(2200, ctx.currentTime);

      this.bgmBus = ctx.createGain();
      this.bgmBus.gain.setValueAtTime(0.85, ctx.currentTime);

      this.bgmFilter.connect(this.bgmBus);
      this.bgmBus.connect(ctx.destination);
    }
    return this.bgmBus;
  }

  public onTrackChange(listener: (trackName: string) => void): () => void {
    this.trackListeners.add(listener);
    return () => {
      this.trackListeners.delete(listener);
    };
  }

  private notifyTrackChange(): void {
    const name = this.getCurrentTrackName();
    this.trackListeners.forEach((fn) => fn(name));
  }

  public getCurrentTrackName(): string {
    return MENU_TRACKS[this.currentTrackIndex]?.name ?? MENU_TRACKS[0].name;
  }

  public isMenuMusicPlaying(): boolean {
    return this.bgmPlaying && !this.muted && this.ctx?.state === 'running';
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (mute) {
      this.pauseBgmScheduler();
    } else if (this.menuMusicWanted) {
      this.startMenuMusic(false);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private scheduleBgmNote(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ): void {
    this.ensureBgmBus(ctx);
    if (!this.bgmFilter) return;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    const attack = Math.min(0.018, duration * 0.2);
    const releaseStart = startTime + Math.max(attack + 0.01, duration * 0.72);

    gain.gain.setValueAtTime(0.0005, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(volume * 0.7, releaseStart);
    gain.gain.exponentialRampToValueAtTime(0.0004, startTime + duration);

    osc.connect(gain);
    gain.connect(this.bgmFilter);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private schedulerTick = (): void => {
    if (!this.bgmPlaying || this.muted || !this.ctx) return;
    if (this.ctx.state !== 'running') return;

    const lookaheadSec = 0.14;
    while (this.nextStepTime < this.ctx.currentTime + lookaheadSec) {
      const track = MENU_TRACKS[this.currentTrackIndex];
      const stepDuration = 60 / track.bpm / 2; // eighth note

      const leadMidi = track.lead[this.currentStep];
      const harmMidi = track.harmony[this.currentStep];
      const bassMidi = track.bass[this.currentStep];

      if (leadMidi !== null) {
        this.scheduleBgmNote(
          this.ctx,
          midiToFreq(leadMidi),
          this.nextStepTime,
          stepDuration * 1.45,
          track.leadType,
          track.leadVol
        );
        // Subtle 16-bit sparkle harmonic on strong beats
        if (this.currentStep % 4 === 0) {
          this.scheduleBgmNote(
            this.ctx,
            midiToFreq(leadMidi + 12),
            this.nextStepTime,
            stepDuration * 0.8,
            'sine',
            track.leadVol * 0.24
          );
        }
      }

      if (harmMidi !== null) {
        this.scheduleBgmNote(
          this.ctx,
          midiToFreq(harmMidi),
          this.nextStepTime,
          stepDuration * 1.1,
          'sine',
          0.032
        );
      }

      if (bassMidi !== null) {
        this.scheduleBgmNote(
          this.ctx,
          midiToFreq(bassMidi),
          this.nextStepTime,
          stepDuration * 1.65,
          'triangle',
          0.055
        );
      }

      this.nextStepTime += stepDuration;
      this.currentStep += 1;

      if (this.currentStep >= track.lead.length) {
        this.currentStep = 0;
        this.loopsOnCurrentTrack += 1;
        // Automatically rotate to the next melody after 2 loops for continuous variety
        if (this.loopsOnCurrentTrack >= 2) {
          this.loopsOnCurrentTrack = 0;
          this.currentTrackIndex = (this.currentTrackIndex + 1) % MENU_TRACKS.length;
          this.notifyTrackChange();
        }
      }
    }
  };

  private pauseBgmScheduler(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.ctx && this.bgmBus) {
      const now = this.ctx.currentTime;
      this.bgmBus.gain.cancelScheduledValues(now);
      this.bgmBus.gain.setTargetAtTime(0.0001, now, 0.03);
    }
  }

  public startMenuMusic(advanceTrack = false): string {
    this.menuMusicWanted = true;

    if (advanceTrack) {
      this.currentTrackIndex = (this.currentTrackIndex + 1) % MENU_TRACKS.length;
      this.currentStep = 0;
      this.loopsOnCurrentTrack = 0;
      this.notifyTrackChange();
    }

    if (this.muted) {
      return this.getCurrentTrackName();
    }

    const ctx = this.getContext();
    if (!ctx) return this.getCurrentTrackName();

    const bus = this.ensureBgmBus(ctx);
    const now = ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(0.001, now);
    bus.gain.linearRampToValueAtTime(0.85, now + 0.12);

    this.currentStep = 0;
    this.loopsOnCurrentTrack = 0;
    this.nextStepTime = now + 0.04;
    this.bgmPlaying = true;

    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
    }
    this.bgmTimer = window.setInterval(this.schedulerTick, 30);
    this.schedulerTick();

    return this.getCurrentTrackName();
  }

  public stopMenuMusic(): void {
    this.menuMusicWanted = false;
    this.pauseBgmScheduler();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    volume = 0.09,
    delay = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), now + duration);
    }

    // Crisp 16-bit envelope: instant attack, clean decay
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  // Yelkovan (minute hand) 5-minute snap sound
  public playMinuteTick(minute: number): void {
    const isQuarter = minute % 15 === 0;
    if (minute === 0) {
      // Top of the hour: bright 16-bit bell blip
      this.playTone(880, 0.06, 'square', 0.07);
      this.playTone(1318.5, 0.09, 'triangle', 0.09, 0.025);
    } else if (isQuarter) {
      // Quarter hour (15, 30, 45)
      this.playTone(740, 0.055, 'square', 0.065);
    } else {
      // Standard 5-minute step
      const stepPitch = 480 + (minute / 5) * 24;
      this.playTone(stepPitch, 0.042, 'triangle', 0.085, 0, stepPitch * 0.92);
    }
  }

  // Akrep (hour hand) step sound
  public playHourTick(hour12: number): void {
    const base = 310 + (hour12 % 12) * 18;
    this.playTone(base, 0.06, 'square', 0.065, 0, base * 1.15);
  }

  // Öğleden Önce / Öğleden Sonra toggle sound
  public playPeriodSwitch(isPM: boolean): void {
    if (isPM) {
      // Warm afternoon / evening descending chime
      this.playTone(587.33, 0.07, 'triangle', 0.09, 0);
      this.playTone(440.0, 0.11, 'square', 0.06, 0.06);
    } else {
      // Bright morning ascending chime
      this.playTone(523.25, 0.07, 'triangle', 0.09, 0);
      this.playTone(783.99, 0.11, 'square', 0.06, 0.06);
    }
  }

  // UI button press
  public playButtonClick(): void {
    this.playTone(660, 0.04, 'square', 0.055, 0, 820);
  }

  // Game start chime
  public playStartGame(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.09, 'square', 0.065, idx * 0.055);
      this.playTone(n / 2, 0.09, 'triangle', 0.07, idx * 0.055);
    });
  }

  // Correct answer 16-bit fanfare
  public playCorrectFanfare(): void {
    // Classic SNES-inspired joyful coin + arpeggio
    this.playTone(523.25, 0.09, 'square', 0.075, 0); // C5
    this.playTone(659.25, 0.09, 'square', 0.075, 0.075); // E5
    this.playTone(783.99, 0.09, 'square', 0.075, 0.15); // G5
    this.playTone(1046.5, 0.26, 'square', 0.085, 0.225); // C6

    // Warm 16-bit bass accompaniment
    this.playTone(261.63, 0.15, 'triangle', 0.09, 0);
    this.playTone(392.0, 0.15, 'triangle', 0.09, 0.15);
    this.playTone(523.25, 0.28, 'triangle', 0.1, 0.225);
  }

  // Wrong answer gentle retro nudge
  public playWrongHint(): void {
    this.playTone(329.63, 0.1, 'sawtooth', 0.055, 0, 293.66);
    this.playTone(261.63, 0.16, 'triangle', 0.085, 0.09, 220.0);
  }

  // Round / Challenge set complete jingle
  public playRoundVictory(): void {
    const melody: Array<[number, number, number]> = [
      [523.25, 0.09, 0.0],
      [659.25, 0.09, 0.09],
      [783.99, 0.09, 0.18],
      [1046.5, 0.14, 0.27],
      [783.99, 0.09, 0.42],
      [1046.5, 0.34, 0.52],
    ];
    for (const [freq, dur, delay] of melody) {
      this.playTone(freq, dur, 'square', 0.075, delay);
      this.playTone(freq * 0.5, dur, 'triangle', 0.085, delay);
    }
  }
}

export const sound16Bit = new Sound16BitEngine();
