import { useState, type Dispatch, type SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import restaurantEnglish from '../restaurant.en.ts';
import type { KitchenTicketItem } from './useRestaurantKitchenBoardData.ts';

const t = (text: string): string => uiTextWith(text, restaurantEnglish);

export interface UseRestaurantKitchenBoardWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
}

export function useRestaurantKitchenBoardWorkflow({ load, setError }: UseRestaurantKitchenBoardWorkflowParams) {
  const [busy, setBusy] = useState('');

  const transition = async (ticket: KitchenTicketItem, action: 'preparing' | 'ready'): Promise<void> => {
    const key = `${ticket.id}:${action}`;
    setBusy(key);
    setError('');
    try {
      await api(dataPath('restaurant.kitchen_ticket', ticket.id, action), { method: 'POST' });
      await load(true);
    } catch (reason) {
      setError((reason as { message?: string })?.message || t('Không cập nhật được trạng thái phiếu bếp.'));
      await load(true);
    } finally {
      setBusy('');
    }
  };

  return { busy, transition };
}
