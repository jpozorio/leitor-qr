'use strict';
// Ao publicar qualquer mudança, aumente a versão: é isso que atualiza os celulares.
const VERSAO = 'leitor-qr-v1';
const ARQUIVOS = ['./', 'style.css', 'conteudo.js', 'app.js', 'manifest.webmanifest',
  'vendor/zxing_reader.js', 'vendor/zxing_reader.wasm', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO)
    .then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // O domínio github.io é compartilhado com outros projetos: só apaga caches deste app.
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('leitor-qr-') && k !== VERSAO).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async (c) =>
    (await c.match(request.mode === 'navigate' ? './' : request)) ?? fetch(request)));
});
