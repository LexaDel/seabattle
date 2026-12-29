import type { MessageKey } from '@/shared/i18n';
import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { Alert, Button, Typography } from '@/shared/ui';
import { useId, useState } from 'react';

import type { PresenceMode } from '../../model';

import { useSetPresenceModeMutation } from '../../api';
import { getFriendsErrorMessage, loadPresenceMode, savePresenceMode } from '../../model';

import './PresenceVisibilityPanel.scss';

export interface PresenceVisibilityPanelProps {
  userId: string;
}

export const PresenceVisibilityPanel: FC<PresenceVisibilityPanelProps> = ({ userId }) => {
  const t = useTranslation();
  const titleId = useId();
  const labelId = useId();
  const descriptionId = useId();
  const [mode, setMode] = useState<PresenceMode>(() => loadPresenceMode(userId));
  const [failedMode, setFailedMode] = useState<PresenceMode | null>(null);
  const [errorMessage, setErrorMessage] = useState<MessageKey | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const { mutateAsync, isPending } = useSetPresenceModeMutation();
  const isInvisible = mode === 'INVISIBLE';

  const applyMode = async (nextMode: PresenceMode, previousMode: PresenceMode) => {
    setMode(nextMode);
    setFailedMode(nextMode);
    setErrorMessage(null);
    setAnnouncement('');

    try {
      const response = await mutateAsync(nextMode);
      setMode(response.mode);
      savePresenceMode(userId, response.mode);
      setFailedMode(null);
      setAnnouncement(
        t(response.mode === 'INVISIBLE' ? 'friends.visibility.savedInvisible' : 'friends.visibility.savedAuto'),
      );
    } catch (error) {
      setMode(previousMode);
      setErrorMessage(getFriendsErrorMessage(error));
    }
  };

  const handleToggle = () => {
    if (isPending) {
      return;
    }

    const nextMode: PresenceMode = isInvisible ? 'AUTO' : 'INVISIBLE';
    void applyMode(nextMode, mode);
  };

  const handleRetry = () => {
    if (isPending || failedMode === null) {
      return;
    }

    void applyMode(failedMode, mode);
  };

  return (
    <section className="friends-visibility" aria-labelledby={titleId} aria-busy={isPending}>
      <Typography as="h2" variant="h3" id={titleId}>
        {t('friends.visibility.title')}
      </Typography>

      <div className="friends-visibility__row">
        <div className="friends-visibility__text">
          <Typography as="span" variant="body" weight="semibold" id={labelId}>
            {t('friends.visibility.offlineLabel')}
          </Typography>
          <Typography variant="small" color="secondary" id={descriptionId}>
            {t('friends.visibility.description')}
          </Typography>
        </div>

        <button
          type="button"
          role="switch"
          className="friends-visibility__switch"
          aria-checked={isInvisible}
          aria-labelledby={labelId}
          aria-describedby={descriptionId}
          disabled={isPending}
          onClick={handleToggle}
        >
          <span className="friends-visibility__switch-thumb" aria-hidden="true" />
        </button>
      </div>

      <Typography variant="small" color="secondary">
        {t(isInvisible ? 'friends.visibility.statusInvisible' : 'friends.visibility.statusAuto')}
      </Typography>

      {isPending && (
        <Typography variant="small" color="secondary" role="status">
          {t('friends.visibility.saving')}
        </Typography>
      )}

      <Typography as="p" variant="small" aria-live="polite" aria-atomic="true" className="friends-visibility__sr-only">
        {announcement}
      </Typography>

      {errorMessage !== null && (
        <Alert variant="error" className="friends-visibility__error">
          <Typography as="span" color="inherit">
            {t(errorMessage)}
          </Typography>
          <Button size="small" disabled={isPending} onClick={handleRetry}>
            {t('friends.retry')}
          </Button>
        </Alert>
      )}
    </section>
  );
};
