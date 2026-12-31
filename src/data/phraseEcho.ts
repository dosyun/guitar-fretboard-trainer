import { PhraseTransport } from './phrasePractice';

export type PhraseEchoPhase = 'play' | 'call' | 'response';

export interface PhraseEchoCallbacks {
  step: (index: number, phase: PhraseEchoPhase) => void;
  record: (beats: number, seconds: number, completed: boolean) => void;
  stopped: () => void;
}

/** Translate a single clock into alternating four-beat calls and responses. */
export class PhraseEchoTransport {
  private readonly clock: PhraseTransport;
  private readonly echo: boolean;

  constructor(callbacks: PhraseEchoCallbacks, bpm: number, echo: boolean) {
    this.echo = echo;
    this.clock = new PhraseTransport({
      ...callbacks,
      step: position => {
        const phase = !echo ? 'play' : position % 8 < 4 ? 'call' : 'response';
        callbacks.step(this.index, phase);
      },
    }, bpm, echo ? 32 : 16);
  }

  get index() {
    const beat = this.clock.index;
    return this.echo ? Math.floor(beat / 8) * 4 + beat % 4 : beat;
  }
  get running() { return this.clock.running; }
  get repeat() { return this.clock.repeat; }
  set repeat(value: boolean) { this.clock.repeat = value; }
  start() { this.clock.start(); }
  pause() { this.clock.pause(); }
  reset() { this.clock.reset(); }
  setTempo(bpm: number) { this.clock.setTempo(bpm); }
}
