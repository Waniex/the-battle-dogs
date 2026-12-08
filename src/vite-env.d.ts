/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Projekt-URL aus Supabase (Project Settings → API), z. B. https://abcd.supabase.co */
  readonly VITE_SUPABASE_URL?: string;
  /** Öffentlicher Anon-Key aus Supabase (Project Settings → API). */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
