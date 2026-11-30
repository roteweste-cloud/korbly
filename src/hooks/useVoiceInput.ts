import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResult;
  };
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, unknown>;
  return (win.SpeechRecognition || win.webkitSpeechRecognition || null) as SpeechRecognitionCtor | null;
}

function isNativeAndroid(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function useVoiceInput(onFinalTranscript: (transcript: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const sessionIdRef = useRef(0);
  const deliveredRef = useRef(false);
  const latestTranscriptRef = useRef('');
  const callbackRef = useRef(onFinalTranscript);
  callbackRef.current = onFinalTranscript;

  const isNative = isNativeAndroid();
  const isSupported = isNative || getSpeechRecognitionCtor() !== null;

  const deliverOnce = useCallback((text: string) => {
    const cleaned = text.trim();
    if (!cleaned || deliveredRef.current) return;
    deliveredRef.current = true;
    setInterimTranscript('');
    callbackRef.current(cleaned);
  }, []);

  const stopNative = useCallback(async () => {
    try {
      const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
      await Promise.race([
        SpeechRecognition.stop(),
        new Promise((resolve) => setTimeout(resolve, 900)),
      ]);
      await SpeechRecognition.removeAllListeners().catch(() => {});
    } catch {
      // ignore stop errors when recognizer already finished
    }
    setIsListening(false);
    deliverOnce(latestTranscriptRef.current);
  }, [deliverOnce]);

  const stop = useCallback(() => {
    if (isNative) {
      void stopNative();
      return;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors when already ended
    }
    setIsListening(false);
    deliverOnce(latestTranscriptRef.current);
  }, [isNative, stopNative, deliverOnce]);

  const startNative = useCallback(async (sessionId: number) => {
    try {
      const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
      const avail = await SpeechRecognition.available();
      if (!avail.available) {
        setError('Auf diesem Gerät ist kein Spracherkennungs-Dienst (Google Speech) verfügbar.');
        return;
      }

      const perm = await SpeechRecognition.checkPermissions();
      if (perm.speechRecognition !== 'granted') {
        const req = await SpeechRecognition.requestPermissions();
        if (req.speechRecognition !== 'granted') {
          setError('Mikrofon-Berechtigung wurde verweigert. Bitte in den App-Einstellungen erlauben.');
          return;
        }
      }

      await SpeechRecognition.removeAllListeners().catch(() => {});
      await SpeechRecognition.stop().catch(() => {});

      if (sessionId !== sessionIdRef.current) return;

      await SpeechRecognition.addListener('partialResults', (data: { matches?: string[] }) => {
        if (sessionId !== sessionIdRef.current) return;
        const text = data.matches?.[0]?.trim() ?? '';
        if (text) {
          latestTranscriptRef.current = text;
          setInterimTranscript(text);
        }
      });

      await SpeechRecognition.addListener('listeningState', (data: { status: 'started' | 'stopped' }) => {
        if (sessionId !== sessionIdRef.current) return;
        if (data.status === 'started') {
          setIsListening(true);
        } else if (data.status === 'stopped') {
          setIsListening(false);
          deliverOnce(latestTranscriptRef.current);
          void SpeechRecognition.removeAllListeners().catch(() => {});
        }
      });

      setIsListening(true);

      try {
        await SpeechRecognition.start({
          language: 'de-DE',
          maxResults: 1,
          prompt: 'z. B. 3 Kartoffeln, 5 Bananen, 500g Mehl',
          partialResults: true,
          popup: false,
        });
      } catch {
        // Fallback auf nativen Google-Sprachdialog (popup: true) auf Geräten ohne Inline-Service
        const res = await SpeechRecognition.start({
          language: 'de-DE',
          maxResults: 1,
          prompt: 'Artikel diktieren (z. B. 3 Kartoffeln, 5 Bananen, 500g Mehl)',
          partialResults: false,
          popup: true,
        });
        if (sessionId !== sessionIdRef.current) return;
        const match = res?.matches?.[0]?.trim() ?? '';
        if (match) {
          latestTranscriptRef.current = match;
          deliverOnce(match);
        }
        setIsListening(false);
      }
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      setIsListening(false);
      setError(
        err instanceof Error
          ? `Spracherkennung fehlgeschlagen: ${err.message}`
          : 'Spracherkennung konnte nicht gestartet werden.',
      );
    }
  }, [deliverOnce]);

  const start = useCallback(() => {
    const sessionId = ++sessionIdRef.current;
    deliveredRef.current = false;
    latestTranscriptRef.current = '';
    setError(null);
    setInterimTranscript('');

    if (isNative) {
      void startNative(sessionId);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(
        'Dieser Browser unterstützt leider keine direkte Web-Spracherkennung. Tipp: Nutze Chrome/Edge, die Android-APK oder das Mikrofon deiner Handy-Tastatur!',
      );
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore
    }

    const recognition = new Ctor();
    const isAndroidBrowser =
      typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent);

    recognition.lang = 'de-DE';
    recognition.interimResults = true;
    recognition.continuous = !isAndroidBrowser;
    recognition.maxAlternatives = 1;

    let finalBuffer = '';
    let lastFinalChunk = '';
    let latestInterim = '';

    recognition.onstart = () => {
      if (sessionId !== sessionIdRef.current) return;
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      if (sessionId !== sessionIdRef.current) return;
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = (res[0]?.transcript ?? '').trim();
        if (!txt) continue;

        if (res.isFinal) {
          // Schutz gegen doppelte isFinal-Events unter Android Chrome
          if (txt !== lastFinalChunk) {
            finalBuffer += (finalBuffer ? ' ' : '') + txt;
            lastFinalChunk = txt;
          }
        } else {
          interim += (interim ? ' ' : '') + txt;
        }
      }
      latestInterim = interim.trim();
      const combined = (finalBuffer + ' ' + latestInterim).trim();
      latestTranscriptRef.current = combined;
      setInterimTranscript(combined);
    };

    recognition.onerror = (event) => {
      if (sessionId !== sessionIdRef.current) return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Mikrofon-Zugriff wurde verweigert. Bitte in den Browser-Einstellungen erlauben.');
      } else if (event.error === 'no-speech') {
        setError('Keine Sprache erkannt — bitte direkt nach dem Tippen lossprechen.');
      } else if (event.error === 'network') {
        setError('Spracherkennung im Browser braucht eine aktive Google/Internet-Verbindung (in der Android-APK auch direkt über Android Speech).');
      } else if (event.error !== 'aborted') {
        setError(`Spracherkennung fehlgeschlagen (${event.error}).`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      if (sessionId !== sessionIdRef.current) return;
      setIsListening(false);
      // Auch nicht-finale Zwischenergebnisse beim Beenden übernehmen statt verwerfen!
      const combined = (finalBuffer + ' ' + latestInterim).trim() || latestTranscriptRef.current;
      deliverOnce(combined);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setError('Spracherkennung konnte nicht gestartet werden.');
      setIsListening(false);
    }
  }, [isNative, startNative, deliverOnce]);

  useEffect(() => {
    return () => {
      sessionIdRef.current++;
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (isNative) {
        void import('@capacitor-community/speech-recognition')
          .then(({ SpeechRecognition }) => SpeechRecognition.removeAllListeners())
          .catch(() => {});
      }
    };
  }, [isNative]);

  return {
    isSupported,
    isListening,
    interimTranscript,
    error,
    clearError: () => setError(null),
    start,
    stop,
  };
}
