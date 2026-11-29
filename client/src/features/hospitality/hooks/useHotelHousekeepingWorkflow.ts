import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { can, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export const HOUSEKEEPING_PAGE_SIZE = 50;

export interface HousekeepingTotals {
  cleaningCount: number;
  dueToday: number;
  readyCount: number;
  occupiedCount: number;
  maintenanceCount: number;
}

export interface HousekeepingRoomItem {
  id: string;
  number?: string;
  roomType?: string;
  floor?: string;
  status: string;
  priority?: string;
  maintenanceReason?: string;
  lastCheckout?: string;
  dirtySince?: string;
  nextArrival?: string;
}

interface HousekeepingBoardReport extends HousekeepingTotals {
  items: HousekeepingRoomItem[];
  itemCount: number;
  hasMore: boolean;
}

const EMPTY_REPORT: HousekeepingBoardReport = {
  items: [], itemCount: 0, hasMore: false,
  cleaningCount: 0, dueToday: 0, readyCount: 0, occupiedCount: 0, maintenanceCount: 0,
};
const EMPTY_TOTALS: HousekeepingTotals = {
  cleaningCount: 0, dueToday: 0, readyCount: 0, occupiedCount: 0, maintenanceCount: 0,
};

export function useHotelHousekeepingWorkflow({ t }: { t: TranslateFn }) {
  const [items, setItems] = useState<HousekeepingRoomItem[]>([]);
  const [rooms, setRooms] = useState<Map<string, RecordRow>>(new Map());
  const [totals, setTotals] = useState<HousekeepingTotals>(EMPTY_TOTALS);
  const [itemCount, setItemCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [maintenanceReasons, setMaintenanceReasons] = useState<Record<string, string>>({});
  const [maintenanceRoom, setMaintenanceRoom] = useState('');
  const [maintenanceReason, setMaintenanceReason] = useState('');
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        report: api<HousekeepingBoardReport>(tenantPath(`/reports/hotel/housekeeping-board?limit=${HOUSEKEEPING_PAGE_SIZE}&offset=${offset}`)),
        rooms: can('hotel.room.read') ? loadRefs('hotel.room') : Promise.resolve(new Map<string, RecordRow>()),
      }, { report: EMPTY_REPORT, rooms: new Map<string, RecordRow>() });
      if (!isCurrent()) return;
      const { report, rooms: roomMap } = reads;
      setItems(report.items || []);
      setItemCount(Number(report.itemCount || 0));
      setHasMore(Boolean(report.hasMore));
      setRooms(roomMap);
      setTotals({
        cleaningCount: report.cleaningCount || 0,
        dueToday: report.dueToday || 0,
        readyCount: report.readyCount || 0,
        occupiedCount: report.occupiedCount || 0,
        maintenanceCount: report.maintenanceCount || 0,
      });
      setLastUpdated(new Date().toISOString());
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được danh sách phòng cần dọn.')).join(' · '));
      }
      if (offset > 0 && offset >= Number(report.itemCount || 0)) {
        const lastOffset = report.itemCount > 0 ? Math.floor((report.itemCount - 1) / HOUSEKEEPING_PAGE_SIZE) * HOUSEKEEPING_PAGE_SIZE : 0;
        setOffset(lastOffset);
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được danh sách phòng cần dọn.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [offset, beginRequest, t]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  const roomAction = async (room: { id: string }, action: 'maintenance' | 'ready', reasonOverride?: string): Promise<boolean> => {
    const reason = (reasonOverride ?? maintenanceReasons[room.id] ?? '').trim();
    if (action === 'maintenance' && !reason) return false;
    setBusy(room.id);
    setError('');
    try {
      await api(dataPath('hotel.room', room.id, action), {
        method: 'POST', body: action === 'maintenance' ? { maintenance_reason: reason } : undefined,
      });
      if (action === 'maintenance') setMaintenanceReasons((current) => ({ ...current, [room.id]: '' }));
      await load(true);
      return true;
    } catch (err) {
      setError(t((err as { message?: string })?.message || (action === 'maintenance'
        ? 'Không thể chuyển phòng sang bảo trì.'
        : 'Không thể chuyển phòng sang trạng thái sẵn sàng.')));
      await load(true);
      return false;
    } finally { setBusy(''); }
  };

  const vacantRooms = [...rooms.values()].filter((room) => room.status === 'vacant');
  const submitMaintenance = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const room = rooms.get(maintenanceRoom);
    if (!room) return;
    const saved = await roomAction(room, 'maintenance', maintenanceReason);
    if (saved) { setMaintenanceRoom(''); setMaintenanceReason(''); }
  };

  return {
    items, rooms, totals, itemCount, offset, setOffset, hasMore, error, loading, busy,
    maintenanceReasons, setMaintenanceReasons, maintenanceRoom, setMaintenanceRoom,
    maintenanceReason, setMaintenanceReason, lastUpdated, load, roomAction,
    vacantRooms, submitMaintenance,
  };
}
