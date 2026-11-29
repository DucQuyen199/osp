import React, { type ReactNode } from 'react';
import type { DecimalLike, TranslateFn } from '../../../types/erp.ts';
import EventTicketsTable, { type TicketPermissions, type TicketRow } from './EventTicketsTable.tsx';

interface EventTicketRegisterProps {
  eventName: string;
  venueLabel: string;
  startsAtLabel: string;
  ticketPriceLabel: string;
  remaining: number;
  capacity: number;
  showPublish: boolean;
  showClose: boolean;
  busy: boolean;
  tickets: TicketRow[];
  partyName: (id: string) => string;
  paymentMethods: Array<[string, string]>;
  ticketMethods: Record<string, string>;
  refundReasons: Record<string, string>;
  permissions: TicketPermissions;
  fmtDateTime: (s?: string | null) => string;
  statusLabel: (status: string) => string;
  price: (value: DecimalLike) => string;
  t: TranslateFn;
  onPrint: (ticket: TicketRow) => void;
  onPublish: () => void;
  onClose: () => void;
  onMethodChange: (ticket: TicketRow, value: string) => void;
  onRefundReasonChange: (ticket: TicketRow, value: string) => void;
  onTicketAction: (ticket: TicketRow, action: string) => void;
  children?: ReactNode;
}

/** Presents the selected event summary and ticket register; operations stay in the page. */
export default function EventTicketRegister({
  eventName,
  venueLabel,
  startsAtLabel,
  ticketPriceLabel,
  remaining,
  capacity,
  showPublish,
  showClose,
  busy,
  tickets,
  partyName,
  paymentMethods,
  ticketMethods,
  refundReasons,
  permissions,
  fmtDateTime,
  statusLabel,
  price,
  t,
  onPrint,
  onPublish,
  onClose,
  onMethodChange,
  onRefundReasonChange,
  onTicketAction,
  children,
}: EventTicketRegisterProps) {
  return <>
    <div className="row wrap u-margin-12-0">
      <div>
        <strong>{eventName}</strong>
        <div className="small muted">{venueLabel} · {startsAtLabel} · {t('Vé')} {ticketPriceLabel} · {t('Còn')} {remaining}/{capacity}</div>
      </div>
      <span className="grow" />
      {showPublish && <button className="btn btn-primary btn-sm" type="button" disabled={busy} onClick={onPublish}>{t('Công bố')}</button>}
      {showClose && <button className="btn btn-secondary btn-sm" type="button" disabled={busy} onClick={onClose}>{t('Đóng bán vé')}</button>}
    </div>
    {children}
    {!tickets.length ? <div className="empty">{t('Chưa có vé cho sự kiện này.')}</div> : <EventTicketsTable
      tickets={tickets}
      partyName={partyName}
      paymentMethods={paymentMethods}
      ticketMethods={ticketMethods}
      refundReasons={refundReasons}
      busy={busy}
      permissions={permissions}
      fmtDateTime={fmtDateTime}
      statusLabel={statusLabel}
      price={price}
      t={t}
      onPrint={onPrint}
      onMethodChange={onMethodChange}
      onRefundReasonChange={onRefundReasonChange}
      onAction={onTicketAction}
    />}
    <p className="small muted">{t('Bán vé ghi nhận thanh toán và thuế. Check-in chỉ mở từ 2 giờ trước đến 24 giờ sau giờ bắt đầu; vé đã check-in không thể hoàn.')}</p>
  </>;
}
