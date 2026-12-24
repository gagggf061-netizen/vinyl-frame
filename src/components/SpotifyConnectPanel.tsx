import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, LogOut, Trash2, X } from 'lucide-react';
import { SpotifySession } from '../types';
import {
  clearSavedClientId,
  clearSpotifySession,
  getRedirectUri,
  getSavedClientId,
  getSavedSpotifySession,
  SPOTIFY_SESSION_KEY,
  startSpotifyPkceAuth,
} from '../utils/spotifyAuth';

interface SpotifyConnectPanelProps {
  session: SpotifySession | null;
  onSessionUpdated: (session: SpotifySession) => void;
  onSessionCleared: () => void;
  onClose: () => void;
  authError: string | null;
}

const POLL_DURATION_MS = 3 * 60 * 1000;
const POLL_INTERVAL_MS = 1000;

export function SpotifyConnectPanel({
  session,
  onSessionUpdated,
  onSessionCleared,
  onClose,
  authError,
}: SpotifyConnectPanelProps) {
  const [clientId, setClientId] = useState(getSavedClientId());
  const [error, setError] = useState<string | null>(authError);
  const [waitingForPopup, setWaitingForPopup] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [fallbackAuthUrl, setFallbackAuthUrl] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  const pollTimerRef = useRef<number | null>(null);
  const pollDeadlineRef = useRef<number>(0);

  const redirectUri = getRedirectUri();
  const trimmedClientId = clientId.trim();
  const isClientIdEmpty = trimmedClientId.length === 0;

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    setError(authError);
  }, [authError]);

  useEffect(() => {
    if (session) {
      setWaitingForPopup(false);
      setPopupBlocked(false);
      setFallbackAuthUrl(null);
      stopPolling();
    }
  }, [session]);

  useEffect(() => {
    const checkForSavedSession = () => {
      const saved = getSavedSpotifySession();
      if (saved && saved.accessToken !== session?.accessToken) {
        stopPolling();
        setWaitingForPopup(false);
        setPopupBlocked(false);
        setFallbackAuthUrl(null);
        setError(null);
        onSessionUpdated(saved);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SPOTIFY_SESSION_KEY && e.newValue) {
        checkForSavedSession();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      stopPolling();
    };
  }, [onSessionUpdated, session?.accessToken]);

  const startWaitingForSession = () => {
    stopPolling();
    pollDeadlineRef.current = Date.now() + POLL_DURATION_MS;
    setWaitingForPopup(true);
    pollTimerRef.current = window.setInterval(() => {
      const saved = getSavedSpotifySession();
      if (saved && saved.accessToken !== session?.accessToken) {
        stopPolling();
        setWaitingForPopup(false);
        setPopupBlocked(false);
        setFallbackAuthUrl(null);
        setError(null);
        onSessionUpdated(saved);
        return;
      }
      if (Date.now() >= pollDeadlineRef.current) {
        stopPolling();
        setWaitingForPopup(false);
      }
    }, POLL_INTERVAL_MS);
  };

  const handleCopyUri = async () => {
    try {
      await navigator.clipboard.writeText(redirectUri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);

    if (!trimmedClientId) {
      setError('Эхлээд Spotify Client ID-гаа оруулна уу.');
      return;
    }

    try {
      const { url, opened } = await startSpotifyPkceAuth(trimmedClientId);
      setFallbackAuthUrl(url);
      startWaitingForSession();
      if (!opened) {
        setPopupBlocked(true);
        setError(
          'Шинэ цонх нээх зөвшөөрөл хэрэгтэй байна. Хөтчийн popup хаалтыг унтраагаад дахин оролдоно уу.'
        );
      }
    } catch (err) {
      setWaitingForPopup(false);
      setError(err instanceof Error ? err.message : 'Холбогдож чадсангүй.');
    }
  };

  const handleDisconnect = () => {
    stopPolling();
    clearSpotifySession();
    setWaitingForPopup(false);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);
    onSessionCleared();
  };

  const handleClearClientId = () => {
    stopPolling();
    clearSavedClientId();
    clearSpotifySession();
    setClientId('');
    setError(null);
    setWaitingForPopup(false);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);
    onSessionCleared();
  };

  return (
    <div className="rounded-2xl border border-black/14 bg-white p-4 sm:p-5 text-[#141413] shadow-sm space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <h4 className="text-base font-bold leading-tight text-[#141413]">
            Spotify холбох
          </h4>
          {session && (
            <p className="text-xs sm:text-sm text-[#525250] leading-relaxed">
              Таны Spotify бүртгэл холбогдсон байна. Доорх хэсгээс плейлистүүдээ нээх эсвэл дуу хайж дискэндээ онооно уу.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="h-9 w-9 rounded-full hover:bg-black/8 flex items-center justify-center text-[#525250] shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {session ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/10">
          <div className="text-xs sm:text-sm">
            <span className="text-[#525250]">Хэрэглэгч: </span>
            <span className="font-bold text-[#141413]">
              {session.displayName || 'Spotify хэрэглэгч'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClearClientId}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-medium text-[#525250] hover:text-[#912822] hover:border-[#912822] transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Client ID арилгах</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-2 text-xs font-semibold text-[#141413] hover:bg-[#912822] hover:text-white hover:border-[#912822] transition-colors cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Салгах</span>
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleConnect} className="space-y-3.5 pt-2 border-t border-black/10">
          {/* Numbered setup steps above Client ID field */}
          <ol className="rounded-xl bg-[#F4F3EF] border border-black/8 px-3.5 py-3 space-y-1.5 text-xs sm:text-sm text-[#141413] leading-relaxed">
            <li>
              1){' '}
              <a
                href="https://developer.spotify.com/dashboard"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#141413] underline underline-offset-2 hover:text-[#1DB954] inline-flex items-center gap-1"
              >
                <span>developer.spotify.com/dashboard</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>{' '}
              дээр app үүсгэ
            </li>
            <li>2) Redirect URI-г яг хуулж бүртгэ</li>
            <li>3) Client ID-г энд оруул</li>
            <li>4) Spotify холбох дар</li>
          </ol>

          <div>
            <p className="text-xs font-semibold text-[#141413] mb-1.5">
              Redirect URI (Spotify Dashboard-даа бүртгэнэ үү)
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 break-all rounded-xl bg-[#F4F3EF] border border-black/8 px-3 py-2 text-[11px] font-mono text-[#141413]">
                {redirectUri}
              </code>
              <button
                type="button"
                onClick={handleCopyUri}
                className="inline-flex items-center gap-1.5 rounded-xl border border-black/18 bg-white px-3 py-2 text-xs font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                {copiedUri ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedUri ? 'Хуулав' : 'Хуулах'}</span>
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="spotify-client-id"
                className="block text-xs font-semibold text-[#141413]"
              >
                Spotify Client ID
              </label>
              <button
                type="button"
                onClick={handleClearClientId}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#525250] hover:text-[#912822] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                <span>Client ID арилгах</span>
              </button>
            </div>
            <input
              id="spotify-client-id"
              type="text"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                if (error && e.target.value.trim()) setError(null);
              }}
              placeholder="Жишээ нь: a1b2c3d4e5f6..."
              className="w-full rounded-xl border border-black/20 bg-white px-3.5 py-2.5 text-sm font-mono text-[#141413] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#1DB954]"
            />
          </div>

          {waitingForPopup && !popupBlocked && (
            <p className="text-xs font-medium text-[#141413] bg-[#1DB954]/12 border border-[#1DB954]/30 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Шинэ цонхонд Spotify-д нэвтэрч зөвшөөрнө үү. Холбогдмогц энэ хэсэг автоматаар шинэчлэгдэнэ.
            </p>
          )}

          {error && (
            <div className="text-xs font-semibold text-[#912822] bg-[#912822]/8 rounded-xl px-3.5 py-2.5 space-y-2 leading-relaxed">
              <p>{error}</p>
              {popupBlocked && fallbackAuthUrl && (
                <a
                  href={fallbackAuthUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-4 py-2 text-xs font-bold text-[#111214] hover:bg-[#19a64a] transition-colors"
                >
                  <span>Spotify нэвтрэх хуудсыг нээх</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            {waitingForPopup && !popupBlocked && fallbackAuthUrl && (
              <a
                href={fallbackAuthUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#525250] hover:text-[#141413] underline underline-offset-2 mr-auto"
              >
                <span>Spotify нэвтрэх хуудсыг нээх</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <button
              type="submit"
              disabled={isClientIdEmpty}
              className={`w-full sm:w-auto inline-flex items-center justify-center rounded-full px-6 py-2.5 text-sm font-bold transition-colors whitespace-nowrap ${
                isClientIdEmpty
                  ? 'bg-[#D6D6D2] text-[#7A7A75] cursor-not-allowed'
                  : 'bg-[#1DB954] text-[#111214] hover:bg-[#19a64a] cursor-pointer'
              }`}
            >
              Spotify холбох
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
