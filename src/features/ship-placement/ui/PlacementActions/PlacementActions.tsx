import type { FC } from 'react';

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
}) => (
  <div className="placement-screen__actions">
    <Button variant="secondary" size="small" onClick={onAutoPlace}>
      Авторасстановка
    </Button>
    <Button variant="secondary" size="small" onClick={onClear}>
      Очистить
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
