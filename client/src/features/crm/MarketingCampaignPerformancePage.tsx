import React from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { fmtMoney, statusLabel, fmtNumber, uiText } from '../../lib/i18n.ts';
import { useMarketingCampaignPerformanceData } from './hooks/useMarketingCampaignPerformanceData.ts';
import type { AttributionModel } from './hooks/useMarketingCampaignPerformanceData.ts';

export default function MarketingCampaignPerformancePage() {
  useDocumentTitle(`${uiText('Hiệu quả chiến dịch')} · OSP Suite`);
  const { model, setModel, report, error, loading } = useMarketingCampaignPerformanceData('first_touch');

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Hiệu quả chiến dịch')}</h1><p className="sub">{uiText('Đo lead, chuyển đổi và doanh thu theo mô hình quy nguồn đã chọn.')}</p></div><label className="field"><span className="field-label">{uiText('Mô hình ghi nhận')}</span><select className="input" value={model} onChange={(event) => setModel(event.target.value as AttributionModel)}><option value="first_touch">{uiText('Chạm đầu tiên')}</option><option value="last_touch">{uiText('Chạm cuối cùng')}</option><option value="linear">{uiText('Chia đều các lần chạm')}</option></select></label><a className="btn btn-secondary" href="#/e/marketing/campaign">{uiText('Chiến dịch')}</a></div>
    {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
    {loading ? <div className="card-pad"><div className="skeleton" data-h="row" /></div> : report && <div className="stack">
      <div className="stats">
        <div className="card stat"><span className="stat-label">{uiText('Chiến dịch')}</span><strong className="stat-value num">{fmtNumber(String(report.campaignCount || 0))}</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Lead được ghi nhận')}</span><strong className="stat-value num">{fmtNumber(String(report.leadCount || 0), { maximumFractionDigits: 2 })}</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Đã chuyển đổi')}</span><strong className="stat-value num">{fmtNumber(String(report.conversionCount || 0))}</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Tỷ lệ chuyển đổi')}</span><strong className="stat-value num">{fmtNumber(String(report.conversionRate || 0), { maximumFractionDigits: 1 })}%</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Chi thực tế')}</span><strong className="stat-value num">{fmtMoney(report.actualCostTotal || 0)}</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Doanh thu cơ hội thắng')}</span><strong className="stat-value num">{fmtMoney(report.attributedRevenue || 0)}</strong></div>
        <div className="card stat"><span className="stat-label">{uiText('Doanh thu / chi phí')}</span><strong className="stat-value num">{report.revenueToSpend == null ? '—' : `${fmtNumber(String(report.revenueToSpend), { maximumFractionDigits: 2 })}×`}</strong></div>
      </div>
      {!report.campaigns?.length ? <div className="empty"><h2>{uiText('Chưa có chiến dịch')}</h2><p>{uiText('Tạo chiến dịch, khởi chạy rồi gắn lead để bắt đầu đo hiệu quả.')}</p></div> : <div className="card table-wrap"><table className="table">
        <thead><tr><th scope="col">{uiText('Chiến dịch')}</th><th scope="col">{uiText('Kênh')}</th><th scope="col">{uiText('Trạng thái')}</th><th scope="col" className="right">{uiText('Ngân sách kế hoạch')}</th><th scope="col" className="right">{uiText('Chi thực tế')}</th><th scope="col" className="right">{uiText('Lead được ghi nhận')}</th><th scope="col" className="right">{uiText('Chuyển đổi')}</th><th scope="col" className="right">{uiText('Tỷ lệ')}</th><th scope="col" className="right">{uiText('Cơ hội thắng')}</th><th scope="col" className="right">{uiText('Doanh thu gắn nguồn')}</th><th scope="col" className="right">{uiText('Doanh thu / chi')}</th></tr></thead>
        <tbody>{report.campaigns.map((campaign) => <tr key={campaign.id}>
          <td><a href={`#/e/marketing/campaign/${encodeURIComponent(campaign.id)}`}>{campaign.name}</a></td><td>{campaign.channel ? statusLabel(campaign.channel) : '—'}</td><td>{statusLabel(campaign.status)}</td>
          <td className="right money">{fmtMoney(campaign.budget || 0)}</td><td className="right money">{fmtMoney(campaign.actualCost || 0)}</td><td className="right">{fmtNumber(String(campaign.leads || 0), { maximumFractionDigits: 2 })}</td><td className="right">{fmtNumber(String(campaign.conversions || 0), { maximumFractionDigits: 2 })}</td><td className="right">{fmtNumber(String(campaign.conversionRate || 0), { maximumFractionDigits: 1 })}%</td><td className="right">{fmtNumber(String(campaign.wonDeals || 0), { maximumFractionDigits: 2 })}</td><td className="right money">{fmtMoney(campaign.attributedRevenue || 0)}</td><td className="right">{campaign.revenueToSpend == null ? '—' : `${fmtNumber(String(campaign.revenueToSpend), { maximumFractionDigits: 2 })}×`}</td>
        </tr>)}</tbody>
      </table></div>}
    </div>}
  </div>;
}
