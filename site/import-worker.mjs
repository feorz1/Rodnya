import { buildReport, mediaPath } from './model.mjs';
async function decode(file, name) {
  try {
    return JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  } catch {
    throw new Error(`Не удалось прочитать ${name}. Проверьте, что это корректный JSON.`);
  }
}
self.addEventListener('message', async ({ data }) => {
  try {
    const input = await decode(data.file, 'выгрузку');
    const config = data.settings ? await decode(data.settings, 'файл настроек') : {};
    if (!config || Array.isArray(config) || typeof config !== 'object') throw new Error('Настройки должны быть объектом JSON.');
    const mediaHashes = new Map();
    if (data.media.length && Array.isArray(input.messages) && self.crypto?.subtle) {
      const selected = new Map(data.media);
      const files = new Set(input.messages.filter((m) => ['animation','sticker'].includes(m?.media_type) || m?.mime_type === 'image/gif')
        .map((m) => mediaPath(m.file)).filter(Boolean));
      for (const path of files) {
        const file = selected.get(path);
        if (!file?.size || file.size > 32*1024*1024) continue;
        const hash = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
        mediaHashes.set(path,Array.from(new Uint8Array(hash),(byte) => byte.toString(16).padStart(2,'0')).join(''));
      }
    }
    const report = buildReport(input, { ...config, ...data.overrides }, { suggestions: true, mediaHashes:mediaHashes.size ? mediaHashes : undefined });
    if (typeof config.useCover === 'boolean') report.cover = config.useCover;
    self.postMessage({ report });
  } catch (error) {
    self.postMessage({ error: error.message || 'Импорт прерван.' });
  }
});
