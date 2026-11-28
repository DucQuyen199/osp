import type { KeyboardEvent } from 'react';

export const selectableTableRowProps = {
  tabIndex: 0,
  'data-selectable-row': '',
  onKeyDown(event: KeyboardEvent<HTMLTableRowElement>): void {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.currentTarget.click();
  },
};
