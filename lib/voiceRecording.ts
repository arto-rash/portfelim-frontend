/**
 * Recording a voice note as 16 kHz mono WAV, readable at any moment while
 * the teacher is still talking, so the words can appear as they speak.
 *
 * Raw samples are taken straight from the microphone (no MediaRecorder):
 * Chrome's WebM and Safari's MP4 can't be cut into a playable piece
 * mid-recording, but plain samples can be written out as WAV at any time,
 * and cut at the teacher's pauses so each piece is written down only once.
 */

export const RATE = 16000;
/** Loudness is judged in 20 ms frames. */
const FRAME = RATE / 50;
/** A pause this long ends a piece. */
const PAUSE_FRAMES = 25; // 0.5 s
/** Pieces shorter than this are not cut (a breath between two words). */
const MIN_PIECE = RATE * 1.5;
/** Pieces longer than this are cut at their quietest moment anyway. */
const MAX_PIECE = RATE * 12;
/** Below this, a frame is silence whatever the speaker's volume. */
const FLOOR = 0.006;

/** Whether this browser can record at all (old iOS, some in-app browsers cannot). */
export function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia &&
    !!(window.AudioContext ?? (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext)
  );
}

export class VoiceRecorder {
  private ctx: AudioContext;
  private stream: MediaStream | null = null;
  private node: ScriptProcessorNode | null = null;
  private samples = new Float32Array(RATE * 30);
  private length = 0;
  /** Loudness (RMS) of each finished 20 ms frame. */
  private frames: number[] = [];
  /** The loudest frame so far, to tell speech from room noise. */
  private peak = 0;

  /** Must be created inside the tap itself: iPhones only allow sound started by a tap. */
  constructor() {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
  }

  /** Asks for the microphone and starts collecting; throws if refused. */
  async start(): Promise<void> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
      });
    } catch (e) {
      void this.ctx.close();
      throw e;
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();

    const source = this.ctx.createMediaStreamSource(this.stream);
    // Deprecated but supported everywhere, unlike AudioWorklet on older iPhones.
    this.node = this.ctx.createScriptProcessor(2048, 1, 1);
    this.node.onaudioprocess = (e) => this.add(downsample(e.inputBuffer.getChannelData(0), this.ctx.sampleRate));
    source.connect(this.node);
    this.node.connect(this.ctx.destination); // needed for onaudioprocess to fire; the output is silence
  }

  private add(piece: Float32Array) {
    if (this.length + piece.length > this.samples.length) {
      const bigger = new Float32Array(this.samples.length * 2);
      bigger.set(this.samples.subarray(0, this.length));
      this.samples = bigger;
    }
    this.samples.set(piece, this.length);
    this.length += piece.length;

    while ((this.frames.length + 1) * FRAME <= this.length) {
      const from = this.frames.length * FRAME;
      let sum = 0;
      for (let i = from; i < from + FRAME; i++) sum += this.samples[i] * this.samples[i];
      const rms = Math.sqrt(sum / FRAME);
      this.frames.push(rms);
      if (rms > this.peak) this.peak = rms;
    }
  }

  /** Samples recorded so far (the "now" position). */
  get position(): number {
    return this.length;
  }

  get seconds(): number {
    return this.length / RATE;
  }

  private quiet(rms: number): boolean {
    return rms < Math.max(FLOOR, this.peak * 0.12);
  }

  private loud(f: number): boolean {
    return !this.quiet(this.frames[f]) && this.frames[f] > FLOOR * 2;
  }

  /**
   * Whether real speech (not a click or a breath) was said between two
   * positions. Silence sent to the model comes back as invented sentences.
   */
  hasSpeech(from: number, to = this.length): boolean {
    let loud = 0;
    for (let f = Math.floor(from / FRAME); f < Math.min(this.frames.length, to / FRAME); f++) {
      if (this.loud(f)) loud++;
    }
    return loud >= 20; // 400 ms of voice
  }

  /** `from` moved up to just before the first spoken frame, so no lead-in silence is sent. */
  speechStart(from: number, to = this.length): number {
    for (let f = Math.floor(from / FRAME); f < Math.min(this.frames.length, to / FRAME); f++) {
      if (this.loud(f)) return Math.max(from, (f - 10) * FRAME); // keep 200 ms before it
    }
    return from;
  }

  /**
   * Where to end the piece that started at `from`: in the middle of the
   * first pause after some speech, or at the quietest moment of a piece that
   * has run too long. Null while the teacher is still mid-sentence.
   */
  findCut(from: number): number | null {
    const first = Math.ceil((from + MIN_PIECE) / FRAME);
    let run = 0;
    for (let f = first; f < this.frames.length; f++) {
      run = this.quiet(this.frames[f]) ? run + 1 : 0;
      if (run >= PAUSE_FRAMES && this.hasSpeech(from, (f - run) * FRAME)) {
        return (f - Math.floor(run / 2)) * FRAME;
      }
    }
    if (this.length - from > MAX_PIECE) {
      let best = first;
      for (let f = first; f < this.frames.length - 5; f++) if (this.frames[f] < this.frames[best]) best = f;
      return best * FRAME;
    }
    return null;
  }

  /** The recording between two positions, as a WAV file. */
  wav(from = 0, to = this.length): Blob {
    return encodeWav(this.samples.subarray(from, to), RATE);
  }

  /** Turns the microphone off. The recording stays readable. */
  stop(): void {
    if (this.node) {
      this.node.onaudioprocess = null;
      this.node.disconnect();
    }
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.ctx.state !== "closed") void this.ctx.close();
  }
}

/** Averages input samples into 16 kHz ones (speech needs nothing higher). */
function downsample(input: Float32Array, rate: number): Float32Array {
  if (rate === RATE) return input.slice();
  const ratio = rate / RATE;
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const from = Math.floor(i * ratio);
    const to = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    for (let j = from; j < to; j++) sum += input[j];
    out[i] = sum / Math.max(1, to - from);
  }
  return out;
}

function encodeWav(samples: Float32Array, rate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bytes per second
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);

  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }

  return new Blob([buffer], { type: "audio/wav" });
}
