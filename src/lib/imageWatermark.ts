import { supabase } from './supabase';
import type { WatermarkSettings } from './types';

async function loadLogo(logoUrl: string): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(logoUrl);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = URL.createObjectURL(blob);
    });
  } catch {
    return null;
  }
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

function drawWatermark(
  canvas: HTMLCanvasElement,
  logo: HTMLImageElement,
  settings: WatermarkSettings
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const margin = Math.round(canvas.width * 0.03);
  const logoW = Math.round((canvas.width * settings.size_percent) / 100);
  const ratio = logo.height / logo.width;
  const logoH = Math.round(logoW * ratio);
  let x = margin;
  let y = margin;
  if (settings.position === 'top-right' || settings.position === 'bottom-right') x = canvas.width - logoW - margin;
  if (settings.position === 'bottom-left' || settings.position === 'bottom-right') y = canvas.height - logoH - margin;
  if (settings.position === 'center') {
    x = Math.round((canvas.width - logoW) / 2);
    y = Math.round((canvas.height - logoH) / 2);
  }
  ctx.save();
  ctx.globalAlpha = settings.opacity;
  ctx.drawImage(logo, x, y, logoW, logoH);
  ctx.restore();
}

export interface ProcessedUpload {
  originalPath: string | null;
  publicUrl: string;
}

export async function uploadProductImage(
  file: File,
  watermark: WatermarkSettings,
  logoUrl: string
): Promise<ProcessedUpload | null> {
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${file.name.split('.').pop() || 'jpg'}`;
  const originalPath = `originals/${fileName}`;

  const origUpload = await supabase.storage.from('products-original').upload(originalPath, file, {
    contentType: file.type,
    upsert: false,
  });
  if (origUpload.error) console.error('original upload failed:', origUpload.error);

  const img = await loadImage(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);

  if (watermark.enabled) {
    const logo = await loadLogo(logoUrl);
    if (logo) drawWatermark(canvas, logo, watermark);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88));
  if (!blob) return null;

  const path = `products/${fileName}`;
  const { error } = await supabase.storage.from('products').upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from('products').getPublicUrl(path);
  return { originalPath, publicUrl: data.publicUrl };
}
