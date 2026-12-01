import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSpeechRecognition = {
  available: vi.fn(),
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  start: vi.fn(),
  stop: vi.fn(),
};

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: vi.fn(() => true),
  },
}));

vi.mock('@capacitor-community/speech-recognition', () => ({
  SpeechRecognition: mockSpeechRecognition,
}));

import { useVoiceInput } from '../hooks/useVoiceInput';

describe('useVoiceInput (Native Android)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSpeechRecognition.available.mockResolvedValue({ available: true });
    mockSpeechRecognition.checkPermissions.mockResolvedValue({ speechRecognition: 'granted' });
    mockSpeechRecognition.stop.mockImplementation(() => new Promise(() => {})); // Simuliert hängendes stop() im Plugin!
  });

  it('startet popup: true ohne auf stop() zu hängen und liefert erkannte Artikel zurück', async () => {
    mockSpeechRecognition.start.mockResolvedValue({
      matches: ['3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl'],
    });

    const onFinal = vi.fn();
    const { result } = renderHook(() => useVoiceInput(onFinal));

    await act(async () => {
      result.current.start();
    });

    expect(mockSpeechRecognition.stop).not.toHaveBeenCalled();
    expect(mockSpeechRecognition.start).toHaveBeenCalledWith(
      expect.objectContaining({
        language: 'de-DE',
        popup: true,
        partialResults: false,
      }),
    );
    expect(onFinal).toHaveBeenCalledWith('3 Kartoffeln 5 Bananen 7 Kiwis 500g Mehl');
    expect(result.current.error).toBeNull();
  });

  it('zeigt klare Fehlermeldung wenn Mikrofon-Berechtigung verweigert wird', async () => {
    mockSpeechRecognition.checkPermissions.mockResolvedValue({ speechRecognition: 'denied' });
    mockSpeechRecognition.requestPermissions.mockResolvedValue({ speechRecognition: 'denied' });

    const onFinal = vi.fn();
    const { result } = renderHook(() => useVoiceInput(onFinal));

    await act(async () => {
      result.current.start();
    });

    expect(onFinal).not.toHaveBeenCalled();
    expect(result.current.error).toContain('Mikrofon-Berechtigung');
  });
});
