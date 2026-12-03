import exifr from 'exifr';

export interface ProcessedPhoto {
  photoDataUrl: string;
  thumbnailDataUrl: string;
  exifDate: Date | null;
  exifLat: number | null;
  exifLng: number | null;
}

async function resizeImageToDataUrl(file: File, maxDim: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

export async function processPhotoFile(file: File): Promise<ProcessedPhoto> {
  let exifDate: Date | null = null;
  let exifLat: number | null = null;
  let exifLng: number | null = null;

  try {
    const parsed = await exifr.parse(file, {
      gps: true,
      pick: ['DateTimeOriginal', 'CreateDate', 'ModifyDate', 'latitude', 'longitude']
    });
    if (parsed) {
      const dt = parsed.DateTimeOriginal || parsed.CreateDate || parsed.ModifyDate;
      if (dt instanceof Date && !isNaN(dt.getTime())) {
        exifDate = dt;
      }
      if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
        if (!isNaN(parsed.latitude) && !isNaN(parsed.longitude)) {
          exifLat = Math.round(parsed.latitude * 1000000) / 1000000;
          exifLng = Math.round(parsed.longitude * 1000000) / 1000000;
        }
      }
    }
  } catch {
    // Non-JPEG or stripped EXIF: gracefully continue
  }

  const [photoDataUrl, thumbnailDataUrl] = await Promise.all([
    resizeImageToDataUrl(file, 1280, 0.82),
    resizeImageToDataUrl(file, 420, 0.72)
  ]);

  return {
    photoDataUrl,
    thumbnailDataUrl,
    exifDate,
    exifLat,
    exifLng
  };
}
