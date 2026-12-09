// The browser's own speech recognition; the Web Speech API is not in the DOM types.
interface SpeechResultLike {
  0: { transcript: string };
  isFinal: boolean;
}
export interface SpeechEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}
export interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

export function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const VOICE_LANGS = [
  { code: "en-US", label: "EN" },
  { code: "ur-PK", label: "UR" },
] as const;

export const transcriptOf = (event: SpeechEventLike) => {
  let transcript = "";
  for (let i = event.resultIndex; i < event.results.length; i++) transcript += event.results[i][0].transcript;
  return transcript.trim();
};
