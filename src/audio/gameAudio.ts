/** Browser audio for music and combat effects, mixed through one output. */
export class GameAudio {
  private readonly context: AudioContext | null;
  private readonly musicGain: GainNode | null;
  private readonly effectGain: GainNode | null;
  private readonly healthGain: GainNode | null;
  private readonly paperGain: GainNode | null;
  private musicUrl: string | undefined;
  private musicBuffer: AudioBuffer | null = null;
  private punchBuffer: AudioBuffer | null = null;
  private commandoAttackBuffer: AudioBuffer | null = null;
  private healthPickupBuffer: AudioBuffer | null = null;
  private paperDeliveryBuffer: AudioBuffer | null = null;
  private musicSource: AudioBufferSourceNode | null = null;
  private musicStartedAt = 0;
  private musicOffset = 0;
  private loopStart = 0;
  private loadId = 0;
  private loaded = false;
  private requested = false;
  private started = false;
  private active = false;
  private enabled = true;

  constructor(private readonly button: HTMLButtonElement) {
    let context: AudioContext | null = null;
    try {
      if (typeof AudioContext !== 'undefined') context = new AudioContext();
    } catch {
      // Audio is optional when the browser cannot open an output device.
    }
    this.context = context;
    if (context) {
      const output = context.createDynamicsCompressor();
      output.threshold.value = -6;
      output.knee.value = 6;
      output.ratio.value = 4;
      output.attack.value = 0.003;
      output.release.value = 0.15;
      output.connect(context.destination);
      this.musicGain = context.createGain();
      this.musicGain.gain.value = 0.35;
      this.musicGain.connect(output);
      this.effectGain = context.createGain();
      this.effectGain.gain.value = 0.3;
      this.effectGain.connect(output);
      this.healthGain = context.createGain();
      this.healthGain.gain.value = 0.75;
      this.healthGain.connect(output);
      this.paperGain = context.createGain();
      this.paperGain.gain.value = 0.9;
      this.paperGain.connect(output);
      void this.load('/assets/audio/punch-impact.wav').then((buffer) => {
        this.punchBuffer = buffer;
      });
      void this.load('/assets/audio/commando-attack.wav').then((buffer) => {
        this.commandoAttackBuffer = buffer;
      });
      void this.load('/assets/audio/health-pickup.wav').then((buffer) => {
        this.healthPickupBuffer = buffer;
      });
      void this.load('/assets/audio/paper-delivery.wav').then((buffer) => {
        this.paperDeliveryBuffer = buffer;
      });
    } else {
      this.musicGain = null;
      this.effectGain = null;
      this.healthGain = null;
      this.paperGain = null;
    }

    button.addEventListener('click', () => {
      if (!this.started && this.enabled) {
        this.startFromGesture();
        return;
      }
      this.enabled = !this.enabled;
      if (this.enabled) this.startFromGesture();
      else this.stopMusic();
      this.updateButton();
    });
    this.updateButton();
  }

  setLevel(url: string | undefined, startSeconds = 0): void {
    this.stopMusic();
    this.musicUrl = url;
    this.musicBuffer = null;
    this.musicOffset = Math.max(0, startSeconds);
    this.loopStart = 0;
    this.started = false;
    this.loaded = false;
    const loadId = ++this.loadId;
    this.updateButton();
    void this.load(url).then((buffer) => {
      if (loadId !== this.loadId) return;
      this.musicBuffer = buffer;
      this.loaded = true;
      if (buffer) {
        this.loopStart = this.musicOffset < buffer.duration ? this.musicOffset : 0;
        this.musicOffset = this.loopStart;
      }
      this.updateButton();
      this.startMusic();
    });
  }

  startFromGesture(): void {
    const context = this.context;
    if (!context) return;
    this.requested = true;
    // Resume while the browser still has the user gesture.
    void context
      .resume()
      .then(() => this.startMusic())
      .catch(() => {});
  }

  setActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (!active) this.stopMusic();
    else this.startMusic();
  }

  playPunch(): void {
    this.playEffect(this.punchBuffer);
  }

  playCommandoAttack(duration: number): void {
    this.playEffect(this.commandoAttackBuffer, duration);
  }

  playPaperDelivery(): void {
    this.playEffect(this.paperDeliveryBuffer, undefined, this.paperGain);
  }

  playHealthPickup(): void {
    this.playEffect(this.healthPickupBuffer, undefined, this.healthGain);
  }

  private playEffect(
    buffer: AudioBuffer | null,
    duration?: number,
    gain: GainNode | null = this.effectGain,
  ): void {
    const context = this.context;
    if (!this.active || !context || context.state !== 'running' || !buffer || !gain) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (duration !== undefined && duration > 0) {
      source.playbackRate.value = buffer.duration / duration;
    }
    source.connect(gain);
    source.onended = () => source.disconnect();
    source.start();
  }

  private async load(url: string | undefined): Promise<AudioBuffer | null> {
    if (!url || !this.context) return null;
    try {
      const assetUrl = url.startsWith('/assets/')
        ? `${import.meta.env.BASE_URL}${url.slice(1)}`
        : url;
      const response = await fetch(assetUrl);
      if (!response.ok) return null;
      return await this.context.decodeAudioData(await response.arrayBuffer());
    } catch {
      return null;
    }
  }

  private startMusic(): void {
    const context = this.context;
    if (
      !this.active ||
      !this.enabled ||
      !this.requested ||
      !context ||
      context.state !== 'running' ||
      !this.musicBuffer ||
      !this.musicGain ||
      this.musicSource
    )
      return;
    this.musicStartedAt = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = this.musicBuffer;
    source.loop = true;
    source.loopStart = this.loopStart;
    source.loopEnd = this.musicBuffer.duration;
    source.connect(this.musicGain);
    source.onended = () => source.disconnect();
    this.musicGain.gain.cancelScheduledValues(this.musicStartedAt);
    this.musicGain.gain.setValueAtTime(0, this.musicStartedAt);
    this.musicGain.gain.linearRampToValueAtTime(0.35, this.musicStartedAt + 0.05);
    source.start(this.musicStartedAt, this.musicOffset);
    this.musicSource = source;
    this.started = true;
    this.updateButton();
  }

  private stopMusic(): void {
    if (!this.musicSource || !this.context || !this.musicBuffer) return;
    const elapsed = Math.max(0, this.context.currentTime - this.musicStartedAt);
    const length = this.musicBuffer.duration - this.loopStart;
    if (length > 0) {
      this.musicOffset = this.loopStart + ((this.musicOffset - this.loopStart + elapsed) % length);
    }
    this.musicSource.stop();
    this.musicSource = null;
  }

  private updateButton(): void {
    const unavailable = !this.context || !this.musicUrl || (this.loaded && !this.musicBuffer);
    this.button.disabled = unavailable;
    this.button.textContent = unavailable
      ? 'Music unavailable'
      : !this.enabled
        ? 'Unmute music'
        : this.started
          ? 'Mute music'
          : 'Start music';
  }
}
