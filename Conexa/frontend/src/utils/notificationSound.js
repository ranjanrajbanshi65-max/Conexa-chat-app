
let audioContext = null;

const N = (f, t, d, w = "sine", v = 0.045, p = 0, to = null) => ({
  f, t, d, w, v, p, to
});

export const NOTIFICATION_SOUNDS = {
  Aurora: [
    N(659, 0, .18, "sine"),
    N(988, .12, .22, "sine"),
    N(1319, .28, .32, "triangle")
  ],

  Orbit: [
    N(392, 0, .18, "triangle"),
    N(587, .17, .2, "sine"),
    N(784, .34, .28, "triangle")
  ],

  Prism: [
    N(1047, 0, .14, "triangle"),
    N(1319, .08, .2, "sine"),
    N(1568, .2, .28, "triangle")
  ],

  Dewdrop: [
    N(1397, 0, .13, "sine", .04, -.3, 1175),
    N(1760, .17, .2, "sine", .04, .3, 1397)
  ],

  Stardust: [
    N(1568, 0, .12, "sine"),
    N(1760, .13, .12, "triangle"),
    N(2093, .27, .24, "sine")
  ],

  Velvet: [
    N(440, 0, .23, "sine", .06),
    N(554, .2, .24, "sine", .05),
    N(659, .4, .3, "triangle", .045)
  ],

  Ember: [
    N(330, 0, .22, "triangle"),
    N(392, .18, .23, "sine"),
    N(494, .38, .28, "triangle")
  ],

  Comet: [
    N(523, 0, .24, "sine", .05, 0, 1047),
    N(784, .25, .2, "triangle"),
    N(1175, .4, .22, "sine")
  ],

  Bloom: [
    N(523, 0, .2, "sine"),
    N(659, .12, .2, "triangle"),
    N(784, .24, .2, "sine"),
    N(1047, .36, .34, "triangle")
  ],

  EchoGlass: [
    N(880, 0, .17, "sine"),
    N(659, .2, .18, "triangle"),
    N(880, .42, .2, "sine", .035),
    N(1320, .62, .3, "sine")
  ],

  Moonbeam: [
    N(740, 0, .22, "sine"),
    N(988, .2, .24, "triangle"),
    N(1480, .42, .34, "sine")
  ],

  PixelBird: [
    N(1175, 0, .1, "triangle", .04, 0, 1568),
    N(1480, .13, .12, "sine", .04, 0, 1175),
    N(1760, .3, .18, "triangle")
  ],

  Solstice: [
    N(392, 0, .2, "sine"),
    N(494, .15, .2, "sine"),
    N(659, .3, .2, "triangle"),
    N(784, .45, .32, "sine")
  ],

  Ripple: [
    N(587, 0, .12, "sine", .05, -.5),
    N(587, .18, .14, "sine", .04, .5),
    N(784, .36, .22, "triangle")
  ],

  Lullaby: [
    N(784, 0, .25, "sine"),
    N(659, .22, .26, "sine"),
    N(523, .45, .36, "triangle")
  ],

  Nova: [
    N(523, 0, .25, "triangle"),
    N(659, .04, .25, "sine", .035, -.3),
    N(784, .2, .28, "triangle"),
    N(1047, .4, .38, "sine")
  ],

  Cinder: [
    N(294, 0, .2, "triangle"),
    N(370, .17, .2, "triangle"),
    N(440, .35, .32, "sine")
  ],

  Tidal: [
    N(196, 0, .28, "sine", .055),
    N(294, .2, .28, "triangle"),
    N(392, .42, .35, "sine")
  ]
};

function getContext() {
  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) return null;

  if (!audioContext) {
    audioContext = new AudioContextClass();
  }

  return audioContext;
}

// Call from a user interaction to unlock audio.
export async function enableNotificationAudio() {
  try {
    const ctx = getContext();

    if (ctx && ctx.state === "suspended") {
      await ctx.resume();
    }

    return !!ctx && ctx.state === "running";
  } catch (error) {
    console.warn("Audio initialization failed:", error);
    return false;
  }
}

function playNote(ctx, note, start) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = note.w;
  oscillator.frequency.setValueAtTime(note.f, start);

  if (note.to) {
    oscillator.frequency.exponentialRampToValueAtTime(
      note.to,
      start + note.d * 0.8
    );
  }

  const volume = note.v;

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    volume,
    start + 0.018
  );
  gain.gain.setValueAtTime(
    volume * 0.65,
    start + note.d * 0.55
  );
  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    start + note.d
  );

  const panner = ctx.createStereoPanner
    ? ctx.createStereoPanner()
    : null;

  oscillator.connect(gain);

  if (panner) {
    panner.pan.setValueAtTime(note.p, start);
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }

  oscillator.start(start);
  oscillator.stop(start + note.d + 0.02);
}

export function playMessageNotification(sound = "Aurora") {
  const ctx = getContext();

  if (!ctx) return;

  const pattern =
    NOTIFICATION_SOUNDS[sound] ||
    NOTIFICATION_SOUNDS.Aurora;

  const play = () => {
    const baseTime = ctx.currentTime + 0.025;

    pattern.forEach(note => {
      playNote(ctx, note, baseTime + note.t);
    });
  };

  if (ctx.state === "suspended") {
    ctx.resume().then(play).catch(error => {
      console.warn("Notification sound could not play:", error);
    });
  } else {
    play();
  }
}

// Used by the Settings preview button.
export function previewMessageNotification(sound) {
  playMessageNotification(sound);
}
