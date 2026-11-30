// Client-side image compression — resizes to a max dimension and encodes
// as JPEG at a moderate quality, keeping the result small enough to store
// inline in a Firestore document (1 MB per-document limit; this keeps a
// single image comfortably under ~250 KB in the vast majority of cases).

const MAX_DIMENSION = 800;
const JPEG_QUALITY = 0.7;

export function compressImageFile(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('無法讀取圖片檔案'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('無法解析圖片內容'));
            img.onload = () => {
                let { width, height } = img;
                if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
                    if (width > height) {
                        height = Math.round((height * MAX_DIMENSION) / width);
                        width = MAX_DIMENSION;
                    } else {
                        width = Math.round((width * MAX_DIMENSION) / height);
                        height = MAX_DIMENSION;
                    }
                }
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('瀏覽器不支援圖片壓縮'));
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', JPEG_QUALITY));
            };
            img.src = reader.result as string;
        };
        reader.readAsDataURL(file);
    });
}

// Rough guard so a user doesn't pick an absurdly large source file that
// would be slow to decode even before compression.
export const MAX_SOURCE_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
