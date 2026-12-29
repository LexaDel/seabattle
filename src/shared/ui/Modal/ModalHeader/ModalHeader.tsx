import type { FC, ReactNode } from 'react';

import clsx from 'clsx';

import type { TypographyVariant } from '../../Typography';

import { Typography } from '../../Typography';

import './ModalHeader.scss';

export interface ModalHeaderProps {
  title: ReactNode;
  id?: string;
  titleVariant?: TypographyVariant;
  hasCloseButton?: boolean;
  description?: ReactNode;
  descriptionId?: string;
  descriptionVariant?: TypographyVariant;
  className?: string;
}

export const ModalHeader: FC<ModalHeaderProps> = ({
  title,
  id,
  titleVariant = 'h3',
  hasCloseButton = false,
  description,
  descriptionId,
  descriptionVariant = 'body',
  className,
}) => (
  <div className={clsx('ui-modal-header', hasCloseButton && 'ui-modal-header--with-close', className)}>
    <Typography as="h2" variant={titleVariant} id={id} className="ui-modal-header__title">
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
