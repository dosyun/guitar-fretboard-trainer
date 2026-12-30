import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from '../i18n';

function stopTracks(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}

function micError(error: unknown): string {
  const name = (error as { name?: string } | null)?.name;
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return t('マイクの使用が許可されていません。ブラウザのサイト設定でマイクを許可してから、もう一度お試しください。');
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return t('マイクが見つかりません。マイクを接続してから、もう一度お試しください。');
  }
  return t('マイクを使用できません。ほかのアプリで使用中でないか、接続とブラウザの設定を確認してください。');
}

/** 音声の保存や解析は行わず、利用中のマイクの所有権だけを管理する。 */
export function useGuitarMic() {
  const [active, setActive] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const generation = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const request = useRef<{ promise: Promise<MediaStream | null> } | null>(null);
  const removeTrackListeners = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    generation.current++;
    request.current = null;
    removeTrackListeners.current?.();
    removeTrackListeners.current = null;
    if (stream.current) stopTracks(stream.current);
    stream.current = null;
    if (mounted.current) {
      setActive(false);
      setPending(false);
    }
  }, []);

  const start = useCallback((): Promise<MediaStream | null> => {
    if (!mounted.current || (typeof document !== 'undefined' && document.hidden)) {
      return Promise.resolve(null);
    }
    if (stream.current) return Promise.resolve(stream.current);
    if (request.current) return request.current.promise;
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError(t('このブラウザではマイクを使用できません。対応ブラウザでHTTPSのページを開いてください。'));
      return Promise.resolve(null);
    }
    const id = ++generation.current;
    setPending(true);
    let acquisition: Promise<MediaStream>;
    try {
      acquisition = navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false,
      });
    } catch (cause) {
      setPending(false);
      setError(micError(cause));
      return Promise.resolve(null);
    }
    const current = { promise: Promise.resolve<MediaStream | null>(null) };
    request.current = current;
    current.promise = acquisition.then((acquired) => {
      if (!mounted.current || id !== generation.current ||
        (typeof document !== 'undefined' && document.hidden)) {
        stopTracks(acquired);
        return null;
      }
      if (!acquired.getAudioTracks().some((track) => track.readyState === 'live')) {
        stopTracks(acquired);
        throw new Error('No live audio track');
      }
      stream.current = acquired;
      const tracks = acquired.getTracks();
      tracks.forEach((track) => track.addEventListener('ended', stop));
      removeTrackListeners.current = () => tracks.forEach((track) => track.removeEventListener('ended', stop));
      setActive(true);
      return acquired;
    }).catch((cause: unknown) => {
      if (mounted.current && id === generation.current) setError(micError(cause));
      return null;
    }).finally(() => {
      if (request.current === current) {
        request.current = null;
        if (mounted.current) setPending(false);
      }
    });
    return current.promise;
  }, [stop]);

  useEffect(() => {
    mounted.current = true;
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', stop);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', stop);
      stop();
    };
  }, [stop]);

  return { active, pending, error, start, stop };
}
