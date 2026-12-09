import { useEffect, useState } from 'react';
import { promptInstall, useInstallState } from '../lib/pwaInstall';

interface SettingsModalProps {
  /** Beschriftung des Account-Knopfs, z. B. „☁️ Account / Cloud-Save“ oder die E-Mail mit Sync-Status. */
  accountLabel: string;
  /** Rote Markierung, wenn der Cloud-Abgleich gescheitert ist. */
  accountWarning: boolean;
  onOpenAccount: () => void;
  muted: boolean;
  onToggleMute: () => void;
  /** Test-Modus: alle Menüs sofort entsperren (nur auf diesem Gerät). */
  unlockAll: boolean;
  onUnlockAllChange: (on: boolean) => void;
  onClose: () => void;
}

/** Einstellungen des Hauptmenüs. */
export function SettingsModal({
  accountLabel,
  accountWarning,
  onOpenAccount,
  muted,
  onToggleMute,
  unlockAll,
  onUnlockAllChange,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/70 p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="w-full max-w-md rounded-2xl border-4 border-stone-900 bg-amber-50 p-4 text-stone-900 shadow-[0_6px_0_0_#1c1917]"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="settings-title" className="text-2xl font-black">
            ⚙️ Einstellungen
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="grid h-9 w-9 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            ✕
          </button>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={onOpenAccount}
            className={`w-full truncate rounded-xl border-4 border-stone-900 px-3 py-2 text-left text-sm font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none ${
              accountWarning ? 'bg-red-100 text-red-900' : 'bg-white hover:bg-stone-100'
            }`}
          >
            {accountLabel}
          </button>
          <button
            type="button"
            role="switch"
            aria-checked={!muted}
            onClick={onToggleMute}
            className="flex w-full items-center justify-between rounded-xl border-4 border-stone-900 bg-white px-3 py-2 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-stone-100 active:translate-y-0.5 active:shadow-none"
          >
            <span>{muted ? '🔇 Ton ist aus' : '🔊 Ton ist an'}</span>
            <span className="text-xs text-stone-600">{muted ? 'Einschalten' : 'Ausschalten'}</span>
          </button>
        </div>
        <InstallSection />
        <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border-2 border-stone-900 bg-white p-3">
          <input
            type="checkbox"
            role="switch"
            checked={unlockAll}
            onChange={(event) => onUnlockAllChange(event.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-orange-500"
          />
          <span>
            <span className="block text-sm font-black">Alle Menüs sofort entsperren (Test-Modus)</span>
            <span className="block text-xs font-semibold text-stone-600">
              Öffnet Kapseln, Dojo, Arena, Rudel, Labor und alle anderen Bereiche schon vor der nötigen Stage. Gilt nur
              auf diesem Gerät und ändert deinen Spielstand nicht.
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}

/** „App installieren“: echte Abfrage in Chrome, Edge und Android, Anleitung für Safari auf iPhone und iPad. */
function InstallSection() {
  const { canPrompt, installed, ios } = useInstallState();
  const [hint, setHint] = useState<string | null>(null);

  if (installed) {
    return (
      <p className="mt-3 rounded-xl border-2 border-stone-900 bg-emerald-100 px-3 py-2 text-sm font-black">
        ✅ The Battle Dogs läuft als installierte App.
      </p>
    );
  }

  const install = () => {
    if (canPrompt) {
      setHint(null);
      void promptInstall();
    } else if (ios) {
      setHint('Tippe in Safari unten auf „Teilen“ (Quadrat mit Pfeil) und dann auf „Zum Home-Bildschirm“.');
    } else {
      setHint('Öffne das Menü deines Browsers und wähle „App installieren“ oder „Zum Startbildschirm hinzufügen“.');
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={install}
        className="flex w-full items-center justify-between rounded-xl border-4 border-stone-900 bg-amber-300 px-3 py-2 text-sm font-black shadow-[0_3px_0_0_#1c1917] transition hover:bg-amber-200 active:translate-y-0.5 active:shadow-none"
      >
        <span className="whitespace-nowrap">📲 App installieren</span>
        <span className="hidden text-right text-xs text-stone-700 sm:inline">Vollbild, eigenes Icon, offline spielbar</span>
      </button>
      {hint && (
        <p role="status" className="mt-2 rounded-xl border-2 border-stone-900 bg-white px-3 py-2 text-xs font-bold">
          {ios ? '🍏 ' : '💡 '}
          {hint}
        </p>
      )}
    </div>
  );
}
