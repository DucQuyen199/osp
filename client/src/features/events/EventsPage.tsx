import React, { useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { uiText } from '../../lib/i18n.ts';
import EntityListPager from '../entities/components/EntityListPager.tsx';
import EventTimeline from '../../components/EventTimeline.tsx';
import { useEventsStreamData } from './hooks/useEventsStreamData.ts';

const PAGE_SIZE = 50;

export default function EventsPage() {
  useDocumentTitle(`${uiText('Dòng sự kiện')} · OSP Suite`);
  const [page, setPage] = useState(0);
  const [rootsOnly, setRootsOnly] = useState(true);
  const { events, total, loading, error, reload } = useEventsStreamData({ page, pageSize: PAGE_SIZE, rootsOnly });

  return <div className="page">
    <div className="page-head">
      <div>
        <h1>{uiText('Dòng sự kiện')}</h1>
        <p className="sub">{uiText('Các thay đổi và phản ứng tự động giữa các mô-đun được ghi trong cùng giao dịch nghiệp vụ.')}</p>
      </div>
      <label className="check"><input type="checkbox" checked={rootsOnly} onChange={(event) => { setRootsOnly(event.target.checked); setPage(0); }} />{uiText('Chỉ hiện sự kiện gốc')}</label>
    </div>
    {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
    <section className="card" aria-label={uiText('Chuỗi sự kiện')}>
      <div className="card-pad">
        {loading ? <div className="skeleton" data-h="row" aria-label={uiText('Đang tải sự kiện')} />
          : error ? <button className="btn btn-secondary btn-sm" type="button" onClick={reload}>{uiText('Thử lại')}</button>
            : <EventTimeline events={events} />}
      </div>
      <EntityListPager
        total={total}
        page={page}
        pages={Math.max(1, Math.ceil(total / PAGE_SIZE))}
        loading={loading}
        onPageChange={setPage}
      />
    </section>
  </div>;
}
