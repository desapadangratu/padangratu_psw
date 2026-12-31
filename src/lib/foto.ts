/** Semua id foto di dalam satu isi, termasuk foto perangkat desa dan BPD (kolom ketiga tiap baris). */
export const fotoDi = (d: Record<string, any> | null | undefined): string[] => [...(Array.isArray(d?.foto) ? d.foto : []), ...['perangkat', 'bpd'].flatMap((k) => (Array.isArray(d?.[k]) ? d![k].map((r: any) => r?.[2]) : []))].filter((x) => typeof x === 'string' && x);
/* Foto: "bawaan:nama" ada di public/foto, selain itu berasal dari Supabase lewat /media */
export const FOTO_BAWAAN = ['biji-kakao', 'kakao', 'kakao-pohon', 'kopi', 'kopi-jemur', 'padi', 'sangrai', 'sawah'];
export const alamatFoto = (id: string | undefined, ukuran: 'penuh' | 'og' = 'penuh') => {
  if (!id) return null;
  const b = /^bawaan:([a-z-]+)$/.exec(id)?.[1];
  if (b) return !FOTO_BAWAAN.includes(b) ? null : ukuran === 'og' ? { src: `/foto/${b}-og.jpg`, srcset: '' } : { src: `/foto/${b}-1200.webp`, srcset: [400, 800, 1200, 1527].map((w) => `/foto/${b}-${w}.webp ${w}w`).join(', ') };
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  return ukuran === 'og' ? { src: `/media/${id}/og.jpg`, srcset: '' } : { src: `/media/${id}/1600.jpg`, srcset: `/media/${id}/800.jpg 800w, /media/${id}/1600.jpg 1600w` };
};
