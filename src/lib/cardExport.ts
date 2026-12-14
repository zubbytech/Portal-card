import type { BridgeTransfer, CardTheme, MaskStyle } from '../types/portal';
import { splitMaskedAddress } from './wallet';

interface RenderCardOptions {
  displayName: string;
  address: string;
  avatarUrl: string;
  transfer: BridgeTransfer;
  theme: CardTheme;
  maskStyle: MaskStyle;
}

const THEME_PALETTES: Record<
  CardTheme,
  {
    bgStart: string;
    bgEnd: string;
    border: string;
    textPrimary: string;
    textMuted: string;
    accent: string;
    surface: string;
  }
> = {
  obsidian: {
    bgStart: '#111318',
    bgEnd: '#1B1E26',
    border: '#2A2E39',
    textPrimary: '#FFFFFF',
    textMuted: '#9CA3AF',
    accent: '#E6007A',
    surface: 'rgba(255, 255, 255, 0.05)',
  },
  porcelain: {
    bgStart: '#FFFFFF',
    bgEnd: '#F3F4F6',
    border: '#E4E4E7',
    textPrimary: '#0F172A',
    textMuted: '#64748B',
    accent: '#E6007A',
    surface: 'rgba(15, 23, 42, 0.04)',
  },
  rosewood: {
    bgStart: '#230C1B',
    bgEnd: '#3B112B',
    border: '#5E1E44',
    textPrimary: '#FFFFFF',
    textMuted: '#E5B8D0',
    accent: '#FF4D9E',
    surface: 'rgba(255, 255, 255, 0.07)',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function exportPortalCardPng(options: RenderCardOptions): Promise<Blob> {
  const width = 1200;
  const height = 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas context.');
  }

  const palette = THEME_PALETTES[options.theme];

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  drawRoundedRect(ctx, 0, 0, width, height, 36);
  ctx.fillStyle = grad;
  ctx.fill();

  // Subtle decorative glow in corner
  const glow = ctx.createRadialGradient(width - 140, 110, 10, width - 140, 110, 340);
  glow.addColorStop(0, `${palette.accent}33`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Inner border
  ctx.lineWidth = 2;
  ctx.strokeStyle = palette.border;
  drawRoundedRect(ctx, 1, 1, width - 2, height - 2, 36);
  ctx.stroke();

  // Top Header Row
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(82, 82, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PortalCard', 106, 92);

  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  const networkLabel =
    options.transfer.source === 'live'
      ? `${options.transfer.network} · Verified`
      : `${options.transfer.network} · Preview`;
  const labelWidth = ctx.measureText(networkLabel).width;
  ctx.fillText(networkLabel, width - 72 - labelWidth, 91);

  // Profile Picture
  const avatarX = 72;
  const avatarY = 175;
  const avatarSize = 152;

  ctx.save();
  drawRoundedRect(ctx, avatarX, avatarY, avatarSize, avatarSize, 32);
  ctx.clip();

  if (options.avatarUrl) {
    try {
      const img = await loadImage(options.avatarUrl);
      const scale = Math.max(avatarSize / img.width, avatarSize / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(
        img,
        avatarX + (avatarSize - drawW) / 2,
        avatarY + (avatarSize - drawH) / 2,
        drawW,
        drawH,
      );
    } catch {
      drawInitialAvatar(ctx, avatarX, avatarY, avatarSize, options.displayName, palette);
    }
  } else {
    drawInitialAvatar(ctx, avatarX, avatarY, avatarSize, options.displayName, palette);
  }
  ctx.restore();

  // Name & Masked Address
  const textX = avatarX + avatarSize + 36;
  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 46px "Plus Jakarta Sans", sans-serif';
  const safeName = options.displayName.trim() || 'Portaldot Explorer';
  ctx.fillText(safeName, textX, 240, width - textX - 72);

  const { visibleHalf, maskedHalf, isBlur } = splitMaskedAddress(
    options.address,
    options.maskStyle,
  );

  ctx.font = '500 24px "JetBrains Mono", monospace';
  ctx.fillStyle = palette.textMuted;
  ctx.fillText(visibleHalf, textX, 294);
  const visibleWidth = ctx.measureText(visibleHalf).width;

  if (isBlur) {
    ctx.save();
    ctx.filter = 'blur(6px)';
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(maskedHalf, textX + visibleWidth, 294);
    ctx.restore();
  } else {
    ctx.fillStyle = palette.textMuted;
    ctx.fillText(maskedHalf, textX + visibleWidth, 294);
  }

  // Divider line
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(72, 392);
  ctx.lineTo(width - 72, 392);
  ctx.stroke();

  // Bridged Amount Block
  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Bridged into Portaldot', 72, 456);

  ctx.fillStyle = palette.textPrimary;
  ctx.font = '700 76px "Plus Jakarta Sans", sans-serif';
  const amountLine = `${options.transfer.amount} ${options.transfer.token}`;
  ctx.fillText(amountLine, 72, 548, width - 144);

  // Bottom right signature
  ctx.fillStyle = palette.textMuted;
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  const footerText = 'Portaldot iBridge Network';
  const footerW = ctx.measureText(footerText).width;
  ctx.fillText(footerText, width - 72 - footerW, 548);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error('Failed to export PNG image.'));
      }
    }, 'image/png');
  });
}

function drawInitialAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  name: string,
  palette: { accent: string; surface: string; textPrimary: string },
) {
  ctx.fillStyle = palette.surface;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = palette.accent;
  ctx.font = '700 56px "Plus Jakarta Sans", sans-serif';
  const initials = (name.trim()[0] || 'P').toUpperCase();
  const textW = ctx.measureText(initials).width;
  ctx.fillText(initials, x + (size - textW) / 2, y + size / 2 + 20);
}
