import { useEffect, type ReactNode } from 'react';

interface ModalShellProps {
  /** Eindeutige ID der Überschrift für aria-labelledby. */
  titleId: string;
  title: ReactNode;
  /** Zusatzzeile unter der Überschrift. */
  subtitle?: ReactNode;
  /** Tailwind-Klasse für die Höchstbreite, z. B. „max-w-3xl“. */
  width?: string;
  onClose: () => void;
  children: ReactNode;
}

/** Gemeinsamer Rahmen für Menü-Fenster: abgedunkelter Hintergrund, Escape und Klick daneben schließen. */
export function ModalShell({ titleId, title, subtitle, width = 'max-w-3xl', onClose, children }: ModalShellProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/70 p-2 sm:p-3"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[94dvh] w-full ${width} flex-col rounded-2xl border-4 border-stone-900 bg-amber-50 text-stone-900 shadow-[0_6px_0_0_#1c1917]`}
      >
        <div className="flex items-start justify-between gap-2 border-b-4 border-stone-900 p-3 sm:p-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-black sm:text-2xl">
              {title}
            </h2>
            {subtitle && <div className="text-xs font-bold text-stone-600 sm:text-sm">{subtitle}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border-4 border-stone-900 bg-white text-lg font-black shadow-[0_3px_0_0_#1c1917] transition active:translate-y-0.5 active:shadow-none"
          >
            ✕
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">{children}</div>
      </div>
    </div>
  );
}
