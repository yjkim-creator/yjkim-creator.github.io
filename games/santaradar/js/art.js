/*
 * 그림 파일 모음
 * ------------------------------------------------------------
 * 산타 썰매 그림은 img/sleigh.svg 하나를 레이더와 게임이 같이 써요.
 * 다른 그림(예: AI로 만든 그림)으로 바꾸고 싶으면:
 *   1) 투명 배경 PNG나 SVG를 img/ 폴더에 넣고 (오른쪽을 보고 나는 모습, 가로로 긴 그림)
 *   2) 아래 SLEIGH_URL 을 그 파일 이름으로 바꾸고
 *   3) SLEIGH_ANCHOR 를 "썰매 가운데(선물이 떨어지는 곳)"의 위치로 맞춰 주세요.
 *      [가로 비율, 세로 비율] 이에요. 예: [0.3, 0.6] = 왼쪽에서 30%, 위에서 60%.
 *   4) SLEIGH_ASPECT 를 그림의 가로÷세로 값으로 맞춰 주세요.
 */
(function () {
  'use strict';
  const SLEIGH_URL = 'img/sleigh.svg';
  const SLEIGH_ANCHOR = [0.27, 0.62];
  const SLEIGH_ASPECT = 460 / 230;

  const img = new Image();
  const Art = {
    ready: false,
    // (x, y) 에 썰매 가운데가 오도록 그려요. width 는 그림 전체 폭(px).
    drawSleigh(ctx, x, y, width, flip, angle) {
      if (!this.ready) return false;
      const h = width / SLEIGH_ASPECT;
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.scale(-1, 1);
      if (angle) ctx.rotate(flip ? -angle : angle);
      ctx.drawImage(img, -width * SLEIGH_ANCHOR[0], -h * SLEIGH_ANCHOR[1], width, h);
      ctx.restore();
      return true;
    },
  };
  img.onload = () => { Art.ready = true; };
  img.onerror = () => { Art.ready = false; console.warn('썰매 그림을 못 불러왔어요:', SLEIGH_URL); };
  img.src = SLEIGH_URL;
  window.Art = Art;
})();
