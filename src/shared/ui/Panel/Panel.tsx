import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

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
        {title !== undefined && <h2 className="ui-panel__title">{title}</h2>}
        {hint !== undefined && <p className="ui-panel__hint">{hint}</p>}
      </div>
    )}
    {children}
  </section>
);
