/* 바닥 그림 네 장(나무·타일·흙·풀)을 읽어 한 묶음(겹 그림)으로 만든다. 그림은 게임 파일 안에 함께 들어 있다.
 * 읽지 못하면 shared.uArtOn이 0으로 남아, 그림 없이 지금까지의 색으로 그린다. */
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { shared } from './surface.js';
import wood from '../art/wood.webp';
import tile from '../art/tile.webp';
import soil from '../art/soil.webp';
import turf from '../art/turf.webp';

const picture = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('그림을 읽지 못함')); im.src = src; });

export async function loadArt(N = 1024) {
  try {
    const list = await Promise.all([wood, tile, soil, turf].map(picture)), data = new Uint8Array(N * N * 4 * list.length), c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
    list.forEach((im, i) => { g.drawImage(im, 0, 0, N, N); data.set(g.getImageData(0, 0, N, N).data, i * N * N * 4); });
    const t = new DataArrayTexture(data, N, N, list.length); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    shared.uArt.value = t; shared.uArtOn.value = 1;
  } catch (e) { console.warn('바닥 그림 없이 그립니다:', e && e.message); }
}
