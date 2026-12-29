import { describe, expect, it, vi } from 'vitest';
import { GAME_CONTENT } from '../../src/content';
import { CutscenePlayer } from '../../src/cutscene/cutscenePlayer';

class ElementStub extends EventTarget {
  hidden = true;
  src = '';
  focus = vi.fn();
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn();
  play = vi.fn(() => Promise.resolve());
}

function setup() {
  const panel = new ElementStub();
  const video = new ElementStub();
  const play = new ElementStub();
  const skip = new ElementStub();
  const finish = vi.fn();
  const player = new CutscenePlayer(
    panel as unknown as HTMLElement,
    video as unknown as HTMLVideoElement,
    play as unknown as HTMLButtonElement,
    skip as unknown as HTMLButtonElement,
    finish,
  );
  return { panel, video, play, skip, finish, player };
}

describe('completion cutscenes', () => {
  it('is configured for Night Market and Paper Route', () => {
    for (const level of Object.values(GAME_CONTENT.levels)) {
      expect(level.completionCutsceneUrl).toBe(
        level.id === 'stage-02-night-market'
          ? '/assets/cutscenes/night-market-complete.mp4'
          : level.id === 'stage-06-paper-route'
            ? '/assets/cutscenes/paper-route-complete.mp4'
            : undefined,
      );
    }
  });

  it('finishes once on playback end or skip', () => {
    const { panel, video, skip, finish, player } = setup();
    player.start('/assets/cutscenes/night-market-complete.mp4');
    expect(player.active).toBe(true);
    expect(panel.hidden).toBe(false);
    expect(video.src).toMatch(/assets\/cutscenes\/night-market-complete\.mp4$/);
    video.dispatchEvent(new Event('ended'));
    skip.dispatchEvent(new Event('click'));
    expect(player.active).toBe(false);
    expect(panel.hidden).toBe(true);
    expect(finish).toHaveBeenCalledTimes(1);
  });

  it('offers manual playback when autoplay is blocked', async () => {
    const { video, play, skip, finish, player } = setup();
    video.play.mockRejectedValueOnce(new Error('Autoplay blocked'));
    player.start('/assets/cutscenes/night-market-complete.mp4');
    await Promise.resolve();
    expect(play.hidden).toBe(false);
    play.dispatchEvent(new Event('click'));
    expect(video.play).toHaveBeenCalledTimes(2);
    skip.dispatchEvent(new Event('click'));
    expect(finish).toHaveBeenCalledOnce();
  });

  it('continues if the video fails to load', () => {
    const { video, finish, player } = setup();
    player.start('/assets/cutscenes/night-market-complete.mp4');
    video.dispatchEvent(new Event('error'));
    expect(player.active).toBe(false);
    expect(finish).toHaveBeenCalledOnce();
  });
});
