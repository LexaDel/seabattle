import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Button } from '@/shared/ui';

import './PlacementActions.scss';

type PlacementActionsProps = {
  confirmLabel: string;
  confirmPendingLabel: string;
  confirmDisabledTitle?: string;
  isConfirmDisabled: boolean;
  isConfirmPending: boolean;
  onAutoPlace: () => void;
  onClear: () => void;
  onConfirm: () => void;
};

export const PlacementActions: FC<PlacementActionsProps> = ({
  confirmLabel,
  confirmPendingLabel,
  confirmDisabledTitle,
  isConfirmDisabled,
  isConfirmPending,
  onAutoPlace,
  onClear,
  onConfirm,
}) => {
  const t = useTranslation();

  return (
    <div className="placement-screen__actions">
      <Button variant="secondary" size="small" onClick={onAutoPlace}>
        {t('game.placement.auto')}
      </Button>
      <Button variant="secondary" size="small" onClick={onClear}>
        {t('game.placement.clear')}
      </Button>
      <Button
        size="large"
        onClick={onConfirm}
        disabled={isConfirmDisabled || isConfirmPending}
        aria-busy={isConfirmPending}
        title={isConfirmDisabled ? confirmDisabledTitle : undefined}
      >
        {isConfirmPending ? confirmPendingLabel : confirmLabel}
      </Button>
    </div>
  );
};
