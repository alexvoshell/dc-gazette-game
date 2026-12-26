/** Plays an optional level-completion video over the game cabinet. */
export class CutscenePlayer {
  private playing = false;
  private generation = 0;

  constructor(
    private readonly panel: HTMLElement,
    private readonly video: HTMLVideoElement,
    private readonly playButton: HTMLButtonElement,
    private readonly skipButton: HTMLButtonElement,
    private readonly onFinish: () => void,
  ) {
    this.video.addEventListener('ended', () => this.finish());
    this.video.addEventListener('error', () => this.finish());
    this.playButton.addEventListener('click', () => this.play());
    this.skipButton.addEventListener('click', () => this.finish());
    this.panel.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.finish();
      }
    });
  }

  get active(): boolean {
    return this.playing;
  }

  start(url: string): void {
    this.generation += 1;
    this.playing = true;
    this.panel.hidden = false;
    this.playButton.hidden = true;
    this.video.src = `${import.meta.env.BASE_URL}${url.replace(/^\/+/, '')}`;
    this.skipButton.focus();
    this.play();
  }

  private play(): void {
    const generation = this.generation;
    void this.video.play().catch(() => {
      if (!this.playing || generation !== this.generation) return;
      // Browsers may require a fresh gesture for video with audio.
      this.playButton.hidden = false;
      this.playButton.focus();
    });
  }

  private finish(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation += 1;
    this.panel.hidden = true;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.onFinish();
  }
}
