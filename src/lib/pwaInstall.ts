import { useSyncExternalStore } from 'react';

/**
 * „App installieren“: Chrome, Edge und Android melden die Installierbarkeit über das Ereignis beforeinstallprompt.
 * Es kommt oft schon beim Laden, deshalb fängt initInstallPrompt() es sofort ab und hebt es für den Knopf auf.
 * Safari auf iPhone und iPad kennt das Ereignis nicht; dort hilft nur der Weg über „Teilen → Zum Home-Bildschirm“.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallState {
  /** Der Browser bietet eine echte Installations-Abfrage an. */
  canPrompt: boolean;
  /** Das Spiel läuft schon als installierte App oder wurde gerade installiert. */
  installed: boolean;
  /** iPhone oder iPad: Installation nur über das Teilen-Menü von Safari. */
  ios: boolean;
}

let deferred: BeforeInstallPromptEvent | null = null;
let justInstalled = false;
let snapshot: InstallState = { canPrompt: false, installed: false, ios: false };
const listeners = new Set<() => void>();

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
}

function isIos(): boolean {
  const iPadAsMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || iPadAsMac;
}

function refresh(): void {
  snapshot = { canPrompt: deferred !== null, installed: justInstalled || isStandalone(), ios: isIos() };
  for (const listener of listeners) listener();
}

/** Einmal beim Start aufrufen, bevor der Browser das Ereignis verschickt. */
export function initInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    justInstalled = true;
    refresh();
  });
  refresh();
}

/** Zeigt die Installations-Abfrage des Browsers; true, wenn der Spieler zugestimmt hat. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null;
  await event.prompt();
  const choice = await event.userChoice;
  refresh();
  return choice.outcome === 'accepted';
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, () => snapshot);
}
