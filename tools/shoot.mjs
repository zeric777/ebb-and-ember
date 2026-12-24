// Takes screenshots of the running game: serves game/, opens Chrome headless, waits for the scene and
// saves exactly what the page shows. node tools/shoot.mjs <out dir> <scene[?extra=query]>[:name.jpg] ...
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { close, connect, port, wait } from './browser.mjs';

const [outDir, ...jobs] = process.argv.slice(2);
try {
  const send = await connect();
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  for (const job of jobs) {
    const [query, name = `${query.split('&')[0]}.jpg`] = job.split(':');
    await send('Page.navigate', { url: `http://localhost:${port}/${query === 'title' ? '' : `?shot=${query}`}` });
    let ready = false;
    for (let i = 0; i < 150 && !ready; i += 1) {
      await wait(200);
      ready = (await send('Runtime.evaluate', { expression: "window.__shotReady === true || (document.body?.dataset.screen === 'title' && performance.now() > 4000)" })).result?.value === true;
    }
    let quality = 90, bytes;
    do {
      const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality });
      bytes = Buffer.from(data, 'base64');
      quality -= 4;
    } while (bytes.length > 262144 && quality > 40);
    writeFileSync(join(outDir, name), bytes);
    console.log(name, ready ? 'ready' : 'NOT READY', bytes.length, 'bytes');
  }
} finally {
  await close();
}
