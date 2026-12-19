import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import { Typography } from '../Typography';

import './Panel.scss';

export interface PanelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
}

export const Panel: FC<PanelProps> = ({ title, hint, className, children, ...props }) => (
  <section {...props} className={clsx('ui-panel', className)}>
    {(title !== undefined || hint !== undefined) && (
      <div className="ui-panel__header">
        {title !== undefined && (
          <Typography as="h2" variant="h3" className="ui-panel__title">
            {title}
          </Typography>
        )}
        {hint !== undefined && (
          <Typography variant="caption" className="ui-panel__hint">
            {hint}
          </Typography>
        )}
      </div>
    )}
    {children}
  </section>
);
