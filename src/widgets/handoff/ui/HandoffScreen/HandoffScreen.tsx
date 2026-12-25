import type { FC, ReactNode } from 'react';

import { useTranslation } from '@/shared/i18n';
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
  timer?: ReactNode;
  confirmLabel?: string;
  onConfirm?: () => void;
  confirmDisabled?: boolean;
  secondaryAction?: ReactNode;
}

export const HandoffScreen: FC<HandoffScreenProps> = ({
  icon = '🔄',
  title,
  description,
  progressItems,
  timer,
  confirmLabel,
  onConfirm,
  confirmDisabled = false,
  secondaryAction,
}) => {
  const t = useTranslation();
  const hasConfirm = confirmLabel !== undefined && onConfirm !== undefined;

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
        {timer !== undefined && <div className="handoff__timer">{timer}</div>}
        {progressItems && progressItems.length > 0 ? (
          <div className="handoff__progress" aria-label={t('game.handoff.progressAria')}>
            {progressItems.map((item) => (
              <HandoffProgressItemRow key={item.label} item={item} />
            ))}
          </div>
        ) : null}
        {hasConfirm && (
          <Button variant="primary" size="large" block onClick={onConfirm} disabled={confirmDisabled} autoFocus>
            {confirmLabel}
          </Button>
        )}
        {secondaryAction !== undefined && <div className="handoff__secondary-action">{secondaryAction}</div>}
      </Card>
    </div>
  );
};
