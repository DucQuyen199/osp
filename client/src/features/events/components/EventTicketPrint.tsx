import React from 'react';
import type { TranslateFn } from '../../../types/erp.ts';

export interface EventTicketPrintProps {
  eventName: string;
  venue: string;
  startsAt: string;
  attendee: string;
  ticketCode: string;
  qrCodeUrl: string;
  price: string;
  status: string;
  t: TranslateFn;
}

export default function EventTicketPrint({
  eventName, venue, startsAt, attendee, ticketCode, qrCodeUrl, price, status, t,
}: EventTicketPrintProps) {
  return <article className="event-ticket-print is-printing">
    <header>
      <p className="event-ticket-kicker">{t('VÉ SỰ KIỆN')}</p>
      <h1>{eventName}</h1>
      <p>{venue}</p>
      <p>{startsAt}</p>
    </header>
    <dl>
      <div><dt>{t('Người tham dự')}</dt><dd>{attendee}</dd></div>
      <div><dt>{t('Giá vé')}</dt><dd>{price}</dd></div>
      <div><dt>{t('Trạng thái')}</dt><dd>{status}</dd></div>
    </dl>
    <footer>
      <p>{t('Mã vé dùng để check-in')}</p>
      {qrCodeUrl && <img className="event-ticket-qr" src={qrCodeUrl} alt={t('Mã QR để check-in')} />}
      <strong className="event-ticket-code">{ticketCode}</strong>
      <small>{t('Giữ mã vé này để làm thủ tục vào sự kiện.')}</small>
    </footer>
  </article>;
}
