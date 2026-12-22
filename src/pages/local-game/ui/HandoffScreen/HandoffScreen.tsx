import type { FC, ReactNode } from 'react';

import { Button, Card, Typography } from '@/shared/ui';
import clsx from 'clsx';

import './HandoffScreen.scss';

export interface HandoffProgressItem {
  label: string;
  done: boolean;
}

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
              <div
                key={item.label}
                className={clsx('handoff__progress-item', item.done && 'handoff__progress-item--done')}
              >
                <span className="handoff__progress-icon" aria-hidden="true">
                  {item.done ? '✓' : '○'}
                </span>
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        ) : null}
        <Button variant="primary" size="large" block onClick={onConfirm} disabled={confirmDisabled}>
          {confirmLabel}
        </Button>
      </Card>
    </div>
  );
};
