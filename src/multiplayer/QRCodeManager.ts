import QRCode from 'qrcode';
import jsQR from 'jsqr';

export class QRCodeManager {
  static async generateDataUrl(text: string): Promise<string> {
    return QRCode.toDataURL(text, {
      errorCorrectionLevel: 'L',
      margin: 2,
      width: 280,
      color: {
        dark: '#06100b',
        light: '#f4efe6',
      },
    });
  }

  static startCameraScan(
    videoEl: HTMLVideoElement,
    onDecoded: (code: string) => void,
    onError: (message: string) => void,
  ): () => void {
    let active = true;
    let stream: MediaStream | null = null;
    let rafId = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const cleanup = () => {
      active = false;
      cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    };

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError('Camera API unavailable in this browser context. Use Copy/Paste Code instead.');
      return cleanup;
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' } })
      .then((s) => {
        if (!active) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        videoEl.srcObject = s;
        videoEl.setAttribute('playsinline', 'true');
        void videoEl.play();

        const scanFrame = () => {
          if (!active) return;
          if (videoEl.readyState >= 2 && ctx && videoEl.videoWidth > 0) {
            canvas.width = videoEl.videoWidth;
            canvas.height = videoEl.videoHeight;
            ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const result = jsQR(imgData.data, imgData.width, imgData.height);
            if (result && result.data) {
              onDecoded(result.data);
              cleanup();
              return;
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };
        rafId = requestAnimationFrame(scanFrame);
      })
      .catch((err) => {
        onError(err?.message || 'Camera access denied. Use Copy/Paste Code instead.');
      });

    return cleanup;
  }
}
