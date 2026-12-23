import type { FC, ReactNode } from 'react';

import { Button, Card, Typography } from '@/shared/ui';

import type { HandoffProgressItem } from '../HandoffProgressItemRow';

import { HandoffProgressItemRow } from '../HandoffProgressItemRow';

import './HandoffScreen.scss';

export type { HandoffProgressItem };

export interface HandoffScreenProps {
  icon?: string;
  title: string;
  description: ReactNode;
  progressItems?: HandoffProgressItem[];
  confirmLabel: string;
  onConfirm: () => void;
  confirmDisabled?: boolean;
}

export const HandoffScreen: FC<HandoffScreenProps> = ({
  icon = '🔄',
  title,
  description,
  progressItems,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
}) => {
  return (
    <div className="handoff">
      <Card className="handoff__card">
        <div className="handoff__icon" aria-hidden="true">
          {icon}
        </div>
        <Typography as="h2" variant="h2" className="handoff__title">
          {title}
        </Typography>
        <Typography as="p" variant="body" color="secondary" className="handoff__text">
          {description}
        </Typography>
        {progressItems && progressItems.length > 0 ? (
          <div className="handoff__progress" aria-label="Прогресс подготовки">
            {progressItems.map((item) => (
              <HandoffProgressItemRow key={item.label} item={item} />
            ))}
          </div>
        ) : null}
        <Button variant="primary" size="large" block onClick={onConfirm} disabled={confirmDisabled} autoFocus>
          {confirmLabel}
        </Button>
      </Card>
    </div>
  );
};
