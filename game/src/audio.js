// Sound effects, synthesised with WebAudio: no audio files, nothing to download. The context
// is created on the first user gesture (browsers forbid sound before one); every call before
// that, or while muted, is a silent no-op.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq0, freq1, duration, type, gain) {
    const audio = ensure();
    if (audio === null || muted) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const amp = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq0, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(amp);
    amp.connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function noise(duration, gain) {
    const audio = ensure();
    if (audio === null || muted) return;
    const now = audio.currentTime;
    const length = Math.max(1, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = audio.createBufferSource();
    const amp = audio.createGain();
    source.buffer = buffer;
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(amp);
    amp.connect(audio.destination);
    source.start(now);
  }

  function arpeggio(notes, step, type, gain) {
    const audio = ensure();
    if (audio === null || muted) return;
    notes.forEach((freq, index) => {
      const now = audio.currentTime + index * step;
      const oscillator = audio.createOscillator();
      const amp = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(freq, now);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + step * 1.4);
      oscillator.connect(amp);
      amp.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + step * 1.6);
    });
  }

  return {
    /** Call from any user gesture so later sounds are allowed to play. */
    unlock() {
      const audio = ensure();
      if (audio !== null && audio.state === 'suspended') void audio.resume();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    jump() {
      tone(280, 560, 0.14, 'sine', 0.16);
    },
    doubleJump() {
      tone(420, 840, 0.14, 'sine', 0.16);
    },
    corn() {
      tone(880, 880, 0.07, 'triangle', 0.14);
      tone(1318, 1318, 0.09, 'triangle', 0.12);
    },
    feather() {
      arpeggio([523, 659, 784, 1046], 0.07, 'triangle', 0.14);
    },
    pie() {
      arpeggio([392, 523, 659], 0.08, 'sine', 0.15);
    },
    hit() {
      noise(0.22, 0.3);
      tone(160, 60, 0.25, 'sawtooth', 0.2);
    },
    level() {
      arpeggio([523, 659, 784], 0.09, 'square', 0.08);
    },
    escaped() {
      arpeggio([523, 659, 784, 1046, 1318], 0.11, 'triangle', 0.15);
    },
    caught() {
      arpeggio([392, 330, 262, 196], 0.16, 'sawtooth', 0.12);
    },
    click() {
      tone(660, 660, 0.05, 'square', 0.08);
    },
  };
}
