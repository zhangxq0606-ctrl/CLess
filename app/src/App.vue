<script>
export default {
  onLaunch() {
    console.log("CLess launch");
  },
};
</script>

<style>
/* ============================================================
   CLess 主题系统：12 套精品皮肤（6 浅 + 6 深，动态可增删）
   工艺基线：透光柔釉课卡（Frosted Silk）+ 专属微氛围画布 + 独立 12 色色板
   文字门禁：主 ≥12:1 · 次 ≥6.5:1 · 弱 ≥4.5:1 · 卡内文字 ≥8:1
   ============================================================ */

/* 浅色 1：晨光亚麻（暖纸斜阳双漫射 + 温润水彩釉） */
.theme-paper {
  --kb-bg-page: #f3efe6;
  --kb-bg-image:
    radial-gradient(110% 58% at 14% -4%, rgba(255, 226, 178, 0.56) 0%, transparent 60%),
    radial-gradient(85% 48% at 92% 96%, rgba(235, 212, 172, 0.36) 0%, transparent 62%);
  --kb-bg-surface: #fbf9f4;
  --kb-bg-modal: #fdfcf8;
  --kb-top-edge: rgba(31, 36, 33, 0.05);
  --kb-bg-subtle: #ebe6da;
  --kb-bg-input: #f0ece2;
  --kb-bg-today: rgba(47, 107, 84, 0.055);
  --kb-bg-nonweek: rgba(233, 228, 216, 0.52);
  --kb-text-main: #1f2421;
  --kb-text-sub: #4b524c;
  --kb-text-muted: #676d67;
  --kb-text-nonweek: #7d7a70;
  --kb-border: rgba(31, 36, 33, 0.08);
  --kb-border-strong: rgba(31, 36, 33, 0.16);
  --kb-accent: #2f6b54;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c9362b;
  --kb-danger-bg: #fdecea;
  --kb-success: #2b7a57;
  --kb-shadow: 0 6rpx 24rpx rgba(31, 36, 33, 0.05);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.9);
  --kb-card-border: rgba(255, 255, 255, 0.72);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.08) 46%, rgba(160, 140, 110, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.92), inset 0 -1rpx 0 rgba(31, 36, 33, 0.06), 0 4rpx 12rpx rgba(31, 36, 33, 0.05);
  --kb-glass-bg: rgba(255, 253, 248, 0.38);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.52) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(255, 255, 255, 0.24) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.68);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.9), inset 0 -1rpx 0 rgba(255, 255, 255, 0.35), 0 8rpx 24rpx rgba(31, 36, 33, 0.07);
  --kb-glass-focus-border: rgba(47, 107, 84, 0.36);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.94), inset 0 -1rpx 0 rgba(255, 255, 255, 0.42), 0 10rpx 28rpx rgba(47, 107, 84, 0.12);
  --kb-glass-btn-bg: rgba(31, 36, 33, 0.05);
  --kb-scrim-bg: rgba(24, 28, 25, 0.12);

  --kb-c0-bg: rgba(250, 206, 208, 0.8);  --kb-c0-fg: #5b1d26;  --kb-c0-bd: rgba(223, 157, 161, 0.58);
  --kb-c1-bg: rgba(249, 211, 193, 0.8);  --kb-c1-fg: #582306;  --kb-c1-bd: rgba(219, 162, 136, 0.58);
  --kb-c2-bg: rgba(239, 219, 192, 0.82); --kb-c2-fg: #4a2f00;  --kb-c2-bd: rgba(201, 172, 133, 0.58);
  --kb-c3-bg: rgba(224, 224, 198, 0.82); --kb-c3-fg: #3a370e;  --kb-c3-bd: rgba(182, 179, 141, 0.58);
  --kb-c4-bg: rgba(209, 229, 201, 0.8);  --kb-c4-fg: #233e12;  --kb-c4-bd: rgba(159, 187, 144, 0.58);
  --kb-c5-bg: rgba(193, 232, 214, 0.8);  --kb-c5-fg: #00402c;  --kb-c5-bd: rgba(127, 194, 164, 0.58);
  --kb-c6-bg: rgba(187, 232, 231, 0.8);  --kb-c6-fg: #003e3e;  --kb-c6-bd: rgba(112, 193, 193, 0.58);
  --kb-c7-bg: rgba(190, 229, 246, 0.8);  --kb-c7-fg: #003c4e;  --kb-c7-bd: rgba(119, 188, 216, 0.58);
  --kb-c8-bg: rgba(202, 224, 252, 0.8);  --kb-c8-fg: #0f3562;  --kb-c8-bd: rgba(143, 180, 228, 0.58);
  --kb-c9-bg: rgba(219, 219, 252, 0.8);  --kb-c9-fg: #322c61;  --kb-c9-bd: rgba(171, 170, 227, 0.58);
  --kb-c10-bg: rgba(235, 213, 245, 0.8); --kb-c10-fg: #462555; --kb-c10-bd: rgba(197, 162, 212, 0.58);
  --kb-c11-bg: rgba(247, 210, 229, 0.8); --kb-c11-fg: #541f40; --kb-c11-bd: rgba(215, 157, 189, 0.58);
}

/* 浅色 2：雾蓝瓷（雨后青瓷双天光 + 清冷瓷釉） */
.theme-cloud {
  --kb-bg-page: #eceff5;
  --kb-bg-image:
    radial-gradient(110% 56% at 86% -4%, rgba(192, 212, 255, 0.56) 0%, transparent 60%),
    radial-gradient(85% 48% at 10% 94%, rgba(212, 224, 248, 0.42) 0%, transparent 62%);
  --kb-bg-surface: #fafbfe;
  --kb-bg-modal: #fcfdff;
  --kb-top-edge: rgba(20, 24, 36, 0.05);
  --kb-bg-subtle: #e2e6ee;
  --kb-bg-input: #e9edf4;
  --kb-bg-today: rgba(61, 79, 209, 0.055);
  --kb-bg-nonweek: rgba(225, 229, 236, 0.52);
  --kb-text-main: #141824;
  --kb-text-sub: #434a5e;
  --kb-text-muted: #626a7e;
  --kb-text-nonweek: #7b8293;
  --kb-border: rgba(20, 24, 36, 0.08);
  --kb-border-strong: rgba(20, 24, 36, 0.16);
  --kb-accent: #3d4fd1;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c43636;
  --kb-danger-bg: #fdecec;
  --kb-success: #177858;
  --kb-shadow: 0 6rpx 24rpx rgba(20, 24, 36, 0.05);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.92);
  --kb-card-border: rgba(255, 255, 255, 0.78);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.1) 46%, rgba(110, 134, 196, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.95), inset 0 -1rpx 0 rgba(20, 28, 52, 0.06), 0 4rpx 14rpx rgba(20, 28, 52, 0.055);
  --kb-glass-bg: rgba(252, 254, 255, 0.36);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(236, 244, 255, 0.26) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.72);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.92), inset 0 -1rpx 0 rgba(255, 255, 255, 0.38), 0 8rpx 24rpx rgba(20, 28, 52, 0.07);
  --kb-glass-focus-border: rgba(61, 79, 209, 0.36);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.96), inset 0 -1rpx 0 rgba(255, 255, 255, 0.44), 0 10rpx 28rpx rgba(61, 79, 209, 0.12);
  --kb-glass-btn-bg: rgba(20, 24, 36, 0.05);
  --kb-scrim-bg: rgba(16, 22, 36, 0.12);

  --kb-c0-bg: rgba(246, 208, 220, 0.78); --kb-c0-fg: #541c34;  --kb-c0-bd: rgba(214, 152, 174, 0.56);
  --kb-c1-bg: rgba(247, 214, 204, 0.78); --kb-c1-fg: #542216;  --kb-c1-bd: rgba(214, 162, 146, 0.56);
  --kb-c2-bg: rgba(236, 221, 201, 0.78); --kb-c2-fg: #4a3110;  --kb-c2-bd: rgba(196, 172, 140, 0.56);
  --kb-c3-bg: rgba(219, 224, 206, 0.78); --kb-c3-fg: #343b1a;  --kb-c3-bd: rgba(172, 180, 150, 0.56);
  --kb-c4-bg: rgba(202, 229, 214, 0.78); --kb-c4-fg: #143f29;  --kb-c4-bd: rgba(140, 188, 162, 0.56);
  --kb-c5-bg: rgba(192, 232, 228, 0.78); --kb-c5-fg: #0c3d3b;  --kb-c5-bd: rgba(124, 192, 186, 0.56);
  --kb-c6-bg: rgba(189, 228, 245, 0.78); --kb-c6-fg: #0d3a54;  --kb-c6-bd: rgba(122, 184, 214, 0.56);
  --kb-c7-bg: rgba(196, 219, 252, 0.78); --kb-c7-fg: #133369;  --kb-c7-bd: rgba(134, 170, 228, 0.56);
  --kb-c8-bg: rgba(210, 215, 252, 0.78); --kb-c8-fg: #242c6b;  --kb-c8-bd: rgba(154, 164, 228, 0.56);
  --kb-c9-bg: rgba(224, 214, 250, 0.78); --kb-c9-fg: #392766;  --kb-c9-bd: rgba(178, 162, 224, 0.56);
  --kb-c10-bg: rgba(238, 212, 244, 0.78); --kb-c10-fg: #4b2357; --kb-c10-bd: rgba(198, 158, 210, 0.56);
  --kb-c11-bg: rgba(246, 210, 233, 0.78); --kb-c11-fg: #541d42; --kb-c11-bd: rgba(212, 154, 192, 0.56);
}

/* 浅色 3：海盐薄荷（玻璃晴海折射双波晕 + 清透水光釉，默认浅色主题） */
page,
:root,
.theme-seafoam {
  --kb-bg-page: #edf5f5;
  --kb-bg-image:
    radial-gradient(110% 58% at 16% -6%, rgba(168, 236, 230, 0.62) 0%, transparent 58%),
    radial-gradient(90% 50% at 92% 94%, rgba(184, 224, 252, 0.48) 0%, transparent 62%);
  --kb-bg-surface: #f9fcfc;
  --kb-bg-modal: #fbfdfd;
  --kb-top-edge: rgba(20, 38, 42, 0.05);
  --kb-bg-subtle: #e0ecec;
  --kb-bg-input: #e8f1f1;
  --kb-bg-today: rgba(38, 122, 140, 0.065);
  --kb-bg-nonweek: rgba(223, 232, 232, 0.52);
  --kb-text-main: #14262a;
  --kb-text-sub: #3f565c;
  --kb-text-muted: #5f757b;
  --kb-text-nonweek: #74868b;
  --kb-border: rgba(20, 38, 42, 0.08);
  --kb-border-strong: rgba(20, 38, 42, 0.16);
  --kb-accent: #267a8c;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c9362b;
  --kb-danger-bg: #fdecea;
  --kb-success: #0d9488;
  --kb-shadow: 0 6rpx 24rpx rgba(20, 38, 42, 0.05);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.92);
  --kb-card-border: rgba(255, 255, 255, 0.78);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.64) 0%, rgba(255, 255, 255, 0.1) 46%, rgba(88, 178, 186, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.95), inset 0 -1rpx 0 rgba(20, 38, 42, 0.06), 0 4rpx 14rpx rgba(20, 48, 54, 0.055);
  --kb-glass-bg: rgba(250, 255, 255, 0.36);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(230, 250, 248, 0.26) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.72);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.92), inset 0 -1rpx 0 rgba(255, 255, 255, 0.38), 0 8rpx 24rpx rgba(20, 38, 42, 0.07);
  --kb-glass-focus-border: rgba(38, 122, 140, 0.38);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.96), inset 0 -1rpx 0 rgba(255, 255, 255, 0.44), 0 10rpx 28rpx rgba(38, 122, 140, 0.13);
  --kb-glass-btn-bg: rgba(20, 38, 42, 0.05);
  --kb-scrim-bg: rgba(16, 32, 36, 0.12);

  --kb-c0-bg: rgba(251, 209, 219, 0.8);  --kb-c0-fg: #591d31;  --kb-c0-bd: rgba(221, 156, 172, 0.56);
  --kb-c1-bg: rgba(252, 212, 203, 0.8);  --kb-c1-fg: #5b2014;  --kb-c1-bd: rgba(223, 159, 144, 0.56);
  --kb-c2-bg: rgba(243, 217, 195, 0.8);  --kb-c2-fg: #502b00;  --kb-c2-bd: rgba(209, 168, 132, 0.56);
  --kb-c3-bg: rgba(230, 224, 199, 0.8);  --kb-c3-fg: #40340a;  --kb-c3-bd: rgba(188, 177, 139, 0.56);
  --kb-c4-bg: rgba(217, 228, 200, 0.8);  --kb-c4-fg: #2f3b0d;  --kb-c4-bd: rgba(169, 184, 141, 0.56);
  --kb-c5-bg: rgba(198, 232, 208, 0.8);  --kb-c5-fg: #00411f;  --kb-c5-bd: rgba(140, 192, 154, 0.56);
  --kb-c6-bg: rgba(186, 234, 225, 0.8);  --kb-c6-fg: #003f38;  --kb-c6-bd: rgba(116, 194, 182, 0.56);
  --kb-c7-bg: rgba(186, 232, 242, 0.8);  --kb-c7-fg: #003d47;  --kb-c7-bd: rgba(113, 191, 207, 0.56);
  --kb-c8-bg: rgba(195, 227, 253, 0.8);  --kb-c8-fg: #00395b;  --kb-c8-bd: rgba(132, 184, 224, 0.56);
  --kb-c9-bg: rgba(212, 221, 254, 0.8);  --kb-c9-fg: #273063;  --kb-c9-bd: rgba(160, 174, 229, 0.56);
  --kb-c10-bg: rgba(229, 216, 250, 0.8); --kb-c10-fg: #3f275b; --kb-c10-bd: rgba(187, 165, 219, 0.56);
  --kb-c11-bg: rgba(243, 211, 237, 0.8); --kb-c11-fg: #4f2149; --kb-c11-bd: rgba(208, 158, 199, 0.56);
}

/* 浅色 4：樱雪落霞（富士胶片柔粉暖杏双霞 + 樱花马卡龙釉） */
.theme-sakura {
  --kb-bg-page: #f8f0f2;
  --kb-bg-image:
    radial-gradient(110% 56% at 84% -6%, rgba(255, 198, 214, 0.55) 0%, transparent 58%),
    radial-gradient(92% 52% at 12% 94%, rgba(255, 224, 198, 0.5) 0%, transparent 62%);
  --kb-bg-surface: #fdf9fa;
  --kb-bg-modal: #fefbfc;
  --kb-top-edge: rgba(42, 27, 32, 0.05);
  --kb-bg-subtle: #efe3e6;
  --kb-bg-input: #f4eaec;
  --kb-bg-today: rgba(194, 82, 107, 0.06);
  --kb-bg-nonweek: rgba(236, 224, 228, 0.52);
  --kb-text-main: #2a1b20;
  --kb-text-sub: #5c454d;
  --kb-text-muted: #7c646c;
  --kb-text-nonweek: #917c83;
  --kb-border: rgba(42, 27, 32, 0.08);
  --kb-border-strong: rgba(42, 27, 32, 0.16);
  --kb-accent: #c2526b;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c6343d;
  --kb-danger-bg: #fdebec;
  --kb-success: #2a7f62;
  --kb-shadow: 0 6rpx 24rpx rgba(64, 28, 40, 0.055);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.94);
  --kb-card-border: rgba(255, 255, 255, 0.8);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.62) 0%, rgba(255, 255, 255, 0.1) 46%, rgba(194, 118, 138, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.95), inset 0 -1rpx 0 rgba(64, 28, 40, 0.06), 0 4rpx 14rpx rgba(64, 28, 40, 0.055);
  --kb-glass-bg: rgba(255, 250, 252, 0.38);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(255, 232, 240, 0.28) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.74);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.94), inset 0 -1rpx 0 rgba(255, 255, 255, 0.4), 0 8rpx 24rpx rgba(64, 28, 40, 0.07);
  --kb-glass-focus-border: rgba(194, 82, 107, 0.38);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.96), inset 0 -1rpx 0 rgba(255, 255, 255, 0.44), 0 10rpx 28rpx rgba(194, 82, 107, 0.14);
  --kb-glass-btn-bg: rgba(42, 27, 32, 0.05);
  --kb-scrim-bg: rgba(32, 20, 24, 0.12);

  --kb-c0-bg: rgba(253, 206, 218, 0.82); --kb-c0-fg: #611d32;  --kb-c0-bd: rgba(226, 152, 174, 0.58);
  --kb-c1-bg: rgba(253, 214, 200, 0.82); --kb-c1-fg: #5e2412;  --kb-c1-bd: rgba(226, 162, 140, 0.58);
  --kb-c2-bg: rgba(248, 224, 194, 0.82); --kb-c2-fg: #543106;  --kb-c2-bd: rgba(214, 176, 132, 0.58);
  --kb-c3-bg: rgba(235, 226, 202, 0.82); --kb-c3-fg: #443712;  --kb-c3-bd: rgba(192, 180, 144, 0.58);
  --kb-c4-bg: rgba(216, 232, 212, 0.82); --kb-c4-fg: #22411d;  --kb-c4-bd: rgba(158, 192, 152, 0.58);
  --kb-c5-bg: rgba(202, 234, 224, 0.82); --kb-c5-fg: #0b4134;  --kb-c5-bd: rgba(138, 196, 180, 0.58);
  --kb-c6-bg: rgba(204, 228, 244, 0.82); --kb-c6-fg: #123952;  --kb-c6-bd: rgba(142, 184, 214, 0.58);
  --kb-c7-bg: rgba(214, 222, 252, 0.82); --kb-c7-fg: #223066;  --kb-c7-bd: rgba(158, 174, 226, 0.58);
  --kb-c8-bg: rgba(229, 216, 250, 0.82); --kb-c8-fg: #3b2661;  --kb-c8-bd: rgba(182, 162, 222, 0.58);
  --kb-c9-bg: rgba(242, 214, 244, 0.82); --kb-c9-fg: #4e2254;  --kb-c9-bd: rgba(204, 158, 210, 0.58);
  --kb-c10-bg: rgba(250, 212, 230, 0.82); --kb-c10-fg: #5c1e3e; --kb-c10-bd: rgba(220, 156, 188, 0.58);
  --kb-c11-bg: rgba(244, 216, 212, 0.82); --kb-c11-fg: #572520; --kb-c11-bd: rgba(210, 164, 158, 0.58);
}

/* 浅色 5：青岚竹影（素竹宣纸 + 竹林天光 + 东方草木淡墨釉） */
.theme-matcha {
  --kb-bg-page: #eef3ec;
  --kb-bg-image:
    radial-gradient(110% 58% at 18% -6%, rgba(196, 230, 192, 0.58) 0%, transparent 58%),
    radial-gradient(88% 50% at 90% 94%, rgba(220, 234, 206, 0.45) 0%, transparent 62%);
  --kb-bg-surface: #f9fbf8;
  --kb-bg-modal: #fcfdfb;
  --kb-top-edge: rgba(27, 38, 30, 0.05);
  --kb-bg-subtle: #e1eae0;
  --kb-bg-input: #e9f0e7;
  --kb-bg-today: rgba(58, 107, 76, 0.06);
  --kb-bg-nonweek: rgba(222, 230, 220, 0.52);
  --kb-text-main: #1b261e;
  --kb-text-sub: #46574a;
  --kb-text-muted: #657568;
  --kb-text-nonweek: #7d8a80;
  --kb-border: rgba(27, 38, 30, 0.08);
  --kb-border-strong: rgba(27, 38, 30, 0.16);
  --kb-accent: #3a6b4c;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c43a32;
  --kb-danger-bg: #fdecea;
  --kb-success: #2f7d52;
  --kb-shadow: 0 6rpx 24rpx rgba(27, 42, 30, 0.05);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.92);
  --kb-card-border: rgba(255, 255, 255, 0.76);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.58) 0%, rgba(255, 255, 255, 0.09) 46%, rgba(114, 152, 118, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.94), inset 0 -1rpx 0 rgba(27, 38, 30, 0.06), 0 4rpx 14rpx rgba(27, 42, 30, 0.05);
  --kb-glass-bg: rgba(250, 254, 249, 0.38);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.54) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(232, 246, 232, 0.26) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.72);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.92), inset 0 -1rpx 0 rgba(255, 255, 255, 0.36), 0 8rpx 24rpx rgba(27, 42, 30, 0.07);
  --kb-glass-focus-border: rgba(58, 107, 76, 0.38);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.96), inset 0 -1rpx 0 rgba(255, 255, 255, 0.42), 0 10rpx 28rpx rgba(58, 107, 76, 0.13);
  --kb-glass-btn-bg: rgba(27, 38, 30, 0.05);
  --kb-scrim-bg: rgba(20, 30, 22, 0.12);

  --kb-c0-bg: rgba(244, 209, 207, 0.8);  --kb-c0-fg: #542220;  --kb-c0-bd: rgba(210, 158, 154, 0.56);
  --kb-c1-bg: rgba(244, 217, 196, 0.8);  --kb-c1-fg: #52290e;  --kb-c1-bd: rgba(210, 168, 138, 0.56);
  --kb-c2-bg: rgba(236, 224, 192, 0.8);  --kb-c2-fg: #473308;  --kb-c2-bd: rgba(196, 178, 134, 0.56);
  --kb-c3-bg: rgba(218, 229, 196, 0.8);  --kb-c3-fg: #2f3e12;  --kb-c3-bd: rgba(168, 188, 138, 0.56);
  --kb-c4-bg: rgba(198, 230, 204, 0.8);  --kb-c4-fg: #143f20;  --kb-c4-bd: rgba(140, 190, 150, 0.56);
  --kb-c5-bg: rgba(192, 232, 220, 0.8);  --kb-c5-fg: #0b3f32;  --kb-c5-bd: rgba(128, 192, 174, 0.56);
  --kb-c6-bg: rgba(194, 228, 238, 0.8);  --kb-c6-fg: #103b4a;  --kb-c6-bd: rgba(130, 184, 202, 0.56);
  --kb-c7-bg: rgba(204, 223, 245, 0.8);  --kb-c7-fg: #183459;  --kb-c7-bd: rgba(144, 176, 214, 0.56);
  --kb-c8-bg: rgba(218, 219, 246, 0.8);  --kb-c8-fg: #2e2f61;  --kb-c8-bd: rgba(166, 168, 216, 0.56);
  --kb-c9-bg: rgba(232, 216, 242, 0.8);  --kb-c9-fg: #422757;  --kb-c9-bd: rgba(188, 164, 208, 0.56);
  --kb-c10-bg: rgba(242, 214, 228, 0.8); --kb-c10-fg: #52213b; --kb-c10-bd: rgba(206, 160, 184, 0.56);
  --kb-c11-bg: rgba(232, 224, 210, 0.8); --kb-c11-fg: #423624; --kb-c11-bd: rgba(188, 176, 156, 0.56);
}

/* 浅色 6：雾紫丁香（清透雪紫底 + 柔薰衣草天光 + 丁香雪釉） */
.theme-lilac {
  --kb-bg-page: #f3f0f8;
  --kb-bg-image:
    radial-gradient(110% 58% at 18% -6%, rgba(208, 194, 252, 0.58) 0%, transparent 58%),
    radial-gradient(90% 50% at 88% 94%, rgba(226, 206, 250, 0.46) 0%, transparent 62%);
  --kb-bg-surface: #fbf9fe;
  --kb-bg-modal: #fdfcff;
  --kb-top-edge: rgba(30, 24, 46, 0.05);
  --kb-bg-subtle: #e8e3f2;
  --kb-bg-input: #eeeaf6;
  --kb-bg-today: rgba(110, 82, 184, 0.06);
  --kb-bg-nonweek: rgba(229, 224, 240, 0.52);
  --kb-text-main: #1e182e;
  --kb-text-sub: #4f4666;
  --kb-text-muted: #6f6685;
  --kb-text-nonweek: #877f9c;
  --kb-border: rgba(30, 24, 46, 0.08);
  --kb-border-strong: rgba(30, 24, 46, 0.16);
  --kb-accent: #6e52b8;
  --kb-accent-fg: #ffffff;
  --kb-warn-bg: #fdf0d2;
  --kb-warn-fg: #8a4a10;
  --kb-warn-border: #c77a1a;
  --kb-danger: #c63848;
  --kb-danger-bg: #fdecef;
  --kb-success: #257e64;
  --kb-shadow: 0 6rpx 24rpx rgba(36, 24, 66, 0.055);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.94);
  --kb-card-border: rgba(255, 255, 255, 0.8);
  --kb-card-glaze: linear-gradient(158deg, rgba(255, 255, 255, 0.64) 0%, rgba(255, 255, 255, 0.1) 46%, rgba(132, 110, 198, 0.07) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.95), inset 0 -1rpx 0 rgba(36, 24, 66, 0.06), 0 4rpx 14rpx rgba(36, 24, 66, 0.055);
  --kb-glass-bg: rgba(252, 250, 255, 0.38);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.56) 0%, rgba(255, 255, 255, 0.06) 52%, rgba(236, 228, 255, 0.28) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.74);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.94), inset 0 -1rpx 0 rgba(255, 255, 255, 0.4), 0 8rpx 24rpx rgba(36, 24, 66, 0.07);
  --kb-glass-focus-border: rgba(110, 82, 184, 0.38);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.96), inset 0 -1rpx 0 rgba(255, 255, 255, 0.44), 0 10rpx 28rpx rgba(110, 82, 184, 0.14);
  --kb-glass-btn-bg: rgba(30, 24, 46, 0.05);
  --kb-scrim-bg: rgba(22, 18, 36, 0.12);

  --kb-c0-bg: rgba(248, 208, 224, 0.8);  --kb-c0-fg: #591c38;  --kb-c0-bd: rgba(218, 154, 180, 0.58);
  --kb-c1-bg: rgba(249, 214, 204, 0.8);  --kb-c1-fg: #582314;  --kb-c1-bd: rgba(218, 162, 146, 0.58);
  --kb-c2-bg: rgba(242, 224, 198, 0.8);  --kb-c2-fg: #4e3208;  --kb-c2-bd: rgba(204, 176, 136, 0.58);
  --kb-c3-bg: rgba(226, 228, 202, 0.8);  --kb-c3-fg: #393c14;  --kb-c3-bd: rgba(180, 184, 144, 0.58);
  --kb-c4-bg: rgba(206, 232, 216, 0.8);  --kb-c4-fg: #164028;  --kb-c4-bd: rgba(144, 192, 164, 0.58);
  --kb-c5-bg: rgba(196, 232, 230, 0.8);  --kb-c5-fg: #0b3e3d;  --kb-c5-bd: rgba(130, 192, 190, 0.58);
  --kb-c6-bg: rgba(196, 226, 246, 0.8);  --kb-c6-fg: #0e3854;  --kb-c6-bd: rgba(132, 180, 216, 0.58);
  --kb-c7-bg: rgba(204, 218, 252, 0.8);  --kb-c7-fg: #1a2f6a;  --kb-c7-bd: rgba(144, 168, 228, 0.58);
  --kb-c8-bg: rgba(218, 212, 254, 0.8);  --kb-c8-fg: #2f236e;  --kb-c8-bd: rgba(168, 158, 232, 0.58);
  --kb-c9-bg: rgba(232, 210, 250, 0.8);  --kb-c9-fg: #432064;  --kb-c9-bd: rgba(190, 154, 224, 0.58);
  --kb-c10-bg: rgba(244, 210, 242, 0.8); --kb-c10-fg: #521f52; --kb-c10-bd: rgba(208, 154, 206, 0.58);
  --kb-c11-bg: rgba(230, 222, 240, 0.8); --kb-c11-fg: #3a3052; --kb-c11-bd: rgba(182, 170, 202, 0.58);
}

/* 深色 1：静谧星空（招牌蓝紫双星云 + 微星点 + 星夜宝石透釉） */
.theme-starry {
  --kb-bg-page: #0e1320;
  --kb-bg-image:
    radial-gradient(92% 52% at 16% 6%, rgba(96, 165, 250, 0.16) 0%, transparent 60%),
    radial-gradient(84% 52% at 88% 92%, rgba(167, 139, 250, 0.13) 0%, transparent 60%),
    radial-gradient(1.5px 1.5px at 18% 22%, rgba(255, 255, 255, 0.38), transparent),
    radial-gradient(1px 1px at 43% 11%, rgba(255, 255, 255, 0.3), transparent),
    radial-gradient(1.5px 1.5px at 74% 18%, rgba(191, 219, 254, 0.4), transparent),
    radial-gradient(1px 1px at 88% 36%, rgba(255, 255, 255, 0.28), transparent),
    radial-gradient(1.5px 1.5px at 26% 58%, rgba(221, 214, 254, 0.32), transparent),
    radial-gradient(1px 1px at 64% 62%, rgba(255, 255, 255, 0.24), transparent),
    radial-gradient(1.5px 1.5px at 12% 82%, rgba(191, 219, 254, 0.32), transparent),
    radial-gradient(1px 1px at 81% 74%, rgba(255, 255, 255, 0.28), transparent);
  --kb-bg-surface: #182032;
  --kb-bg-modal: #1b2436;
  --kb-top-edge: rgba(255, 255, 255, 0.1);
  --kb-bg-subtle: #222b40;
  --kb-bg-input: #1c2538;
  --kb-bg-today: rgba(124, 179, 248, 0.07);
  --kb-bg-nonweek: rgba(26, 34, 52, 0.44);
  --kb-text-main: #e6ecf5;
  --kb-text-sub: #a3b0c8;
  --kb-text-muted: #8592ac;
  --kb-text-nonweek: #6d7a95;
  --kb-border: rgba(255, 255, 255, 0.09);
  --kb-border-strong: rgba(255, 255, 255, 0.17);
  --kb-accent: #7cb3f8;
  --kb-accent-fg: #0b1220;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #f87171;
  --kb-danger-bg: rgba(248, 113, 113, 0.15);
  --kb-success: #34d399;
  --kb-shadow: 0 10rpx 28rpx rgba(0, 0, 0, 0.36);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 255, 255, 0.1);
  --kb-card-border: rgba(255, 255, 255, 0.13);
  --kb-card-glaze: linear-gradient(156deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(6, 12, 28, 0.22) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 255, 255, 0.22), inset 0 -1rpx 0 rgba(0, 0, 0, 0.22), 0 6rpx 16rpx rgba(2, 6, 16, 0.28);
  --kb-glass-bg: rgba(28, 40, 64, 0.28);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(168, 210, 255, 0.09) 100%);
  --kb-glass-border: rgba(255, 255, 255, 0.2);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 255, 255, 0.34), inset 0 -1rpx 0 rgba(180, 214, 255, 0.12), 0 8rpx 26rpx rgba(2, 6, 16, 0.28);
  --kb-glass-focus-border: rgba(154, 200, 255, 0.46);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 255, 255, 0.42), inset 0 -1rpx 0 rgba(154, 200, 255, 0.18), 0 10rpx 30rpx rgba(124, 179, 248, 0.18);
  --kb-glass-btn-bg: rgba(255, 255, 255, 0.08);
  --kb-scrim-bg: rgba(4, 7, 15, 0.2);

  --kb-c0-bg: rgba(94, 48, 56, 0.74);  --kb-c0-fg: #ffd2d6;  --kb-c0-bd: rgba(255, 168, 178, 0.24);
  --kb-c1-bg: rgba(92, 54, 38, 0.74);  --kb-c1-fg: #ffd5c2;  --kb-c1-bd: rgba(255, 178, 146, 0.24);
  --kb-c2-bg: rgba(82, 62, 36, 0.74);  --kb-c2-fg: #f5dcbb;  --kb-c2-bd: rgba(235, 192, 138, 0.24);
  --kb-c3-bg: rgba(68, 68, 42, 0.74);  --kb-c3-fg: #e4e3c3;  --kb-c3-bd: rgba(206, 204, 148, 0.24);
  --kb-c4-bg: rgba(50, 72, 46, 0.74);  --kb-c4-fg: #d1e9c6;  --kb-c4-bd: rgba(164, 212, 154, 0.24);
  --kb-c5-bg: rgba(30, 74, 58, 0.74);  --kb-c5-fg: #baefd6;  --kb-c5-bd: rgba(124, 218, 180, 0.24);
  --kb-c6-bg: rgba(20, 74, 78, 0.74);  --kb-c6-fg: #b0eeee;  --kb-c6-bd: rgba(112, 214, 220, 0.24);
  --kb-c7-bg: rgba(26, 70, 92, 0.74);  --kb-c7-fg: #b6e8ff;  --kb-c7-bd: rgba(124, 204, 242, 0.24);
  --kb-c8-bg: rgba(42, 64, 98, 0.74);  --kb-c8-fg: #cde3ff;  --kb-c8-bd: rgba(148, 192, 250, 0.24);
  --kb-c9-bg: rgba(60, 58, 98, 0.74);  --kb-c9-fg: #dedeff;  --kb-c9-bd: rgba(176, 174, 248, 0.24);
  --kb-c10-bg: rgba(76, 52, 90, 0.74); --kb-c10-fg: #f0d4ff; --kb-c10-bd: rgba(206, 164, 232, 0.24);
  --kb-c11-bg: rgba(88, 48, 72, 0.74); --kb-c11-fg: #ffd0ea; --kb-c11-bd: rgba(232, 160, 202, 0.24);
}

/* 深色 2：暮色极光（翡翠青 + 幽紫双极光带 + 极光琉璃透釉） */
.theme-aurora {
  --kb-bg-page: #0b131a;
  --kb-bg-image:
    radial-gradient(105% 48% at 14% 4%, rgba(56, 226, 192, 0.17) 0%, transparent 58%),
    radial-gradient(88% 54% at 90% 88%, rgba(139, 124, 255, 0.16) 0%, transparent 60%),
    radial-gradient(70% 34% at 58% 28%, rgba(56, 189, 248, 0.08) 0%, transparent 62%),
    radial-gradient(1.5px 1.5px at 22% 18%, rgba(180, 255, 240, 0.36), transparent),
    radial-gradient(1px 1px at 78% 24%, rgba(216, 206, 255, 0.34), transparent),
    radial-gradient(1.5px 1.5px at 14% 76%, rgba(160, 240, 236, 0.3), transparent),
    radial-gradient(1px 1px at 84% 72%, rgba(255, 255, 255, 0.26), transparent);
  --kb-bg-surface: #131f28;
  --kb-bg-modal: #16242e;
  --kb-top-edge: rgba(190, 255, 244, 0.11);
  --kb-bg-subtle: #1c2c38;
  --kb-bg-input: #172530;
  --kb-bg-today: rgba(82, 223, 194, 0.075);
  --kb-bg-nonweek: rgba(22, 36, 46, 0.44);
  --kb-text-main: #e6f4f1;
  --kb-text-sub: #9eb9b6;
  --kb-text-muted: #7c9796;
  --kb-text-nonweek: #627d7d;
  --kb-border: rgba(210, 250, 244, 0.09);
  --kb-border-strong: rgba(210, 250, 244, 0.17);
  --kb-accent: #52dfc2;
  --kb-accent-fg: #071916;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #fb7185;
  --kb-danger-bg: rgba(251, 113, 133, 0.15);
  --kb-success: #4ade80;
  --kb-shadow: 0 10rpx 28rpx rgba(0, 0, 0, 0.38);
  --kb-rim-top: inset 0 1rpx 0 rgba(190, 255, 244, 0.1);
  --kb-card-border: rgba(190, 255, 244, 0.13);
  --kb-card-glaze: linear-gradient(156deg, rgba(206, 255, 248, 0.15) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(4, 14, 22, 0.24) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(210, 255, 248, 0.22), inset 0 -1rpx 0 rgba(0, 0, 0, 0.24), 0 6rpx 16rpx rgba(2, 10, 16, 0.3);
  --kb-glass-bg: rgba(18, 36, 46, 0.3);
  --kb-glass-sheen: linear-gradient(168deg, rgba(206, 255, 246, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(162, 154, 255, 0.1) 100%);
  --kb-glass-border: rgba(196, 252, 242, 0.2);
  --kb-glass-rim: inset 0 1rpx 0 rgba(216, 255, 248, 0.34), inset 0 -1rpx 0 rgba(146, 232, 218, 0.13), 0 8rpx 26rpx rgba(2, 10, 16, 0.3);
  --kb-glass-focus-border: rgba(82, 223, 194, 0.5);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(216, 255, 248, 0.42), inset 0 -1rpx 0 rgba(82, 223, 194, 0.2), 0 10rpx 30rpx rgba(82, 223, 194, 0.18);
  --kb-glass-btn-bg: rgba(216, 255, 248, 0.08);
  --kb-scrim-bg: rgba(4, 10, 14, 0.22);

  --kb-c0-bg: rgba(88, 44, 62, 0.72);  --kb-c0-fg: #ffcee0;  --kb-c0-bd: rgba(246, 154, 190, 0.24);
  --kb-c1-bg: rgba(88, 54, 44, 0.72);  --kb-c1-fg: #ffd6c8;  --kb-c1-bd: rgba(244, 174, 150, 0.24);
  --kb-c2-bg: rgba(74, 64, 38, 0.72);  --kb-c2-fg: #f2e2b8;  --kb-c2-bd: rgba(226, 198, 134, 0.24);
  --kb-c3-bg: rgba(48, 72, 48, 0.72);  --kb-c3-fg: #cceec8;  --kb-c3-bd: rgba(154, 214, 152, 0.24);
  --kb-c4-bg: rgba(22, 76, 66, 0.72);  --kb-c4-fg: #aef4e4;  --kb-c4-bd: rgba(102, 224, 200, 0.25);
  --kb-c5-bg: rgba(18, 74, 84, 0.72);  --kb-c5-fg: #aceef8;  --kb-c5-bd: rgba(98, 214, 232, 0.25);
  --kb-c6-bg: rgba(24, 68, 96, 0.72);  --kb-c6-fg: #b8e4ff;  --kb-c6-bd: rgba(118, 198, 246, 0.25);
  --kb-c7-bg: rgba(40, 60, 102, 0.72); --kb-c7-fg: #cddcff;  --kb-c7-bd: rgba(146, 184, 250, 0.25);
  --kb-c8-bg: rgba(58, 52, 104, 0.72); --kb-c8-fg: #dcd4ff;  --kb-c8-bd: rgba(176, 164, 248, 0.25);
  --kb-c9-bg: rgba(74, 48, 96, 0.72);  --kb-c9-fg: #eed0ff;  --kb-c9-bd: rgba(204, 156, 238, 0.25);
  --kb-c10-bg: rgba(84, 44, 80, 0.72); --kb-c10-fg: #fcccf2; --kb-c10-bd: rgba(228, 152, 214, 0.24);
  --kb-c11-bg: rgba(32, 70, 72, 0.72); --kb-c11-fg: #beeae6; --kb-c11-bd: rgba(128, 206, 200, 0.24);
}

/* 深色 3：深林松雾（雨夜松林月光 + 萤绿微雾 + 冷玉透釉） */
.theme-pine {
  --kb-bg-page: #0b1411;
  --kb-bg-image:
    radial-gradient(104% 52% at 16% 2%, rgba(110, 219, 168, 0.16) 0%, transparent 58%),
    radial-gradient(88% 52% at 88% 92%, rgba(164, 214, 152, 0.12) 0%, transparent 60%),
    radial-gradient(66% 36% at 64% 22%, rgba(186, 238, 224, 0.065) 0%, transparent 62%),
    radial-gradient(1.5px 1.5px at 20% 16%, rgba(196, 252, 224, 0.34), transparent),
    radial-gradient(1px 1px at 76% 28%, rgba(226, 250, 212, 0.3), transparent),
    radial-gradient(1.5px 1.5px at 16% 78%, rgba(182, 244, 214, 0.28), transparent),
    radial-gradient(1px 1px at 84% 70%, rgba(255, 255, 255, 0.24), transparent);
  --kb-bg-surface: #13201b;
  --kb-bg-modal: #16251f;
  --kb-top-edge: rgba(208, 250, 232, 0.11);
  --kb-bg-subtle: #1c2e27;
  --kb-bg-input: #172720;
  --kb-bg-today: rgba(110, 219, 168, 0.075);
  --kb-bg-nonweek: rgba(22, 38, 32, 0.45);
  --kb-text-main: #e8f3ed;
  --kb-text-sub: #a1bab0;
  --kb-text-muted: #7e988d;
  --kb-text-nonweek: #647e73;
  --kb-border: rgba(214, 250, 234, 0.09);
  --kb-border-strong: rgba(214, 250, 234, 0.17);
  --kb-accent: #6edba8;
  --kb-accent-fg: #071a12;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #f87171;
  --kb-danger-bg: rgba(248, 113, 113, 0.15);
  --kb-success: #5ae0a0;
  --kb-shadow: 0 10rpx 28rpx rgba(0, 0, 0, 0.38);
  --kb-rim-top: inset 0 1rpx 0 rgba(210, 252, 232, 0.1);
  --kb-card-border: rgba(208, 250, 232, 0.13);
  --kb-card-glaze: linear-gradient(156deg, rgba(216, 252, 236, 0.15) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(4, 14, 10, 0.24) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(216, 252, 236, 0.22), inset 0 -1rpx 0 rgba(0, 0, 0, 0.24), 0 6rpx 16rpx rgba(2, 10, 6, 0.3);
  --kb-glass-bg: rgba(18, 36, 29, 0.3);
  --kb-glass-sheen: linear-gradient(168deg, rgba(216, 252, 236, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(164, 224, 186, 0.1) 100%);
  --kb-glass-border: rgba(206, 248, 228, 0.2);
  --kb-glass-rim: inset 0 1rpx 0 rgba(220, 254, 238, 0.34), inset 0 -1rpx 0 rgba(154, 228, 192, 0.13), 0 8rpx 26rpx rgba(2, 10, 6, 0.3);
  --kb-glass-focus-border: rgba(110, 219, 168, 0.5);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(220, 254, 238, 0.42), inset 0 -1rpx 0 rgba(110, 219, 168, 0.2), 0 10rpx 30rpx rgba(110, 219, 168, 0.18);
  --kb-glass-btn-bg: rgba(220, 254, 238, 0.08);
  --kb-scrim-bg: rgba(4, 12, 8, 0.22);

  /* 松林冷玉透釉（清透墨翠与暖琥珀平衡，护眼不发沉） */
  --kb-c0-bg: rgba(90, 48, 52, 0.73);  --kb-c0-fg: #ffd4d8;  --kb-c0-bd: rgba(244, 166, 174, 0.24);
  --kb-c1-bg: rgba(90, 56, 40, 0.73);  --kb-c1-fg: #ffdac4;  --kb-c1-bd: rgba(242, 180, 146, 0.24);
  --kb-c2-bg: rgba(80, 66, 36, 0.73);  --kb-c2-fg: #f6e4bc;  --kb-c2-bd: rgba(232, 200, 136, 0.24);
  --kb-c3-bg: rgba(58, 72, 42, 0.73);  --kb-c3-fg: #dff0c4;  --kb-c3-bd: rgba(188, 218, 146, 0.25);
  --kb-c4-bg: rgba(34, 76, 52, 0.73);  --kb-c4-fg: #c2f4d4;  --kb-c4-bd: rgba(132, 224, 168, 0.25);
  --kb-c5-bg: rgba(22, 76, 66, 0.73);  --kb-c5-fg: #b4f4e6;  --kb-c5-bd: rgba(110, 222, 200, 0.25);
  --kb-c6-bg: rgba(24, 70, 80, 0.73);  --kb-c6-fg: #b8eef8;  --kb-c6-bd: rgba(118, 210, 228, 0.25);
  --kb-c7-bg: rgba(32, 64, 88, 0.73);  --kb-c7-fg: #c6e4ff;  --kb-c7-bd: rgba(138, 194, 240, 0.24);
  --kb-c8-bg: rgba(48, 58, 90, 0.73);  --kb-c8-fg: #d8dcff;  --kb-c8-bd: rgba(168, 178, 238, 0.24);
  --kb-c9-bg: rgba(66, 52, 86, 0.73);  --kb-c9-fg: #ebd4ff;  --kb-c9-bd: rgba(198, 164, 232, 0.24);
  --kb-c10-bg: rgba(82, 48, 70, 0.73); --kb-c10-fg: #fcd2ec; --kb-c10-bd: rgba(228, 158, 202, 0.24);
  --kb-c11-bg: rgba(44, 68, 58, 0.73); --kb-c11-fg: #d0ecdf; --kb-c11-bd: rgba(154, 212, 188, 0.25);
}

/* 深色 4：月影绯樱（烟熏莓紫炭底 + 暗绯晚霞微光 + 胶片花影透釉） */
.theme-plum {
  --kb-bg-page: #160f17;
  --kb-bg-image:
    radial-gradient(104% 54% at 84% 2%, rgba(244, 146, 182, 0.17) 0%, transparent 58%),
    radial-gradient(90% 52% at 14% 92%, rgba(186, 134, 240, 0.14) 0%, transparent 60%),
    radial-gradient(66% 36% at 42% 24%, rgba(255, 198, 214, 0.06) 0%, transparent 62%),
    radial-gradient(1.5px 1.5px at 78% 16%, rgba(255, 216, 232, 0.34), transparent),
    radial-gradient(1px 1px at 24% 26%, rgba(226, 204, 255, 0.3), transparent),
    radial-gradient(1.5px 1.5px at 82% 76%, rgba(255, 206, 224, 0.26), transparent),
    radial-gradient(1px 1px at 18% 72%, rgba(255, 255, 255, 0.24), transparent);
  --kb-bg-surface: #221824;
  --kb-bg-modal: #261c29;
  --kb-top-edge: rgba(255, 224, 238, 0.11);
  --kb-bg-subtle: #2f2233;
  --kb-bg-input: #281d2b;
  --kb-bg-today: rgba(240, 148, 184, 0.08);
  --kb-bg-nonweek: rgba(38, 27, 41, 0.46);
  --kb-text-main: #f5ecf2;
  --kb-text-sub: #c2aec0;
  --kb-text-muted: #9c879b;
  --kb-text-nonweek: #7e6b7e;
  --kb-border: rgba(255, 228, 242, 0.09);
  --kb-border-strong: rgba(255, 228, 242, 0.17);
  --kb-accent: #f094b8;
  --kb-accent-fg: #210c16;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #fb7185;
  --kb-danger-bg: rgba(251, 113, 133, 0.15);
  --kb-success: #5cd6a8;
  --kb-shadow: 0 10rpx 28rpx rgba(8, 2, 10, 0.42);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 228, 240, 0.1);
  --kb-card-border: rgba(255, 224, 240, 0.13);
  --kb-card-glaze: linear-gradient(156deg, rgba(255, 232, 244, 0.15) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(18, 6, 20, 0.24) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 230, 244, 0.22), inset 0 -1rpx 0 rgba(0, 0, 0, 0.25), 0 6rpx 16rpx rgba(10, 2, 12, 0.32);
  --kb-glass-bg: rgba(42, 26, 44, 0.3);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 232, 244, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(240, 174, 208, 0.11) 100%);
  --kb-glass-border: rgba(255, 224, 240, 0.2);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 234, 246, 0.34), inset 0 -1rpx 0 rgba(240, 178, 212, 0.13), 0 8rpx 26rpx rgba(10, 2, 12, 0.32);
  --kb-glass-focus-border: rgba(240, 148, 184, 0.5);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 234, 246, 0.42), inset 0 -1rpx 0 rgba(240, 148, 184, 0.2), 0 10rpx 30rpx rgba(240, 148, 184, 0.19);
  --kb-glass-btn-bg: rgba(255, 234, 246, 0.08);
  --kb-scrim-bg: rgba(12, 4, 14, 0.24);

  /* 绯夜花影透釉（柔和暗夜胶片调，克制不甜腻） */
  --kb-c0-bg: rgba(102, 46, 66, 0.73);  --kb-c0-fg: #ffd0e2;  --kb-c0-bd: rgba(248, 162, 196, 0.25);
  --kb-c1-bg: rgba(98, 54, 52, 0.73);  --kb-c1-fg: #ffd8d4;  --kb-c1-bd: rgba(246, 176, 170, 0.24);
  --kb-c2-bg: rgba(92, 64, 44, 0.73);  --kb-c2-fg: #fae2c6;  --kb-c2-bd: rgba(238, 194, 146, 0.24);
  --kb-c3-bg: rgba(74, 70, 48, 0.73);  --kb-c3-fg: #eae6c8;  --kb-c3-bd: rgba(210, 204, 152, 0.24);
  --kb-c4-bg: rgba(50, 74, 58, 0.73);  --kb-c4-fg: #cdecd6;  --kb-c4-bd: rgba(158, 212, 176, 0.24);
  --kb-c5-bg: rgba(36, 74, 72, 0.73);  --kb-c5-fg: #c2eeec;  --kb-c5-bd: rgba(136, 212, 208, 0.24);
  --kb-c6-bg: rgba(38, 68, 86, 0.73);  --kb-c6-fg: #c6e6fc;  --kb-c6-bd: rgba(140, 198, 238, 0.24);
  --kb-c7-bg: rgba(52, 60, 96, 0.73);  --kb-c7-fg: #d8deff;  --kb-c7-bd: rgba(168, 180, 242, 0.25);
  --kb-c8-bg: rgba(68, 52, 98, 0.73);  --kb-c8-fg: #e6d6ff;  --kb-c8-bd: rgba(196, 168, 246, 0.25);
  --kb-c9-bg: rgba(84, 48, 92, 0.73);  --kb-c9-fg: #f4d2fc;  --kb-c9-bd: rgba(220, 160, 236, 0.25);
  --kb-c10-bg: rgba(96, 46, 78, 0.73); --kb-c10-fg: #ffd0ee; --kb-c10-bd: rgba(242, 158, 212, 0.25);
  --kb-c11-bg: rgba(78, 54, 68, 0.73); --kb-c11-fg: #f0d8e6; --kb-c11-bd: rgba(212, 172, 196, 0.24);
}

/* 深色 5：蓝调余晖（日落后十分钟天际线 · 暮靛深空 + 落日琥珀暖金透釉） */
.theme-twilight {
  --kb-bg-page: #121424;
  --kb-bg-image:
    radial-gradient(104% 56% at 86% 4%, rgba(248, 166, 98, 0.19) 0%, transparent 56%),
    radial-gradient(96% 56% at 14% 92%, rgba(92, 134, 242, 0.16) 0%, transparent 62%),
    radial-gradient(72% 38% at 54% 28%, rgba(236, 128, 152, 0.08) 0%, transparent 62%),
    radial-gradient(1.5px 1.5px at 82% 18%, rgba(255, 224, 188, 0.34), transparent),
    radial-gradient(1px 1px at 22% 20%, rgba(192, 214, 255, 0.32), transparent),
    radial-gradient(1.5px 1.5px at 16% 78%, rgba(180, 206, 255, 0.28), transparent),
    radial-gradient(1px 1px at 78% 76%, rgba(255, 236, 212, 0.24), transparent);
  --kb-bg-surface: #1b1e30;
  --kb-bg-modal: #202337;
  --kb-top-edge: rgba(255, 238, 218, 0.11);
  --kb-bg-subtle: #282c42;
  --kb-bg-input: #212438;
  --kb-bg-today: rgba(244, 168, 106, 0.08);
  --kb-bg-nonweek: rgba(31, 35, 54, 0.46);
  --kb-text-main: #f4efe8;
  --kb-text-sub: #bbb7c8;
  --kb-text-muted: #938fa4;
  --kb-text-nonweek: #747087;
  --kb-border: rgba(255, 238, 220, 0.09);
  --kb-border-strong: rgba(255, 238, 220, 0.17);
  --kb-accent: #f4a86a;
  --kb-accent-fg: #1b1108;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #fb7185;
  --kb-danger-bg: rgba(251, 113, 133, 0.15);
  --kb-success: #4dd8a4;
  --kb-shadow: 0 10rpx 28rpx rgba(4, 6, 18, 0.42);
  --kb-rim-top: inset 0 1rpx 0 rgba(255, 238, 218, 0.1);
  --kb-card-border: rgba(255, 236, 216, 0.13);
  --kb-card-glaze: linear-gradient(156deg, rgba(255, 236, 214, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(8, 10, 26, 0.24) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(255, 236, 214, 0.22), inset 0 -1rpx 0 rgba(0, 0, 0, 0.24), 0 6rpx 16rpx rgba(4, 6, 18, 0.32);
  --kb-glass-bg: rgba(30, 32, 52, 0.3);
  --kb-glass-sheen: linear-gradient(168deg, rgba(255, 238, 218, 0.16) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(248, 184, 130, 0.11) 100%);
  --kb-glass-border: rgba(255, 234, 214, 0.2);
  --kb-glass-rim: inset 0 1rpx 0 rgba(255, 240, 224, 0.34), inset 0 -1rpx 0 rgba(244, 184, 134, 0.13), 0 8rpx 26rpx rgba(4, 6, 18, 0.32);
  --kb-glass-focus-border: rgba(244, 168, 106, 0.5);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(255, 240, 224, 0.42), inset 0 -1rpx 0 rgba(244, 168, 106, 0.2), 0 10rpx 30rpx rgba(244, 168, 106, 0.18);
  --kb-glass-btn-bg: rgba(255, 240, 224, 0.08);
  --kb-scrim-bg: rgba(6, 8, 18, 0.24);

  /* 蓝调霞光透釉（落日琥珀暖色与暮蓝冷色交映，电影感十足） */
  --kb-c0-bg: rgba(100, 48, 56, 0.73);  --kb-c0-fg: #ffd4da;  --kb-c0-bd: rgba(250, 164, 178, 0.25);
  --kb-c1-bg: rgba(102, 58, 40, 0.73);  --kb-c1-fg: #ffddc2;  --kb-c1-bd: rgba(252, 184, 136, 0.25);
  --kb-c2-bg: rgba(92, 68, 36, 0.73);  --kb-c2-fg: #fae6bc;  --kb-c2-bd: rgba(242, 202, 132, 0.25);
  --kb-c3-bg: rgba(68, 70, 44, 0.73);  --kb-c3-fg: #e6e8c2;  --kb-c3-bd: rgba(204, 208, 146, 0.24);
  --kb-c4-bg: rgba(42, 74, 58, 0.73);  --kb-c4-fg: #c6f0d8;  --kb-c4-bd: rgba(146, 218, 178, 0.24);
  --kb-c5-bg: rgba(28, 72, 76, 0.73);  --kb-c5-fg: #baeff2;  --kb-c5-bd: rgba(124, 214, 222, 0.24);
  --kb-c6-bg: rgba(30, 66, 94, 0.73);  --kb-c6-fg: #c2e6ff;  --kb-c6-bd: rgba(132, 198, 246, 0.25);
  --kb-c7-bg: rgba(44, 58, 102, 0.73); --kb-c7-fg: #d2deff;  --kb-c7-bd: rgba(154, 182, 250, 0.25);
  --kb-c8-bg: rgba(62, 52, 100, 0.73); --kb-c8-fg: #e2d8ff;  --kb-c8-bd: rgba(184, 170, 248, 0.25);
  --kb-c9-bg: rgba(80, 48, 88, 0.73);  --kb-c9-fg: #f4d4fc;  --kb-c9-bd: rgba(214, 162, 232, 0.25);
  --kb-c10-bg: rgba(94, 48, 70, 0.73); --kb-c10-fg: #ffd2e8; --kb-c10-bd: rgba(238, 160, 198, 0.25);
  --kb-c11-bg: rgba(82, 58, 52, 0.73); --kb-c11-fg: #f4ded6; --kb-c11-bd: rgba(220, 178, 164, 0.24);
}

/* 深色 6：深海冰川（极境暗青深海 + 冰川微光 + 冰晶透釉） */
.theme-glacier {
  --kb-bg-page: #09131c;
  --kb-bg-image:
    radial-gradient(108% 52% at 24% -2%, rgba(116, 212, 248, 0.17) 0%, transparent 58%),
    radial-gradient(92% 50% at 86% 94%, rgba(74, 168, 224, 0.13) 0%, transparent 60%),
    radial-gradient(64% 32% at 62% 18%, rgba(214, 242, 255, 0.065) 0%, transparent 62%),
    radial-gradient(1.5px 1.5px at 26% 14%, rgba(216, 246, 255, 0.36), transparent),
    radial-gradient(1px 1px at 78% 24%, rgba(176, 230, 255, 0.3), transparent),
    radial-gradient(1.5px 1.5px at 14% 76%, rgba(196, 238, 255, 0.28), transparent),
    radial-gradient(1px 1px at 84% 74%, rgba(255, 255, 255, 0.24), transparent);
  --kb-bg-surface: #101e2b;
  --kb-bg-modal: #132332;
  --kb-top-edge: rgba(208, 242, 255, 0.12);
  --kb-bg-subtle: #182b3c;
  --kb-bg-input: #142535;
  --kb-bg-today: rgba(116, 212, 248, 0.08);
  --kb-bg-nonweek: rgba(20, 36, 50, 0.46);
  --kb-text-main: #eaf5fc;
  --kb-text-sub: #9fb9cc;
  --kb-text-muted: #7c98ad;
  --kb-text-nonweek: #617d92;
  --kb-border: rgba(206, 240, 255, 0.095);
  --kb-border-strong: rgba(206, 240, 255, 0.18);
  --kb-accent: #74d4f8;
  --kb-accent-fg: #061520;
  --kb-warn-bg: rgba(245, 158, 11, 0.16);
  --kb-warn-fg: #fde68a;
  --kb-warn-border: #fbbf24;
  --kb-danger: #f87171;
  --kb-danger-bg: rgba(248, 113, 113, 0.15);
  --kb-success: #4ddcb8;
  --kb-shadow: 0 10rpx 28rpx rgba(0, 6, 14, 0.42);
  --kb-rim-top: inset 0 1rpx 0 rgba(216, 244, 255, 0.11);
  --kb-card-border: rgba(206, 240, 255, 0.14);
  --kb-card-glaze: linear-gradient(156deg, rgba(222, 246, 255, 0.17) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(4, 12, 22, 0.24) 100%);
  --kb-card-shadow: inset 0 1.5rpx 0 rgba(222, 246, 255, 0.24), inset 0 -1rpx 0 rgba(0, 0, 0, 0.24), 0 6rpx 16rpx rgba(2, 8, 16, 0.32);
  --kb-glass-bg: rgba(16, 36, 52, 0.3);
  --kb-glass-sheen: linear-gradient(168deg, rgba(222, 246, 255, 0.17) 0%, rgba(255, 255, 255, 0.02) 48%, rgba(142, 218, 252, 0.11) 100%);
  --kb-glass-border: rgba(206, 240, 255, 0.21);
  --kb-glass-rim: inset 0 1rpx 0 rgba(226, 248, 255, 0.36), inset 0 -1rpx 0 rgba(146, 218, 248, 0.14), 0 8rpx 26rpx rgba(2, 8, 16, 0.32);
  --kb-glass-focus-border: rgba(116, 212, 248, 0.52);
  --kb-glass-focus-ring: inset 0 1rpx 0 rgba(226, 248, 255, 0.44), inset 0 -1rpx 0 rgba(116, 212, 248, 0.22), 0 10rpx 30rpx rgba(116, 212, 248, 0.18);
  --kb-glass-btn-bg: rgba(222, 246, 255, 0.08);
  --kb-scrim-bg: rgba(3, 9, 16, 0.22);

  /* 极境冰晶透釉（极致通透冷冽，锐利干净） */
  --kb-c0-bg: rgba(84, 46, 60, 0.73);  --kb-c0-fg: #ffd2e0;  --kb-c0-bd: rgba(242, 164, 188, 0.24);
  --kb-c1-bg: rgba(84, 54, 44, 0.73);  --kb-c1-fg: #ffd8ca;  --kb-c1-bd: rgba(240, 178, 156, 0.24);
  --kb-c2-bg: rgba(74, 64, 40, 0.73);  --kb-c2-fg: #f4e4c2;  --kb-c2-bd: rgba(224, 198, 144, 0.24);
  --kb-c3-bg: rgba(48, 70, 50, 0.73);  --kb-c3-fg: #d2eec8;  --kb-c3-bd: rgba(164, 212, 158, 0.24);
  --kb-c4-bg: rgba(24, 74, 64, 0.73);  --kb-c4-fg: #b8f2e2;  --kb-c4-bd: rgba(114, 220, 196, 0.25);
  --kb-c5-bg: rgba(16, 72, 82, 0.73);  --kb-c5-fg: #b0f0fa;  --kb-c5-bd: rgba(102, 216, 236, 0.25);
  --kb-c6-bg: rgba(18, 66, 94, 0.73);  --kb-c6-fg: #b6e8ff;  --kb-c6-bd: rgba(114, 204, 248, 0.26);
  --kb-c7-bg: rgba(28, 60, 100, 0.73); --kb-c7-fg: #c8e2ff;  --kb-c7-bd: rgba(136, 190, 250, 0.25);
  --kb-c8-bg: rgba(44, 56, 98, 0.73);  --kb-c8-fg: #d6dcff;  --kb-c8-bd: rgba(164, 178, 246, 0.25);
  --kb-c9-bg: rgba(62, 52, 94, 0.73);  --kb-c9-fg: #e6d6ff;  --kb-c9-bd: rgba(192, 168, 242, 0.24);
  --kb-c10-bg: rgba(76, 48, 80, 0.73); --kb-c10-fg: #f8d2f2; --kb-c10-bd: rgba(220, 160, 214, 0.24);
  --kb-c11-bg: rgba(36, 62, 78, 0.73); --kb-c11-fg: #cce6f6; --kb-c11-bd: rgba(148, 200, 228, 0.25);
}

page {
  background: transparent;
  color: var(--kb-text-main);
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
}

/* 衬线锚点：仅用于周数、节号、日期与详情标题，回退链禁裸 serif（防 Windows 退化为点阵宋体） */
.kb-serif {
  font-family: "Source Han Serif SC", "Noto Serif SC", "Noto Serif CJK SC", "Songti SC", "STSong",
    "Georgia", "Sitka Display", "PingFang SC", "Microsoft YaHei UI", sans-serif;
  font-variant-numeric: tabular-nums;
}

.app-root {
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  position: relative;
  background-color: var(--kb-bg-page);
  background-image: var(--kb-bg-image);
  color: var(--kb-text-main);
}

/* 全站共享布局与按钮原语（单一事实源，组件内禁止重复定义同类） */
.flex1 { flex: 1; }
.full { width: 100%; }
.btn { font-size: 27rpx; font-weight: 600; border-radius: 16rpx; height: 78rpx; line-height: 78rpx; padding: 0 24rpx; margin: 0; }
.btn.primary { background: var(--kb-accent); color: var(--kb-accent-fg); }
.btn.ghost { background: var(--kb-bg-subtle); color: var(--kb-text-main); }
.btn.danger { background: var(--kb-danger-bg); color: var(--kb-danger); }
.btn[disabled] { opacity: 0.5; }

/* 全站共享全屏次级页顶栏与滚动壳 */
.sub-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 28rpx 20rpx;
}
.sub-left {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 12rpx 28rpx 12rpx 4rpx;
}
.sub-back-ico {
  font-size: 58rpx;
  line-height: 1;
  color: var(--kb-text-main);
  padding-right: 12rpx;
  margin-top: -6rpx;
}
.sub-title {
  font-size: 32rpx;
  font-weight: 600;
  color: var(--kb-text-main);
}
.sub-scroll { flex: 1; height: 0; min-height: 0; }
.sub-body { padding: 18rpx 34rpx 96rpx; display: flex; flex-direction: column; }

/* 设置页与子面板共享列表行、开关与底部抽屉原语（uni-app App 端非 App.vue 样式自动加 data-v 隔离） */
.sv-sec-lbl {
  font-size: 25rpx;
  font-weight: 600;
  letter-spacing: 1.5rpx;
  color: var(--kb-text-sub);
  padding: 30rpx 0 12rpx;
}
.sv-sec-lbl.first { padding-top: 10rpx; }
.sv-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--kb-border);
}
.sv-row.nb { border-bottom: none; }
.sv-tap-row:active { opacity: 0.68; }
.row-col { display: flex; flex-direction: column; gap: 6rpx; flex: 1; }
.row-title { font-size: 28rpx; color: var(--kb-text-main); font-weight: 500; flex: 1; }
.row-col .row-title { flex: none; }
.row-sub { font-size: 22rpx; color: var(--kb-text-muted); }
.row-val { font-size: 25rpx; color: var(--kb-text-muted); flex-shrink: 0; }
.row-val.muted { opacity: 0.75; }
.row-val.acc { color: var(--kb-accent); font-weight: 600; }
.row-val-act { font-size: 25rpx; color: var(--kb-accent); font-weight: 500; flex-shrink: 0; }
.row-chev { font-size: 28rpx; color: var(--kb-text-muted); opacity: 0.7; flex-shrink: 0; }
.kb-switch {
  width: 76rpx;
  height: 42rpx;
  border-radius: 99rpx;
  background: var(--kb-bg-subtle);
  padding: 5rpx;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  transition: background-color 0.18s ease;
}
.kb-switch.on { background: var(--kb-accent); }
.kb-knob {
  width: 32rpx;
  height: 32rpx;
  border-radius: 50%;
  background: #ffffff;
  transition: transform 0.18s ease;
}
.kb-switch.on .kb-knob { transform: translateX(34rpx); background: var(--kb-accent-fg); }
.ab-entry-right {
  display: flex;
  align-items: center;
  gap: 10rpx;
}
.ab-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: var(--kb-danger);
}
.sv-sheet-mask {
  position: fixed;
  left: 0; right: 0; top: 0; bottom: 0;
  background: rgba(10, 15, 26, 0.44);
  z-index: 120;
  display: flex;
  align-items: flex-end;
  opacity: 0;
  transition: opacity 0.2s ease;
}
.sv-sheet-mask.open { opacity: 1; }
.sv-sheet {
  width: 100%;
  background: var(--kb-bg-modal, var(--kb-bg-surface));
  border-top: 1rpx solid var(--kb-top-edge, transparent);
  border-radius: 34rpx 34rpx 0 0;
  padding: 28rpx 32rpx calc(36rpx + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  transform: translateY(100%);
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}
.sv-sheet-mask.open .sv-sheet { transform: translateY(0); }
.sv-ps-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12rpx;
}
.sv-ps-spacer { width: 48rpx; }
.sv-ps-title { font-size: 30rpx; font-weight: 600; color: var(--kb-text-main); }
.sv-ps-close {
  width: 48rpx;
  height: 48rpx;
  border-radius: 50%;
  background: var(--kb-bg-subtle);
  color: var(--kb-text-sub);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30rpx;
}
.sv-ps-sub {
  text-align: center;
  font-size: 23rpx;
  color: var(--kb-accent);
  font-weight: 500;
  margin-bottom: 10rpx;
}
.sv-ps-save {
  width: 100%;
  height: 82rpx;
  line-height: 82rpx;
  border-radius: 99rpx;
  background: var(--kb-accent);
  color: var(--kb-accent-fg);
  font-size: 29rpx;
  font-weight: 600;
  margin: 0;
}

view,
text,
input,
textarea,
button,
scroll-view,
swiper,
swiper-item {
  box-sizing: border-box;
}

button::after {
  border: none;
}

/* 使用 background-color 保留 .course-card 上的 --kb-card-glaze 柔釉反光层 */
.c-0  { background-color: var(--kb-c0-bg);  color: var(--kb-c0-fg);  border-color: var(--kb-c0-bd); }
.c-1  { background-color: var(--kb-c1-bg);  color: var(--kb-c1-fg);  border-color: var(--kb-c1-bd); }
.c-2  { background-color: var(--kb-c2-bg);  color: var(--kb-c2-fg);  border-color: var(--kb-c2-bd); }
.c-3  { background-color: var(--kb-c3-bg);  color: var(--kb-c3-fg);  border-color: var(--kb-c3-bd); }
.c-4  { background-color: var(--kb-c4-bg);  color: var(--kb-c4-fg);  border-color: var(--kb-c4-bd); }
.c-5  { background-color: var(--kb-c5-bg);  color: var(--kb-c5-fg);  border-color: var(--kb-c5-bd); }
.c-6  { background-color: var(--kb-c6-bg);  color: var(--kb-c6-fg);  border-color: var(--kb-c6-bd); }
.c-7  { background-color: var(--kb-c7-bg);  color: var(--kb-c7-fg);  border-color: var(--kb-c7-bd); }
.c-8  { background-color: var(--kb-c8-bg);  color: var(--kb-c8-fg);  border-color: var(--kb-c8-bd); }
.c-9  { background-color: var(--kb-c9-bg);  color: var(--kb-c9-fg);  border-color: var(--kb-c9-bd); }
.c-10 { background-color: var(--kb-c10-bg); color: var(--kb-c10-fg); border-color: var(--kb-c10-bd); }
.c-11 { background-color: var(--kb-c11-bg); color: var(--kb-c11-fg); border-color: var(--kb-c11-bd); }

/* 全站统一单色矢量图标体系（24×24 标准网格 · 1.8px 圆头描边 · 随主题 currentColor 自适应） */
.kb-ico {
  display: inline-block;
  width: 34rpx;
  height: 34rpx;
  background-color: currentColor;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
  flex-shrink: 0;
}
.kb-ico-lg {
  width: 38rpx;
  height: 38rpx;
}
.kb-ico-sm {
  width: 30rpx;
  height: 30rpx;
}
.kb-ico-plus {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 5v14M5 12h14'/%3E%3C/svg%3E");
}
.kb-ico-import {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v12'/%3E%3Cpath d='m7.5 10.5 4.5 4.5 4.5-4.5'/%3E%3Cpath d='M4 16v2.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V16'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v12'/%3E%3Cpath d='m7.5 10.5 4.5 4.5 4.5-4.5'/%3E%3Cpath d='M4 16v2.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V16'/%3E%3C/svg%3E");
}
.kb-ico-sliders {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 8h9M17 8h3M4 16h3M11 16h9'/%3E%3Ccircle cx='15' cy='8' r='2'/%3E%3Ccircle cx='9' cy='16' r='2'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 8h9M17 8h3M4 16h3M11 16h9'/%3E%3Ccircle cx='15' cy='8' r='2'/%3E%3Ccircle cx='9' cy='16' r='2'/%3E%3C/svg%3E");
}
.kb-ico-cal {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3.5' y='5' width='17' height='15.5' rx='3'/%3E%3Cpath d='M8 3v4M16 3v4M3.5 10h17'/%3E%3Ccircle cx='8.5' cy='14.5' r='1' fill='%23000' stroke='none'/%3E%3Ccircle cx='12' cy='14.5' r='1' fill='%23000' stroke='none'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3.5' y='5' width='17' height='15.5' rx='3'/%3E%3Cpath d='M8 3v4M16 3v4M3.5 10h17'/%3E%3Ccircle cx='8.5' cy='14.5' r='1' fill='%23000' stroke='none'/%3E%3Ccircle cx='12' cy='14.5' r='1' fill='%23000' stroke='none'/%3E%3C/svg%3E");
}
.kb-ico-clock {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='8.5'/%3E%3Cpath d='M12 7.5V12l3 2'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='8.5'/%3E%3Cpath d='M12 7.5V12l3 2'/%3E%3C/svg%3E");
}
.kb-ico-eye {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z'/%3E%3Ccircle cx='12' cy='12' r='2.6'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z'/%3E%3Ccircle cx='12' cy='12' r='2.6'/%3E%3C/svg%3E");
}
.kb-ico-spark {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3.5c.7 4.4 4.1 7.8 8.5 8.5-4.4.7-7.8 4.1-8.5 8.5-.7-4.4-4.1-7.8-8.5-8.5 4.4-.7 7.8-4.1 8.5-8.5Z'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3.5c.7 4.4 4.1 7.8 8.5 8.5-4.4.7-7.8 4.1-8.5 8.5-.7-4.4-4.1-7.8-8.5-8.5 4.4-.7 7.8-4.1 8.5-8.5Z'/%3E%3C/svg%3E");
}
.kb-ico-list {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 6.5h11M9 12h11M9 17.5h11'/%3E%3Ccircle cx='4.8' cy='6.5' r='1.1' fill='%23000' stroke='none'/%3E%3Ccircle cx='4.8' cy='12' r='1.1' fill='%23000' stroke='none'/%3E%3Ccircle cx='4.8' cy='17.5' r='1.1' fill='%23000' stroke='none'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M9 6.5h11M9 12h11M9 17.5h11'/%3E%3Ccircle cx='4.8' cy='6.5' r='1.1' fill='%23000' stroke='none'/%3E%3Ccircle cx='4.8' cy='12' r='1.1' fill='%23000' stroke='none'/%3E%3Ccircle cx='4.8' cy='17.5' r='1.1' fill='%23000' stroke='none'/%3E%3C/svg%3E");
}
.kb-ico-book {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 0 5 22V4.5Z'/%3E%3Cpath d='M5 19.5A2.5 2.5 0 0 1 7.5 17H19'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 4.5A2.5 2.5 0 0 1 7.5 2H19v18H7.5A2.5 2.5 0 0 0 5 22V4.5Z'/%3E%3Cpath d='M5 19.5A2.5 2.5 0 0 1 7.5 17H19'/%3E%3C/svg%3E");
}
.kb-ico-pin {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 21s-6.5-5.6-6.5-10.8a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Z'/%3E%3Ccircle cx='12' cy='10.2' r='2.3'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 21s-6.5-5.6-6.5-10.8a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Z'/%3E%3Ccircle cx='12' cy='10.2' r='2.3'/%3E%3C/svg%3E");
}
.kb-ico-user {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='3.6'/%3E%3Cpath d='M5 19.5c.8-3.2 3.5-5 7-5s6.2 1.8 7 5'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='3.6'/%3E%3Cpath d='M5 19.5c.8-3.2 3.5-5 7-5s6.2 1.8 7 5'/%3E%3C/svg%3E");
}
.kb-ico-note {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6.5 3.5h8.2L19 7.8v11.7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V5a1.5 1.5 0 0 1 1.5-1.5Z'/%3E%3Cpath d='M14.5 3.5V8H19M8.5 12h7M8.5 15.8h4.5'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6.5 3.5h8.2L19 7.8v11.7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5V5a1.5 1.5 0 0 1 1.5-1.5Z'/%3E%3Cpath d='M14.5 3.5V8H19M8.5 12h7M8.5 15.8h4.5'/%3E%3C/svg%3E");
}
.kb-ico-search {
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='6.5'/%3E%3Cpath d='m20 20-4.2-4.2'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.85' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='11' cy='11' r='6.5'/%3E%3Cpath d='m20 20-4.2-4.2'/%3E%3C/svg%3E");
}

/* CLess 方案 1 品牌双层矢量标识：呼吸 C 环（主题色）+ 灵动微菱形（主文字/高光色） */
.cless-mark {
  position: relative;
  display: inline-block;
  width: 112rpx;
  height: 112rpx;
  flex-shrink: 0;
}
.cless-mark-sm {
  width: 40rpx;
  height: 40rpx;
}
.cless-mark-arc,
.cless-mark-diamond {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}
.cless-mark-arc {
  background-color: var(--kb-accent);
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E%3Cpath d='M35.5 14.5A15.5 15.5 0 1 0 35.5 33.5' stroke='%23000' stroke-width='4.2' stroke-linecap='round'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E%3Cpath d='M35.5 14.5A15.5 15.5 0 1 0 35.5 33.5' stroke='%23000' stroke-width='4.2' stroke-linecap='round'/%3E%3C/svg%3E");
}
.cless-mark-diamond {
  background-color: var(--kb-text-main);
  opacity: 0.92;
  -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E%3Crect x='30.2' y='20.2' width='7.6' height='7.6' rx='1.6' transform='rotate(45 34 24)' fill='%23000'/%3E%3C/svg%3E");
  mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none'%3E%3Crect x='30.2' y='20.2' width='7.6' height='7.6' rx='1.6' transform='rotate(45 34 24)' fill='%23000'/%3E%3C/svg%3E");
}
</style>
