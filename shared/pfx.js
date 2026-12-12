// pixelfx(github.com/patch-gg/pixelfx, MIT) 이펙트를 화면 위 투명 캔버스에 실시간으로 그린다.
// 스프라이트 시트(1MB+) 대신 효과 코드를 그대로 돌려 용량을 줄였다. 저해상도로 그리고 CSS 로 키워 픽셀이 보이게 한다.
import { createFrame, clearFrame, createFx, composite } from './pixelfx/src/core/index.js';

const MODS = {
  sunburst: () => import('./pixelfx/src/fx/holy/sunburst.js'),
  confetti: () => import('./pixelfx/src/fx/ui/confetti.js'),
  firework: () => import('./pixelfx/src/fx/explosions/firework-burst.js'),
};
const cache = {};
const mod = name => (cache[name] ??= MODS[name]());

/**
 * canvas 위에 픽셀 이펙트 레이어를 만든다. 가로 pxW 픽셀 해상도(세로는 화면비대로).
 * play(name, { u, v, ...opts }) — u,v 는 캔버스 안 상대 위치(0~1). 반환된 핸들의 stop() 으로 루프를 끝낸다.
 */
export function pixelLayer(canvas, pxW = 200) {
  const g = canvas.getContext('2d');
  let frame, img, W, H;
  const live = new Set();
  function resize() {
    const r = canvas.getBoundingClientRect();
    W = pxW; H = Math.max(1, Math.round(pxW * r.height / Math.max(1, r.width)));
    canvas.width = W; canvas.height = H;
    frame = createFrame(W, H); img = g.createImageData(W, H);
  }
  resize();
  addEventListener('resize', resize);
  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (live.size) {
      clearFrame(frame);
      for (const fx of live) {
        fx.update(dt);
        if (fx.done()) { live.delete(fx); continue; }
        fx.draw(frame);
      }
      composite(frame, img.data, null);
      g.putImageData(img, 0, 0);
      if (!live.size) g.clearRect(0, 0, W, H);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  return {
    async play(name, { u = 0.5, v = 0.5, ...opts } = {}) {
      const m = await mod(name);
      const fx = createFx(m, { x: Math.round(u * W), y: Math.round(v * H), seed: Math.floor(Math.random() * 1e6), ...opts });
      live.add(fx);
      return fx;
    },
    clear() { for (const fx of live) fx.stop(); },
    preload(names) { return Promise.all(names.map(mod)); },
  };
}
