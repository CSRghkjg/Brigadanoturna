// Detetor de nudez em segundo plano: corre fora do ecrã, por isso a app não encrava.
/* global nsfwjs */
let modelo = null;
try {
  importScripts('vendor/tf.min.js', 'vendor/nsfwjs.min.js', 'vendor/nsfw-modelo.min.js', 'vendor/nsfw-pesos.min.js');
  modelo = nsfwjs.load().catch(() => null);
} catch (e) { modelo = Promise.resolve(null); }

self.onmessage = async (e) => {
  const { id, imagem } = e.data;
  let nudez = false;
  try {
    const m = await modelo;
    if (m) {
      const r = {};
      (await m.classify(imagem)).forEach((x) => { r[x.className] = x.probability; });
      nudez = (r.Porn || 0) + (r.Hentai || 0) >= 0.5 || (r.Sexy || 0) >= 0.85;
    }
  } catch (x) { /* sem verificação para esta foto */ }
  self.postMessage({ id, nudez, analisada: !!(await modelo) });
};
