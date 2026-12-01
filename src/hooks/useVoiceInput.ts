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

function isNativePlatform(): boolean {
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
  const watchdogRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const deliveredRef = useRef(false);
  const latestTranscriptRef = useRef('');
  const callbackRef = useRef(onFinalTranscript);
  callbackRef.current = onFinalTranscript;

  const isNative = isNativePlatform();
  const isSupported = isNative || getSpeechRecognitionCtor() !== null;

  const clearWatchdog = useCallback(() => {
    if (watchdogRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(watchdogRef.current);
      watchdogRef.current = null;
    }
  }, []);

  const deliverOnce = useCallback((text: string) => {
    const cleaned = text.trim();
    if (!cleaned || deliveredRef.current) return;
    deliveredRef.current = true;
    setInterimTranscript('');
    callbackRef.current(cleaned);
  }, []);

  const stop = useCallback(() => {
    clearWatchdog();
    if (isNative) {
      setIsListening(false);
      // Fire-and-forget: SpeechRecognition.stop() im Android-Plugin ruft kein call.resolve() auf!
      void import('@capacitor-community/speech-recognition')
        .then(({ SpeechRecognition }) =>
          Promise.race([
            SpeechRecognition.stop(),
            new Promise((resolve) => setTimeout(resolve, 300)),
          ]),
        )
        .catch(() => {});
      deliverOnce(latestTranscriptRef.current);
      return;
    }

    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors when already ended
    }
    setIsListening(false);
    deliverOnce(latestTranscriptRef.current);
  }, [isNative, clearWatchdog, deliverOnce]);

  const startNative = useCallback(
    async (sessionId: number) => {
      try {
        const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
        const avail = await SpeechRecognition.available();
        if (!avail.available) {
          setError(
            'Auf diesem Gerät ist kein Google-Spracherkennungsdienst aktiv. Bitte in den Android-Einstellungen Google-Spracheingabe aktivieren.',
          );
          return;
        }

        const perm = await SpeechRecognition.checkPermissions();
        if (perm.speechRecognition !== 'granted') {
          const req = await SpeechRecognition.requestPermissions();
          if (req.speechRecognition !== 'granted') {
            setError(
              'Mikrofon-Berechtigung wurde verweigert. Bitte in den Android-App-Einstellungen erlauben.',
            );
            return;
          }
        }

        if (sessionId !== sessionIdRef.current) return;
        setIsListening(true);

        // Wichtig: NIEMALS vorher await SpeechRecognition.stop() aufrufen —
        // stop() im Android-Java-Plugin ruft kein call.resolve() auf und würde für immer hängen!
        // popup: true startet den zuverlässigen nativen Google-Sprachdialog und liefert { matches } direkt zurück.
        try {
          const res = await SpeechRecognition.start({
            language: 'de-DE',
            maxResults: 1,
            prompt: 'Sprich los: z. B. 3 Kartoffeln, 5 Bananen, 7 Kiwis, 500g Mehl',
            partialResults: false,
            popup: true,
          });
          if (sessionId !== sessionIdRef.current) return;
          setIsListening(false);
          const match = res?.matches?.[0]?.trim() ?? '';
          if (match) {
            latestTranscriptRef.current = match;
            deliverOnce(match);
          }
        } catch (popupErr) {
          if (sessionId !== sessionIdRef.current) return;
          const msg = popupErr instanceof Error ? popupErr.message : String(popupErr ?? '');
          // Nutzer hat Dialog abgebrochen (Activity.RESULT_CANCELED === "0")
          if (msg === '0') {
            setIsListening(false);
            return;
          }

          // Fallback auf Inline-SpeechRecognizer ohne Dialog (partialResults: false resolves cleanly in onResults)
          try {
            const inlineRes = await SpeechRecognition.start({
              language: 'de-DE',
              maxResults: 1,
              partialResults: false,
              popup: false,
            });
            if (sessionId !== sessionIdRef.current) return;
            setIsListening(false);
            const match = inlineRes?.matches?.[0]?.trim() ?? '';
            if (match) {
              latestTranscriptRef.current = match;
              deliverOnce(match);
            } else {
              setError('Keine Sprache erkannt — bitte direkt nach dem Drücken sprechen.');
            }
          } catch (inlineErr) {
            if (sessionId !== sessionIdRef.current) return;
            setIsListening(false);
            const inlineMsg =
              inlineErr instanceof Error ? inlineErr.message : String(inlineErr ?? '');
            if (inlineMsg === 'No match' || inlineMsg === 'No speech input') {
              setError('Keine Sprache erkannt — bitte erneut versuchen.');
            } else if (inlineMsg === 'Insufficient permissions') {
              setError('Mikrofon-Berechtigung fehlt. Bitte in den App-Einstellungen freigeben.');
            } else {
              setError(`Spracherkennung fehlgeschlagen (${inlineMsg || msg || 'Unbekannt'}).`);
            }
          }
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
    },
    [deliverOnce],
  );

  const start = useCallback(() => {
    const sessionId = ++sessionIdRef.current;
    deliveredRef.current = false;
    latestTranscriptRef.current = '';
    clearWatchdog();
    setError(null);
    setInterimTranscript('');

    if (isNative) {
      void startNative(sessionId);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError(
        'Dieser Browser unterstützt leider keine direkte Web-Spracherkennung. Tipp: Nutze Chrome, die Android-APK oder das Mikrofon deiner Handy-Tastatur!',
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
    let hasStarted = false;

    // Watchdog: Falls Browser-Spracherkennung stumm hängt und weder onstart noch onerror feuert
    if (typeof window !== 'undefined') {
      watchdogRef.current = window.setTimeout(() => {
        if (sessionId !== sessionIdRef.current || hasStarted) return;
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        setIsListening(false);
        setError(
          'Spracherkennung im Browser reagiert nicht. Bitte Mikrofon-Berechtigung prüfen oder in der Android-APK nutzen.',
        );
      }, 2500);
    }

    recognition.onstart = () => {
      if (sessionId !== sessionIdRef.current) return;
      hasStarted = true;
      clearWatchdog();
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      if (sessionId !== sessionIdRef.current) return;
      hasStarted = true;
      clearWatchdog();
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = (res[0]?.transcript ?? '').trim();
        if (!txt) continue;

        if (res.isFinal) {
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
      hasStarted = true;
      clearWatchdog();
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Mikrofon-Zugriff wurde verweigert. Bitte in den Browser-Einstellungen erlauben.');
      } else if (event.error === 'no-speech') {
        setError('Keine Sprache erkannt — bitte direkt nach dem Tippen lossprechen.');
      } else if (event.error === 'network') {
        setError(
          'Browser-Spracherkennung benötigt eine Google/Internet-Verbindung (oder nutze das Tastatur-Mikrofon / die Android-APK).',
        );
      } else if (event.error !== 'aborted') {
        setError(`Spracherkennung fehlgeschlagen (${event.error}).`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      if (sessionId !== sessionIdRef.current) return;
      clearWatchdog();
      setIsListening(false);
      const combined = (finalBuffer + ' ' + latestInterim).trim() || latestTranscriptRef.current;
      deliverOnce(combined);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      clearWatchdog();
      setError('Spracherkennung konnte nicht gestartet werden.');
      setIsListening(false);
    }
  }, [isNative, startNative, clearWatchdog, deliverOnce]);

  useEffect(() => {
    return () => {
      sessionIdRef.current++;
      clearWatchdog();
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
    };
  }, [clearWatchdog]);

  return {
    isNative,
    isSupported,
    isListening,
    interimTranscript,
    error,
    clearError: () => setError(null),
    start,
    stop,
  };
}
