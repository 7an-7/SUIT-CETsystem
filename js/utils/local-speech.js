export function createLocalEnglishUtterance(text, rate = 1) {
  if (typeof SpeechSynthesisUtterance !== 'function') return null;
  const voice = window.speechSynthesis?.getVoices().find((entry) =>
    entry.localService && /^en(?:-|$)/i.test(entry.lang));
  if (!voice) return null;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  utterance.rate = rate;
  return utterance;
}
