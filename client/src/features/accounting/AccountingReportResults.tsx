import type { ReactNode } from 'react';
import { fmtMoney, fmtNumber, uiText } from '../../lib/i18n.ts';
import type { DecimalLike } from '../../types/erp.ts';
import type { FxJournalDraftInfo } from './hooks/useAccountingReportsWorkflow.ts';
import type { AccountingReportMode as DataReportMode } from './hooks/useAccountingReportsData.ts';

interface MoneyCell {
  type: 'money';
  value: string;
}

type TableCell = MoneyCell | DecimalLike | ReactNode;

const num = (value: unknown): MoneyCell => ({ type: 'money', value: String(value ?? 0) });

function isMoneyCell(cell: TableCell): cell is MoneyCell {
  return typeof cell === 'object' && cell !== null && 'type' in cell && (cell as MoneyCell).type === 'money';
}

function ReportTable({ headers, rows }: { headers: string[]; rows: TableCell[][] }) {
  if (!rows.length) return <div className="empty"><h3>{uiText('Chưa có phát sinh')}</h3><p>{uiText('Không có dữ liệu trong khoảng ngày đã chọn.')}</p></div>;
  return <div className="table-wrap"><table className="table">
    <caption className="sr-only">{headers.map((header) => uiText(header)).join(' · ')}</caption>
    <thead><tr>{headers.map((header) => <th key={header} scope="col">{uiText(header)}</th>)}</tr></thead>
    <tbody>{rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => { const isMoney = isMoneyCell(cell); return <td key={index} className={isMoney || typeof cell === 'number' ? 'right money' : ''}>{isMoney ? fmtMoney(cell.value) : typeof cell === 'number' ? fmtMoney(cell) : cell}</td>; })}</tr>)}</tbody>
  </table></div>;
}

function Stat({ label, value }: { label: string; value: DecimalLike }) {
  return <div className="card stat"><span className="stat-label">{uiText(label)}</span><strong className="stat-value num">{fmtMoney(value ?? 0)}</strong></div>;
}

const TAX_DOCUMENT_KIND: Record<string, string> = {
  invoice: 'Hóa đơn bán',
  credit_note: 'Điều chỉnh giảm bán',
  bill: 'Hóa đơn mua',
  debit_note: 'Điều chỉnh giảm mua',
};

function TaxDocumentTable({ rows }: { rows: Array<Record<string, any>> }) {
  if (!rows?.length) return <div className="empty"><h3>{uiText('Chưa có chứng từ')}</h3><p>{uiText('Không có chứng từ thuế trong khoảng ngày đã chọn.')}</p></div>;
  return <div className="table-wrap"><table className="table">
    <caption className="sr-only">{uiText('Chứng từ thuế theo ngày hạch toán')}</caption>
    <thead><tr><th scope="col">{uiText('Ngày hạch toán')}</th><th scope="col">{uiText('Loại')}</th><th scope="col">{uiText('Đối tác')}</th><th scope="col">{uiText('Mã số thuế')}</th><th scope="col">{uiText('Dòng thuế')}</th><th scope="col" className="right">{uiText('Tổng tiền')}</th><th scope="col" className="right">{uiText('Tiền thuế')}</th></tr></thead>
    <tbody>{rows.map((document) => {
      const lines: Array<Record<string, any>> = Array.isArray(document.lines) ? document.lines : [];
      return <tr key={`${document.kind}:${document.id}`}>
        <td className="mono">{document.postingDate}</td>
        <td>{uiText(TAX_DOCUMENT_KIND[document.kind] || document.kind)}</td>
        <td>{document.counterparty || '—'}</td>
        <td className="mono">{document.taxCode || '—'}</td>
        <td><details><summary>{lines.length} {uiText('dòng')}</summary><div className="table-wrap"><table className="table"><caption className="sr-only">{['Hàng hóa / dịch vụ', 'Thuế', 'Cơ sở tính thuế', 'Tiền thuế'].map(uiText).join(' · ')}</caption><thead><tr><th scope="col">{uiText('Hàng hóa / dịch vụ')}</th><th scope="col">{uiText('Thuế')}</th><th scope="col" className="right">{uiText('Cơ sở tính thuế')}</th><th scope="col" className="right">{uiText('Tiền thuế')}</th></tr></thead><tbody>{lines.map((line, index) => {
          const tax = String(line.base_tax_amount ?? 0);
          const base = String(line.base_net_amount ?? 0);
          const name = line.product_name || line.name || line.description || line.product || uiText('Dòng chứng từ');
          const rate = line.tax_rate == null ? (line.tax_name || uiText('Chưa phân loại')) : `${line.tax_name || uiText('Thuế')} · ${line.tax_rate}%`;
          return <tr key={`${document.id}:line:${index}`}><td>{name}</td><td>{rate}</td><td className="right money">{fmtMoney(base)}</td><td className="right money">{fmtMoney(tax)}</td></tr>;
        })}</tbody></table></div></details></td>
        <td className="right money">{fmtMoney(document.total)}</td>
        <td className="right money">{fmtMoney(document.taxTotal)}</td>
      </tr>;
    })}</tbody>
  </table></div>;
}

function TaxReturnPreview({ preview }: { preview: Record<string, any> }) {
  const lines: Array<[string, string, unknown]> = [
    ['[23]', 'Giá trị hàng mua vào chưa thuế', preview.line23],
    ['[24]', 'Thuế GTGT hàng mua vào', preview.line24],
    ['[25]', 'Thuế đầu vào đề nghị khấu trừ', preview.line25],
    ['[26]', 'Bán ra không chịu thuế GTGT', preview.line26],
    ['[27]', 'Bán ra chịu thuế GTGT', preview.line27],
    ['[28]', 'Thuế GTGT đầu ra', preview.line28],
    ['[29]', 'Bán ra thuế suất 0%', preview.line29],
    ['[30]', 'Bán ra thuế suất 5%', preview.line30],
    ['[31]', 'Thuế GTGT bán ra 5%', preview.line31],
    ['[32]', 'Bán ra nhóm thuế suất 10%', preview.line32],
    ['[33]', 'Thuế GTGT nhóm thuế suất 10%', preview.line33],
    ['[32a]', 'Bán ra không kê khai, tính nộp thuế', preview.line32a],
    ['[32b]', 'Bán ra không tính vào giá tính thuế', preview.line32b],
    ['[34a]', 'Bán ra ngoài phạm vi VAT', preview.line34a],
    ['[34]', 'Tổng doanh thu bán ra', preview.line34],
    ['[35]', 'Tổng thuế GTGT đầu ra', preview.line35],
  ];
  return <section className="card report-section">
    <div className="card-head"><div><h2>{uiText('Bản đối chiếu tờ khai GTGT 01/GTGT')}</h2><span className="muted small">{uiText('Theo mẫu TT 89/2026 · kỳ đang chọn')}</span></div><span className="badge">{uiText(preview.readyForReview ? 'Cần rà soát trước khi nộp' : 'Còn thiếu phân loại')}</span></div>
    <div className="card-pad stack-sm">
      <div className="alert warning" role="status">{uiText('Đây là bản đối chiếu nội bộ, chưa phải hồ sơ khai thuế và không thể nộp trực tiếp.')}</div>
      {Array.isArray(preview.readinessReasons) && preview.readinessReasons.length > 0 && <ul className="muted small">{preview.readinessReasons.map((reason: string, index: number) => <li key={`tax-return-note:${index}`}>{uiText(reason)}</li>)}</ul>}
      <ReportTable headers={['Chỉ tiêu', 'Nội dung', 'Giá trị / ghi chú']} rows={[
        ...lines.map(([code, label, value]) => [
          code,
          uiText(label),
          value == null ? uiText('Cần xác nhận thủ công') : num(value as DecimalLike),
        ]),
        ['8%', uiText('Doanh thu cần rà soát hồ sơ giảm thuế'), num(preview.reduced8Base)],
        [uiText('Chưa phân loại'), uiText('Cơ sở tính thuế'), num(preview.unclassifiedBase)],
        [uiText('Chưa phân loại'), uiText('Tiền thuế'), num(preview.unclassifiedTax)],
      ]} />
      <p className="muted small">{uiText('Dòng chưa phân loại: {count}; dòng lệch nhóm thuế và tiền thuế: {mismatches}.').replace('{count}', String(preview.unclassifiedLineCount ?? 0)).replace('{mismatches}', String(preview.categoryTaxMismatchCount ?? 0))}</p>
    </div>
  </section>;
}

function csvCell(value: unknown): string {
  const text = value == null ? '' : String(value);
  const trimmed = text.trimStart();
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(trimmed);
  const safe = /^[=+\-@]/.test(trimmed) && !numeric ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadTaxRegisterCsv(report: Record<string, any>): void {
  const headers = [
    'Ngày hạch toán', 'Loại', 'Mã chứng từ', 'Đối tác', 'Mã số thuế', 'Đồng tiền', 'Tỷ giá',
    'Tổng tiền theo sổ', 'Tổng thuế theo sổ', 'Hàng hóa / dịch vụ', 'Thuế', 'Thuế suất (%)',
    'Cơ sở tính thuế theo đồng cơ sở', 'Tiền thuế theo đồng cơ sở',
  ].map(uiText);
  const rows: unknown[][] = [headers];
  for (const document of Array.isArray(report.documents) ? report.documents as Array<Record<string, any>> : []) {
    const lines: Array<Record<string, any>> = Array.isArray(document.lines) ? document.lines : [];
    const exportLines = lines.length ? lines : [{}];
    exportLines.forEach((line, index) => {
      const name = line.product_name || line.name || line.description || line.product || '';
      const taxName = line.tax_name || (line.tax_rate == null ? uiText('Chưa phân loại') : uiText('Thuế'));
      rows.push([
        document.postingDate,
        TAX_DOCUMENT_KIND[document.kind] ? uiText(TAX_DOCUMENT_KIND[document.kind]) : document.kind,
        document.id,
        document.counterparty,
        document.taxCode,
        document.currency,
        document.exchangeRate,
        index === 0 ? document.total : '',
        index === 0 ? document.taxTotal : '',
        name,
        taxName,
        line.tax_rate,
        line.base_net_amount,
        line.base_tax_amount,
      ]);
    });
  }
  const content = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
  const blobUrl = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = blobUrl;
  anchor.download = `tax-register-${String(report.from || 'all')}-${String(report.to || 'all')}.csv`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

export interface AccountingReportResultsProps {
  mode: DataReportMode;
  report: Record<string, any>;
  income: Array<Record<string, any>>;
  expense: Array<Record<string, any>>;
  unclassified: Array<Record<string, any>>;
  fxMemo: string;
  onFxMemoChange: (value: string) => void;
  canCreateJournal: boolean;
  postingFx: boolean;
  loading: boolean;
  createFxDraft: () => void;
  fxJournal: FxJournalDraftInfo | null;
}

export default function AccountingReportResults({
  mode,
  report,
  income,
  expense,
  unclassified,
  fxMemo,
  onFxMemoChange,
  canCreateJournal,
  postingFx,
  loading,
  createFxDraft,
  fxJournal,
}: AccountingReportResultsProps) {
  return <>
      {mode === 'income' && <>
        <div className="stats"><Stat label="Doanh thu" value={report.totalRevenue} /><Stat label="Chi phí" value={report.totalExpense} /><Stat label="Lãi / lỗ thuần" value={report.netIncome} /></div>
        {!report.complete && <div className="alert warning" role="status">{uiText('Có tài khoản chưa phân loại; báo cáo kết quả kinh doanh chưa đầy đủ.')}</div>}
        <section className="card report-section"><div className="card-head"><h2>{uiText('Doanh thu')}</h2></div><div className="card-pad"><ReportTable headers={['Mã tài khoản', 'Tài khoản', 'Phát sinh thuần']} rows={income.map((row) => [row.code, row.name, num(row.balance)])} /></div></section>
        <section className="card report-section"><div className="card-head"><h2>{uiText('Chi phí')}</h2></div><div className="card-pad"><ReportTable headers={['Mã tài khoản', 'Tài khoản', 'Phát sinh thuần']} rows={expense.map((row) => [row.code, row.name, num(row.balance)])} /></div></section>
        {!report.complete && <section className="card report-section"><div className="card-head"><h2>{uiText('Tài khoản chưa phân loại')}</h2></div><div className="card-pad"><ReportTable headers={['Mã tài khoản', 'Tài khoản', 'Nợ trừ Có']} rows={unclassified.map((row) => [row.code, row.name, num(row.balance)])} /></div></section>}
      </>}
      {mode === 'balance' && <>
        <div className="stats"><Stat label="Tổng tài sản" value={report.totalAssets} /><Stat label="Nợ phải trả" value={report.totalLiabilities} /><Stat label="Vốn chủ sở hữu" value={report.totalEquity} /><Stat label="Lợi nhuận lũy kế" value={report.currentEarnings} /><Stat label="Nợ và vốn" value={report.liabilitiesAndEquity} /></div>
        {!report.complete && <div className="alert warning" role="status">{uiText('Có tài khoản chưa phân loại; bảng cân đối chưa đầy đủ.')}</div>}
        {report.complete && !report.balanced && <div className="alert danger" role="alert">{uiText('Bảng cân đối đang lệch {difference}. Hãy kiểm tra số dư đầu kỳ và các bút toán.').replace('{difference}', fmtMoney(num(report.difference).value))}</div>}
        {([
          ['Tài sản', report.assets, report.totalAssets],
          ['Nợ phải trả', report.liabilities, report.totalLiabilities],
          ['Vốn chủ sở hữu', report.equity, report.totalEquity],
        ] as Array<[string, Array<Record<string, any>> | undefined, unknown]>).map(([title, rows, total]) => <section key={title} className="card report-section"><div className="card-head"><h2>{uiText(title)}</h2><strong className="num">{fmtMoney(num(total).value)}</strong></div><div className="card-pad"><ReportTable headers={['Mã tài khoản', 'Tài khoản', 'Số dư']} rows={(rows || []).map((row) => [row.code, row.name, num(row.balance)])} /></div></section>)}
        {!report.complete && <section className="card report-section"><div className="card-head"><h2>{uiText('Tài khoản chưa phân loại')}</h2></div><div className="card-pad"><ReportTable headers={['Mã tài khoản', 'Tài khoản', 'Nợ trừ Có']} rows={unclassified.map((row) => [row.code, row.name, num(row.balance)])} /></div></section>}
        <p className="muted small">{uiText('Lợi nhuận/lỗ lũy kế đến {date} được cộng vào phần vốn để đối chiếu.').replace('{date}', report.asOf || uiText('hôm nay'))}</p>
      </>}
      {mode === 'trial' && <section className="card report-section"><div className="card-pad"><ReportTable headers={['Mã TK', 'Tài khoản', 'Dư Nợ đầu', 'Dư Có đầu', 'Phát sinh Nợ', 'Phát sinh Có', 'Dư Nợ cuối', 'Dư Có cuối']} rows={(report.accounts || []).map((row: Record<string, any>) => [row.code, row.name, num(row.openingDebit), num(row.openingCredit), num(row.periodDebit), num(row.periodCredit), num(row.closingDebit), num(row.closingCredit)])} /></div></section>}
      {mode === 'tax' && <>
        <div className="stats"><Stat label="Thuế đầu ra thuần" value={report.outputTax} /><Stat label="Thuế đầu vào thuần" value={report.inputTax} /><Stat label="Chênh lệch đầu ra - đầu vào" value={report.netTaxPosition} /></div>
        {report.vatReturnPreview && <TaxReturnPreview preview={report.vatReturnPreview} />}
        <section className="card report-section"><div className="card-head"><h2>{uiText('Tổng hợp theo thuế suất')}</h2><span className="muted small">{uiText('{invoices} invoices · {credits} credit notes · {bills} bills · {debits} debit notes').replace('{invoices}', String(report.invoiceCount ?? 0)).replace('{credits}', String(report.creditNoteCount ?? 0)).replace('{bills}', String(report.billCount ?? 0)).replace('{debits}', String(report.debitNoteCount ?? 0))}</span><button className="btn btn-secondary btn-sm" type="button" onClick={() => downloadTaxRegisterCsv(report)}>{uiText('Xuất CSV')}</button></div><div className="card-pad"><ReportTable headers={['Thuế', 'Thuế đầu ra', 'Cơ sở bán thuần', 'Thuế đầu vào', 'Cơ sở mua thuần', 'Thuế đầu ra thuần - đầu vào thuần']} rows={(report.byRate || []).map((row: Record<string, any>) => [row.taxRate == null ? (row.taxName ? `${row.taxName} · ${uiText('chưa phân loại')}` : uiText('chưa phân loại')) : `${row.taxName || uiText('Thuế')} · ${row.taxRate}%`, num(row.outputTax), num(row.taxableBase), num(row.inputTax), num(row.taxablePurchaseBase), num(row.netTaxPosition)])} /></div></section>
        <section className="card report-section"><div className="card-head"><h2>{uiText('Chi tiết chứng từ thuế')}</h2><span className="muted small">{uiText('Mở rộng từng chứng từ để so sánh cơ sở tính thuế và tiền thuế.')}</span></div><div className="card-pad"><TaxDocumentTable rows={report.documents || []} /></div></section>
        <p className="muted small">{uiText('Sổ nội bộ tổng hợp theo ngày bút toán, gồm hóa đơn bán, credit note, bill mua và debit note đã ghi sổ. Đối chiếu thuế đầu vào với chứng từ và quy định trước khi kê khai.')}</p>
      </>}
      {(mode === 'receivables' || mode === 'payables') && <>
        <div className="stats"><Stat label={uiText(mode === 'receivables' ? 'Tổng phải thu còn lại' : 'Tổng phải trả còn lại')} value={report.totals?.total} /><Stat label={uiText('Quá hạn trên 90 ngày')} value={report.totals?.over90Days} /></div>
        <section className="card report-section"><div className="card-head"><h2>{uiText(mode === 'receivables' ? 'Theo khách hàng' : 'Theo nhà cung cấp')}</h2><span className="muted small">{uiText('Số dư tại {date}').replace('{date}', report.asOf)}</span></div><div className="card-pad"><ReportTable headers={[mode === 'receivables' ? uiText('Khách hàng') : uiText('Nhà cung cấp'), 'Chứng từ', 'Chưa đến hạn', 'Đến hạn hôm nay', '1–30 ngày', '31–60 ngày', '61–90 ngày', 'Trên 90 ngày', 'Còn lại']} rows={(report.parties || []).map((row: Record<string, any>) => [row.party, String(row.documents), num(row.notDue), num(row.dueToday), num(row.days1To30), num(row.days31To60), num(row.days61To90), num(row.over90Days), num(row.total)])} /></div></section>
      </>}
      {mode === 'fx' && <>
        <div className="alert info" role="status">{uiText('Rà soát tỷ giá cuối kỳ và khoản điều chỉnh đề xuất. Tạo bản nháp không ghi sổ; hãy dùng luồng duyệt bút toán chuẩn.')}</div>
        {report.missingRates > 0 && <div className="alert danger" role="alert">{uiText('{count} currency position(s) have no closing rate on or before {date}.').replace('{count}', String(report.missingRates)).replace('{date}', report.asOf)}</div>}
        <section className="card report-section"><div className="card-head"><h2>{uiText('Số dư ngoại tệ')}</h2><span className="muted small">{uiText('Tính đến {date} · đồng tiền cơ sở {currency}').replace('{date}', report.asOf).replace('{currency}', report.baseCurrency)}</span></div><div className="card-pad">
          {(report.positions || []).length === 0 ? <div className="empty"><h3>{uiText('Không có số dư ngoại tệ còn mở')}</h3></div> : <div className="table-wrap"><table className="table">
            <thead><tr><th scope="col">{uiText('Loại')}</th><th scope="col">{uiText('Đồng tiền')}</th><th scope="col" className="right">{uiText('Số dư ngoại tệ')}</th><th scope="col" className="right">{uiText('Giá trị ghi sổ')}</th><th scope="col" className="right">{uiText('Tỷ giá cuối kỳ')}</th><th scope="col" className="right">{uiText('Số tiền quy đổi mục tiêu')}</th><th scope="col" className="right">{uiText('Điều chỉnh đề xuất')}</th></tr></thead>
            <tbody>{report.positions.map((position: Record<string, any>) => <tr key={`${position.side}:${position.currencyId}`}>
              <td>{uiText(position.side === 'receivable' ? 'Khoản phải thu' : 'Khoản phải trả')}</td><td>{position.currency} · {position.currencyName}</td>
              <td className="right">{fmtNumber(String(position.foreignBalance || 0))} {position.currency}</td><td className="right money">{fmtMoney(num(position.carryingBase).value)}</td>
              <td className="right">{position.closingRate == null ? uiText('Missing') : fmtNumber(String(position.closingRate), { maximumFractionDigits: 8 })}{position.rateDate ? ` · ${position.rateDate}` : ''}</td>
              <td className="right money">{position.targetBase == null ? '—' : fmtMoney(num(position.targetBase).value)}</td><td className="right money">{position.adjustment == null ? '—' : fmtMoney(num(position.adjustment).value)}</td>
            </tr>)}</tbody>
          </table></div>}
        </div></section>
        {canCreateJournal && <section className="card card-pad">
          <div className="card-head"><h2>{uiText('Tạo bút toán đánh giá lại nháp')}</h2><span className="faint">{uiText('Mỗi ngày hạch toán chỉ có một bút toán; kiểm tra bút toán hiện có trước khi tạo.')}</span></div>
          <div className="toolbar">
            <label className="field"><span className="label">{uiText('Diễn giải')}</span><input className="input" maxLength={300} value={fxMemo} onChange={(event) => onFxMemoChange(event.target.value)} /></label>
            <button className="btn btn-primary" type="button" disabled={postingFx || loading || !report.draftCreationEnabled || !fxMemo.trim()} onClick={createFxDraft}>{postingFx ? uiText('Đang tạo…') : uiText('Tạo bút toán nháp')}</button>
          </div>
          {fxJournal && <div className="alert success" role="status">{uiText(fxJournal.existing ? 'Đã có bút toán cho ngày này.' : 'Đã tạo bút toán nháp.')} {fxJournal.id && <a href={`#/e/accounting/journal_entry/${encodeURIComponent(fxJournal.id)}`}>{uiText('Mở bút toán')}</a>} <span>{uiText('Trạng thái: {status}').replace('{status}', uiText(fxJournal.status))}</span></div>}
        </section>}
      </>}
      {mode === 'cashflow' && <>
        <div className="stats"><Stat label={uiText('Dự kiến thu')} value={report.inflow} /><Stat label={uiText('Dự kiến chi')} value={report.outflow} /><Stat label={uiText('Cam kết mua hàng')} value={report.purchaseCommitments} /><Stat label={uiText('Lương chờ chi')} value={report.payrollOutflow} /><Stat label={uiText('Hoàn ứng chờ chi')} value={report.expenseReimbursements} /><Stat label={uiText('Dòng tiền ròng')} value={report.net} /></div>
        <section className="card report-section"><div className="card-head"><h2>{uiText('Lịch thu chi dự kiến')}</h2><span className="muted small">{uiText('Số dư công nợ tại {date}').replace('{date}', report.asOf)}</span></div><div className="card-pad"><ReportTable headers={['Ngày dự kiến', 'Loại', 'Đối tác', 'Mã chứng từ', 'Số tiền'].map(uiText)} rows={(report.items || []).map((item: Record<string, any>) => [item.forecastDate, uiText(item.kind === 'receivable' ? 'Dự kiến thu' : item.kind === 'purchase_commitment' ? 'Cam kết mua hàng' : item.kind === 'payroll_payment' ? 'Thanh toán lương' : item.kind === 'expense_reimbursement' ? 'Hoàn ứng nhân viên' : 'Dự kiến chi'), item.party, item.documentId, num(item.amount)])} /></div></section>
        <p className="muted small">{uiText('Dự báo dựa trên hóa đơn đã ghi sổ còn mở, đơn mua đã duyệt chưa ghi bill, bảng lương đã duyệt và đề nghị chi đã duyệt có ngày thanh toán. Chưa gồm thuế hoặc doanh thu bán hàng chưa lập hóa đơn.')}</p>
      </>}
  </>;
}
