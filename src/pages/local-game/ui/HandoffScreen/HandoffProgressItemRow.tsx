import type { FC } from 'react';

import { Typography } from '@/shared/ui';
import clsx from 'clsx';

export interface HandoffProgressItem {
  label: string;
  done: boolean;
}

interface HandoffProgressItemRowProps {
  item: HandoffProgressItem;
}

export const HandoffProgressItemRow: FC<HandoffProgressItemRowProps> = ({ item }) => {
  return (
    <div className={clsx('handoff__progress-item', item.done && 'handoff__progress-item--done')}>
      <span className="handoff__progress-icon" aria-hidden="true">
        {item.done ? '✓' : '○'}
      </span>
      <Typography as="span" variant="body" color={item.done ? 'primary' : 'secondary'}>
        {item.label}
      </Typography>
    </div>
  );
};
