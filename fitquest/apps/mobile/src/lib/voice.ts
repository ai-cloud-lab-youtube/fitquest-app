/**
 * Voice layer.
 *  - Android (Capacitor): native SpeechRecognition + TextToSpeech plugins.
 *  - Web / PWA: SpeechSynthesis + webkitSpeechRecognition.
 * Everything degrades gracefully: if a mic is unavailable the UI still offers a
 * typed command box, so the feature is never a dead end.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';
import { parseVoiceCommand, stripWakeWord, type VoiceParse } from '@fitquest/core';

type Listener = (e: VoiceEvent) => void;
export type VoiceEvent =
  | { type: 'listening'; on: boolean }
  | { type: 'partial'; text: string }
  | { type: 'command'; parse: VoiceParse }
  | { type: 'speaking'; on: boolean }
  | { type: 'error'; message: string }
  | { type: 'unsupported'; feature: 'stt' | 'tts' };

interface NativeTTS {
  speak(o: { text: string; lang?: string; rate?: number; pitch?: number; volume?: number; queueStrategy?: number }): Promise<void>;
  stop(): Promise<void>;
  getSupportedVoices(): Promise<{ voices: { voiceURI: string; name: string; lang: string }[] }>;
  isLanguageSupported(o: { lang: string }): Promise<{ supported: boolean }>;
}
interface NativeSTT {
  available(): Promise<{ available: boolean }>;
  requestPermissions(): Promise<{ speechRecognition: string }>;
  hasPermission(): Promise<{ permission: boolean }>;
  start(o: { language?: string; partialResults?: boolean; popup?: boolean; maxResults?: number }): Promise<void>;
  stop(): Promise<void>;
  addListener(event: 'partialResults', cb: (d: { matches: string[] }) => void): Promise<{ remove: () => void }>;
}

const TextToSpeech = registerPlugin<NativeTTS>('TextToSpeech');
const SpeechRecognition = registerPlugin<NativeSTT>('SpeechRecognition');

export const isNative = Capacitor.isNativePlatform();

class VoiceCoach {
  private listeners = new Set<Listener>();
  private webRec: any = null;
  private nativeStop: (() => void) | null = null;
  private queue: string[] = [];
  private speaking = false;
  private voices: SpeechSynthesisVoice[] = [];

  listening = false;
  ttsReady = false;
  sttReady = false;
  enabled = true;
  rate = 1;
  pitch = 1;
  lang = 'en-US';
  voiceName: string | null = null;
  /** while the coach talks we pause recognition so it never hears itself */
  private micMutedForSpeech = false;
  private wantListening = false;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.ttsReady = true;
      const load = () => {
        this.voices = window.speechSynthesis.getVoices();
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    } else if (isNative) {
      this.ttsReady = true;
    }
    if (isNative) {
      this.sttReady = true;
    } else if (typeof window !== 'undefined') {
      this.sttReady = Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    }
  }

  on(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit(e: VoiceEvent) {
    this.listeners.forEach((l) => l(e));
  }

  configure(o: { enabled?: boolean; rate?: number; pitch?: number; lang?: string; voiceName?: string | null }) {
    if (o.enabled != null) this.enabled = o.enabled;
    if (o.rate != null) this.rate = o.rate;
    if (o.pitch != null) this.pitch = o.pitch;
    if (o.lang) this.lang = o.lang;
    if (o.voiceName !== undefined) this.voiceName = o.voiceName;
  }

  listVoices(): { name: string; lang: string }[] {
    if (isNative) return [];
    return this.voices.map((v) => ({ name: v.name, lang: v.lang }));
  }

  /** Speak now, or queue if already talking. */
  say(text: string, opts: { interrupt?: boolean; force?: boolean } = {}) {
    if (!text) return;
    if (!this.enabled && !opts.force) return;
    if (!this.ttsReady) {
      this.emit({ type: 'unsupported', feature: 'tts' });
      return;
    }
    if (opts.interrupt) {
      this.queue = [];
      this.cancelSpeech();
    }
    this.queue.push(text);
    void this.drain();
  }

  private async drain() {
    if (this.speaking) return;
    const text = this.queue.shift();
    if (!text) return;
    this.speaking = true;
    this.emit({ type: 'speaking', on: true });
    // stop the mic hearing the coach
    if (this.listening) {
      this.micMutedForSpeech = true;
      void this.pauseMic();
    }
    try {
      if (isNative) {
        await TextToSpeech.speak({
          text,
          lang: this.lang,
          rate: this.rate,
          pitch: this.pitch,
          volume: 1,
          queueStrategy: 1,
        });
      } else {
        await new Promise<void>((resolve) => {
          const u = new SpeechSynthesisUtterance(text);
          u.lang = this.lang;
          u.rate = this.rate;
          u.pitch = this.pitch;
          const v = this.voiceName ? this.voices.find((x) => x.name === this.voiceName) : undefined;
          if (v) u.voice = v;
          u.onend = () => resolve();
          u.onerror = () => resolve();
          window.speechSynthesis.speak(u);
          // safety net: some browsers never fire onend
          setTimeout(resolve, Math.min(20000, 1200 + text.length * 90));
        });
      }
    } catch (e) {
      this.emit({ type: 'error', message: 'Speech playback failed' });
    }
    this.speaking = false;
    this.emit({ type: 'speaking', on: false });
    if (this.micMutedForSpeech) {
      this.micMutedForSpeech = false;
      if (this.wantListening) void this.resumeMic();
    }
    if (this.queue.length) void this.drain();
  }

  private cancelSpeech() {
    if (isNative) void TextToSpeech.stop().catch(() => {});
    else if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    this.speaking = false;
  }

  stopSpeaking() {
    this.queue = [];
    this.cancelSpeech();
    this.emit({ type: 'speaking', on: false });
  }

  /* ---------------- recognition ---------------- */

  async startListening(): Promise<boolean> {
    this.wantListening = true;
    if (!this.sttReady) {
      this.emit({ type: 'unsupported', feature: 'stt' });
      return false;
    }
    if (this.listening) return true;
    try {
      if (isNative) {
        const perm = await SpeechRecognition.hasPermission();
        if (!perm.permission) {
          const req = await SpeechRecognition.requestPermissions();
          if (req.speechRecognition !== 'granted') {
            this.emit({ type: 'error', message: 'Microphone permission denied' });
            return false;
          }
        }
        const avail = await SpeechRecognition.available();
        if (!avail.available) {
          this.emit({ type: 'error', message: 'Speech recognition unavailable on this device' });
          return false;
        }
        const sub = await SpeechRecognition.addListener('partialResults', (d) => {
          const text = d.matches?.[0];
          if (text) this.handleTranscript(text, true);
        });
        this.nativeStop = () => {
          void sub.remove();
          void SpeechRecognition.stop().catch(() => {});
        };
        await SpeechRecognition.start({ language: this.lang, partialResults: true, popup: false });
      } else {
        const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const rec = new SR();
        rec.lang = this.lang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.onresult = (ev: any) => {
          let interim = '';
          for (let i = ev.resultIndex; i < ev.results.length; i++) {
            const r = ev.results[i];
            if (r.isFinal) this.handleTranscript(r[0].transcript, true);
            else interim += r[0].transcript;
          }
          if (interim) this.emit({ type: 'partial', text: interim });
        };
        rec.onerror = (ev: any) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            this.emit({ type: 'error', message: 'Microphone blocked. Allow mic access, or type your command.' });
            this.listening = false;
            this.wantListening = false;
            this.emit({ type: 'listening', on: false });
          }
        };
        rec.onend = () => {
          // auto-restart to keep a continuous session alive
          if (this.wantListening && !this.micMutedForSpeech) {
            try {
              rec.start();
            } catch {
              this.listening = false;
              this.emit({ type: 'listening', on: false });
            }
          } else {
            this.listening = false;
            this.emit({ type: 'listening', on: false });
          }
        };
        this.webRec = rec;
        rec.start();
      }
      this.listening = true;
      this.emit({ type: 'listening', on: true });
      return true;
    } catch (e: any) {
      this.emit({ type: 'error', message: e?.message ?? 'Could not start the microphone' });
      this.listening = false;
      this.emit({ type: 'listening', on: false });
      return false;
    }
  }

  private async pauseMic() {
    if (isNative) await SpeechRecognition.stop().catch(() => {});
    else if (this.webRec) {
      try {
        this.webRec.stop();
      } catch {}
    }
  }
  private async resumeMic() {
    if (isNative) {
      await SpeechRecognition.start({ language: this.lang, partialResults: true, popup: false }).catch(() => {});
    } else if (this.webRec) {
      try {
        this.webRec.start();
      } catch {}
    }
  }

  async stopListening() {
    this.wantListening = false;
    if (isNative && this.nativeStop) this.nativeStop();
    else if (this.webRec) {
      try {
        this.webRec.stop();
      } catch {}
    }
    this.listening = false;
    this.emit({ type: 'listening', on: false });
  }

  toggleListening() {
    return this.listening ? this.stopListening() : this.startListening();
  }

  /** Feed a transcript (from mic OR the typed fallback box). */
  handleTranscript(text: string, final: boolean) {
    const { text: clean } = stripWakeWord(text);
    if (!final) {
      this.emit({ type: 'partial', text: clean });
      return;
    }
    const parse = parseVoiceCommand(clean);
    this.emit({ type: 'command', parse });
  }

  /** Typed command entry point. */
  submitText(text: string) {
    this.handleTranscript(text, true);
  }
}

export const coach = new VoiceCoach();
