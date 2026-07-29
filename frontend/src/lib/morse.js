export const MORSE_CODE_DICT = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  0: "-----",
  1: ".----",
  2: "..---",
  3: "...--",
  4: "....-",
  5: ".....",
  6: "-....",
  7: "--...",
  8: "---..",
  9: "----.",
  SOS: "...---...",
};

export const REVERSE_MORSE_DICT = Object.fromEntries(
  Object.entries(MORSE_CODE_DICT).map(([letter, code]) => [code, letter]),
);

export const englishToMorse = (text) => {
  if (!text) {
    return "";
  }

  return text
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .map((word) =>
      word
        .split("")
        .map((character) => MORSE_CODE_DICT[character] || character)
        .join(" "),
    )
    .join(" / ");
};

export const morseToEnglish = (morse) => {
  if (!morse) {
    return "";
  }

  return morse
    .trim()
    .split(" / ")
    .map((word) =>
      word
        .split(" ")
        .map((character) => REVERSE_MORSE_DICT[character] || character)
        .join(""),
    )
    .join(" ");
};

export const normalizeEnglish = (value) =>
  value.trim().replace(/\s+/g, " ").toUpperCase();

export const normalizeMorse = (value) =>
  value.trim().replace(/\s+/g, " ").replace(/\s*\/\s*/g, " / ");

export const playAudioTone = (signal) => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) {
      return;
    }

    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    const duration = signal === "." ? 0.08 : 0.24;

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(680, audioContext.currentTime);
    gainNode.gain.setValueAtTime(0.16, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(
      0.0001,
      audioContext.currentTime + duration,
    );

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  } catch (error) {
    console.warn("Unable to play tone:", error);
  }
};

export const playMorseSequence = (sequence) => {
  const filteredSequence = sequence.replace(/[^.\- ]/g, "");
  let offset = 0;

  filteredSequence.split("").forEach((character) => {
    if (character === " ") {
      offset += 160;
      return;
    }

    const signalDuration = character === "." ? 120 : 280;

    window.setTimeout(() => {
      playAudioTone(character);
    }, offset);

    offset += signalDuration;
  });
};
