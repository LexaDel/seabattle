import type { FC, ReactNode } from 'react';

import clsx from 'clsx';

import type { TypographyVariant } from '../Typography';

import { Typography } from '../Typography';

import './ModalHeader.scss';

export interface ModalHeaderProps {
  title: ReactNode;
  id?: string;
  description?: ReactNode;
  descriptionId?: string;
  descriptionVariant?: TypographyVariant;
  className?: string;
}

export const ModalHeader: FC<ModalHeaderProps> = ({
  title,
  id,
  description,
  descriptionId,
  descriptionVariant = 'body',
  className,
}) => (
  <div className={clsx('ui-modal-header', className)}>
    <Typography as="h2" variant="h3" id={id} className="ui-modal-header__title">
      {title}
    </Typography>
    {description !== undefined && (
      <Typography
        as="p"
        variant={descriptionVariant}
        color="secondary"
        id={descriptionId}
        className="ui-modal-header__description"
      >
        {description}
      </Typography>
    )}
  </div>
);
