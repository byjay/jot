/// <reference types="vite/client" />

declare const __BUILD_TIMESTAMP__: string;

interface ImportMetaEnv {
  readonly VITE_GROQ_ENDPOINT?: string;
  readonly VITE_GROQ_MODEL?: string;
  readonly VITE_KAKAO_JS_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
