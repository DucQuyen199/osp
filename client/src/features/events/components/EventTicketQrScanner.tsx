import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';

interface EventTicketQrScannerProps {
  onScan: (code: string) => void;
  onClose: () => void;
  t: (text: string) => string;
}

export default function EventTicketQrScanner({ onScan, onClose, t }: EventTicketQrScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  const [cameraError, setCameraError] = useState('');
  onScanRef.current = onScan;

  useEffect(() => {
    let active = true;
    let decoded = false;
    let stopped = false;
    let controls: IScannerControls | undefined;
    const video = videoRef.current;
    const stopScanner = (scannerControls = controls) => {
      if (stopped || !scannerControls) return;
      stopped = true;
      scannerControls.stop();
    };

    if (!video || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera không khả dụng trong trình duyệt hoặc địa chỉ đang mở. Hãy dùng HTTPS hoặc localhost, cấp quyền camera; hoặc dùng máy quét bàn phím hay nhập mã vé.');
      return () => { active = false; };
    }

    const reader = new BrowserQRCodeReader();
    void reader.decodeFromVideoDevice(undefined, video, (result, _error, scanControls) => {
      controls = scanControls;
      if (!active) { stopScanner(scanControls); return; }
      if (!result || decoded) return;
      decoded = true;
      stopScanner(scanControls);
      onScanRef.current(result.getText());
    }).then((startedControls) => {
      controls = startedControls;
      if (!active) stopScanner(startedControls);
    }).catch(() => {
      if (active) {
        setCameraError('Không thể mở camera. Hãy cho phép quyền camera và sử dụng HTTPS hoặc localhost; bạn vẫn có thể dùng máy quét bàn phím hoặc nhập mã vé.');
      }
    });

    return () => {
      active = false;
      stopScanner();
    };
  }, []);

  return <div className="event-qr-scanner" role="region" aria-label={t('Quét QR bằng camera')}>
    <div className="row wrap event-qr-scanner-head">
      <p className="sub">{t('Đưa mã QR vé vào khung hình để check-in.')}</p>
      <button className="btn btn-secondary" type="button" onClick={onClose}>{t('Đóng camera')}</button>
    </div>
    <video ref={videoRef} className="event-qr-scanner-video" autoPlay playsInline muted aria-label={t('Hình xem trước camera')} />
    {cameraError && <p className="alert danger" role="alert">{t(cameraError)}</p>}
  </div>;
}
