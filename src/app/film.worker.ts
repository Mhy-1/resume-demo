import { expose } from '../core/expose';
import type { Exposure } from '../core/expose';

addEventListener('message', ({ data }: MessageEvent<Exposure & { id: number }>) => {
  const film = expose(data);
  postMessage({ id: data.id, film }, { transfer: [film.buffer] });
});
