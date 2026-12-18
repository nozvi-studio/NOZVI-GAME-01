import Phaser from 'phaser';
import { LOCALE_REGISTRY } from '../../localization/localizationConfig.ts';
import type { SupportedLocale } from '../../localization/types.ts';
import { COLOR_NUMBERS, TYPO_TOKENS } from '../designTokens.ts';
import { designViewBounds } from '../../engine/core/viewport/designViewport.ts';
import { TEXTURE_KEYS } from '../TextureFactory.ts';
import { getLocale, setLocale, t } from '../i18n.ts';
import { playUiCue } from '../audio/uiCues.ts';
import { bindPress } from '../ui/pressFeedback.ts';
import { createDialogPanelInput } from './dialogInput.ts';
import { emojiPadding } from '../ui/emojiPadding.ts';

export class LanguageSelectDialog {
  private scene: Phaser.Scene;
  private container?: Phaser.GameObjects.Container;
  private onSelectCallback?: (locale: SupportedLocale) => void;
  private onCloseCallback?: () => void;

  constructor(
    scene: Phaser.Scene,
    onSelect?: (locale: SupportedLocale) => void,
    onClose?: () => void
  ) {
    this.scene = scene;
    this.onSelectCallback = onSelect;
    this.onCloseCallback = onClose;
  }

  public open(): void {
    if (this.container) return;
    playUiCue(this.scene, 'open');

    const view = designViewBounds(this.scene);
    this.container = this.scene.add.container(view.width / 2, view.height / 2).setDepth(900);

    // 1. Nền mờ 65%
    const backdrop = this.scene.add
      .rectangle(0, 0, view.width, view.height, COLOR_NUMBERS.navyBackdrop, 0.65)
      .setInteractive();

    // 2. Tấm panel modal chiêm tinh (2 cột x 5 hàng, giữ lề trong khung 720px)
    const modalW = 660;
    const modalH = 620;
    const panel = this.scene.add.graphics();
    const panelInput = createDialogPanelInput(this.scene, backdrop, modalW, modalH, () => this.close());

    // Lớp bóng đổ mềm
    panel.fillStyle(0x050a1a, 0.65);
    panel.fillRoundedRect(-modalW / 2 + 4, -modalH / 2 + 8, modalW, modalH, 28);

    // Thân thẻ kính sapphire đậm
    panel.fillStyle(0x131b4d, 0.98);
    panel.fillRoundedRect(-modalW / 2, -modalH / 2, modalW, modalH, 28);

    // Viền kép ngọc băng và vàng chiêm tinh
    panel.lineStyle(3.5, 0x7fd8ff, 0.9);
    panel.strokeRoundedRect(-modalW / 2, -modalH / 2, modalW, modalH, 28);
    panel.lineStyle(1.2, 0xffd23f, 0.45);
    panel.strokeRoundedRect(-modalW / 2 + 6, -modalH / 2 + 6, modalW - 12, modalH - 12, 22);

    // 3. Tiêu đề modal
    const title = this.scene.add
      .text(0, -modalH / 2 + 48, t('lang_modal_title'), {
        fontFamily: TYPO_TOKENS.fontFamily.display,
        fontSize: '30px',
        color: '#FFD23F',
        stroke: '#22145A',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    // Nút đóng "X" với vùng chạm >= 84x84 design px
    const closeX = modalW / 2 - 48;
    const closeY = -modalH / 2 + 48;
    const closeVisual = this.scene.add.container(closeX, closeY);
    const closeBtnBg = this.scene.add.graphics();
    closeBtnBg.fillStyle(0x0e1438, 1.0);
    closeBtnBg.fillCircle(0, 2, 24);
    closeBtnBg.fillStyle(0x273677, 1.0);
    closeBtnBg.fillCircle(0, 0, 24);
    closeBtnBg.lineStyle(2, 0x7fd8ff, 0.9);
    closeBtnBg.strokeCircle(0, 0, 24);

    const closeBtn = this.scene.add
      .image(0, 0, TEXTURE_KEYS.iconClose)
      .setDisplaySize(28, 28);
    closeVisual.add([closeBtnBg, closeBtn]);

    const closeHit = this.scene.add
      .zone(closeX, closeY, 84, 84)
      .setInteractive({ useHandCursor: true });
    bindPress(this.scene, closeHit, {
      target: closeVisual,
      cue: null,
      onConfirm: () => this.close(),
    });

    this.container.add([backdrop, panel, panelInput, title, closeVisual, closeHit]);

    // 4. Lưới 2 cột x 5 hàng cho 10 ngôn ngữ (mỗi ô >= 82px cao)
    const currentLoc = getLocale();
    const locales = Object.values(LOCALE_REGISTRY);
    const sidePad = 24;
    const colGap = 16;
    const rowW = (modalW - sidePad * 2 - colGap) / 2; // 298
    const rowH = 84;
    const rowGap = 96;
    const startY = -modalH / 2 + 144;

    locales.forEach((meta, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cellX = col === 0 ? -(rowW / 2 + colGap / 2) : rowW / 2 + colGap / 2;
      const cellY = startY + row * rowGap;
      const isActive = meta.code === currentLoc;

      const rowContainer = this.scene.add.container(cellX, cellY);
      const rowBg = this.scene.add.graphics();
      const drawBg = (hovered: boolean) => {
        rowBg.clear();
        if (isActive) {
          rowBg.fillStyle(0x24337a, 0.92);
          rowBg.fillRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
          rowBg.lineStyle(2.5, 0xffd54f, 1.0);
          rowBg.strokeRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
        } else if (hovered) {
          rowBg.fillStyle(0x1d2968, 0.85);
          rowBg.fillRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
          rowBg.lineStyle(1.5, 0x7fd8ff, 0.9);
          rowBg.strokeRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
        } else {
          rowBg.fillStyle(0x151c4d, 0.65);
          rowBg.fillRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
          rowBg.lineStyle(1.2, 0x2e3c7c, 0.85);
          rowBg.strokeRoundedRect(-rowW / 2, -rowH / 2, rowW, rowH, 16);
        }
      };
      drawBg(false);

      // Cờ quốc gia
      const flagText = this.scene.add
        .text(-rowW / 2 + 26, 0, meta.flagEmoji, {
          fontSize: '24px',
          padding: emojiPadding(24),
        })
        .setOrigin(0.5);

      // Tên ngôn ngữ bản địa (tự động xuống dòng nếu dài để không tràn ô)
      const nameText = this.scene.add
        .text(-rowW / 2 + 52, 0, meta.nativeName, {
          fontFamily: TYPO_TOKENS.fontFamily.display,
          fontSize: '18px',
          color: isActive ? '#FFD54F' : '#FFFFFF',
          fontStyle: isActive ? 'bold' : 'normal',
          wordWrap: { width: rowW - 88, useAdvancedWrap: true },
        })
        .setOrigin(0, 0.5);

      // Trạng thái chọn (Indicator badge)
      const indicator = this.scene.add.graphics();
      const indX = rowW / 2 - 22;
      if (isActive) {
        indicator.fillStyle(0xffd54f, 1.0);
        indicator.fillCircle(indX, 0, 8);
        indicator.fillStyle(0x131b4d, 1.0);
        indicator.fillCircle(indX, 0, 3.5);
      } else {
        indicator.lineStyle(2, 0x4a5a9c, 0.9);
        indicator.strokeCircle(indX, 0, 8);
      }

      // Hit area tương tác (>= 84px cao)
      const hitZone = this.scene.add
        .zone(0, 0, rowW, rowH)
        .setInteractive({ useHandCursor: true });

      bindPress(this.scene, hitZone, {
        target: rowContainer,
        pressedAlpha: 0.6,
        onConfirm: () => {
          setLocale(meta.code);
          this.close();
          this.onSelectCallback?.(meta.code);
        },
      });

      hitZone.on('pointerover', () => {
        if (!isActive) drawBg(true);
      });

      hitZone.on('pointerout', () => {
        if (!isActive) drawBg(false);
      });

      rowContainer.add([rowBg, flagText, nameText, indicator, hitZone]);
      this.container!.add(rowContainer);
    });
  }

  public close(): void {
    if (!this.container) return;
    playUiCue(this.scene, 'close');
    this.container.destroy();
    this.container = undefined;
    this.onCloseCallback?.();
  }

  public isOpen(): boolean {
    return this.container !== undefined;
  }

  public destroy(): void {
    if (this.container) {
      this.container.destroy();
      this.container = undefined;
      this.onCloseCallback?.();
    }
  }
}
