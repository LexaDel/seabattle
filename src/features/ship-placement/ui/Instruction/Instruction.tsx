import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useBreakpoint } from '@/shared/lib';
import { IconButton, Typography } from '@/shared/ui';
import { useState } from 'react';

export const Instruction: FC = () => {
  const [isHintOpen, setIsHintOpen] = useState(false);
  const { isDesktop } = useBreakpoint();
  const t = useTranslation();
  const handleToggleHint = () => {
    setIsHintOpen((v) => !v);
  };

  return (
    <>
      <div className="placement-screen__tray-header">
        <Typography as="h3" variant="body" weight="semibold" className="placement-screen__tray-title">
          {t('game.placement.trayTitle')}
        </Typography>
        <IconButton
          className="placement-screen__hint-toggle"
          aria-label={isHintOpen ? t('game.placement.hint.hide') : t('game.placement.hint.show')}
          aria-expanded={isHintOpen}
          aria-controls="placement-hint"
          onClick={handleToggleHint}
        >
          i
        </IconButton>
      </div>
      <Typography
        as="p"
        id="placement-hint"
        variant="small"
        color="secondary"
        className={
          isHintOpen ? 'placement-screen__tray-hint' : 'placement-screen__tray-hint placement-screen__tray-hint--hidden'
        }
      >
        {isDesktop ? t('game.placement.hint.desktop') : t('game.placement.hint.mobile')}
      </Typography>
    </>
  );
};
