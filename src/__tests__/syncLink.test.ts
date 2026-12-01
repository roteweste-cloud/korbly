import { describe, expect, it } from 'vitest';
import { APP_CONFIG } from '../config/app';
import { buildRoomShareUrl, parseSyncInvite } from '../utils/syncLink';

describe('syncLink', () => {
  it('erzeugt niemals localhost-URLs und unterstützt App-Deep-Links sowie Web-Links', () => {
    const appUrl = buildRoomShareUrl(
      { roomCode: '9F9-QBH', token: '9F9-QBH.secret12345', workerUrl: APP_CONFIG.defaultWorkerUrl },
      'app',
    );
    const webUrl = buildRoomShareUrl(
      { roomCode: '9F9-QBH', token: '9F9-QBH.secret12345', workerUrl: APP_CONFIG.defaultWorkerUrl },
      'web',
    );

    expect(appUrl.startsWith('korbly://sync?')).toBe(true);
    expect(webUrl.startsWith('https://roteweste-cloud.github.io/korbly/?')).toBe(true);
    expect(appUrl).not.toContain('localhost');
    expect(webUrl).not.toContain('localhost');
  });

  it('parst App-Deep-Links, Web-Links und rohe Raum-Tokens zuverlässig', () => {
    const fromApp = parseSyncInvite(
      'korbly://sync?room=9f9-qbh&token=9F9-QBH.abcdef123456&worker=https%3A%2F%2Fkorbly-sync.roteweste.workers.dev',
    );
    expect(fromApp).toEqual({
      roomCode: '9F9-QBH',
      token: '9F9-QBH.abcdef123456',
      workerUrl: 'https://korbly-sync.roteweste.workers.dev',
    });

    const fromWeb = parseSyncInvite(
      'https://roteweste-cloud.github.io/korbly/?room=ABC-123&token=ABC-123.xyz987654321',
    );
    expect(fromWeb).toEqual({
      roomCode: 'ABC-123',
      token: 'ABC-123.xyz987654321',
      workerUrl: APP_CONFIG.defaultWorkerUrl,
    });

    const fromRawToken = parseSyncInvite('XYZ-789.secretkey999999');
    expect(fromRawToken).toEqual({
      roomCode: 'XYZ-789',
      token: 'XYZ-789.secretkey999999',
      workerUrl: APP_CONFIG.defaultWorkerUrl,
    });

    expect(parseSyncInvite('ungültiger text')).toBeNull();
  });
});
