/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    inti?: import('./lib/situs').Inti;
    /** Hanya di Pratinjau: alamat sementara untuk foto yang belum tayang */
    fotoSementara?: Record<string, string>;
    pratinjau?: boolean;
  }
}
declare module 'cloudflare:workers' { export const env: Record<string, string | undefined>; }
