/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MCP_BASE?: string;
  readonly VITE_USE_MOCK?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Asset import shims for Leaflet marker images.
declare module "*.png" {
  const src: string;
  export default src;
}
