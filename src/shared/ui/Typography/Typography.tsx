import type { ElementType, FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';
import { createElement } from 'react';

import './Typography.scss';

export type TypographyVariant = 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption' | 'mono' | 'code';
export type TypographyColor = 'primary' | 'secondary' | 'muted' | 'inherit';
export type TypographyWeight = 'regular' | 'medium' | 'semibold' | 'bold';

export interface TypographyProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  variant?: TypographyVariant;
  color?: TypographyColor;
  weight?: TypographyWeight;
  children?: ReactNode;
}

export const Typography: FC<TypographyProps> = ({
  as = 'p',
  variant = 'body',
  color,
  weight,
  className,
  children,
  ...props
}) =>
  createElement(
    as,
    {
      ...props,
      className: clsx(
        'ui-typography',
        `ui-typography--${variant}`,
        color !== undefined && `ui-typography--color-${color}`,
        weight !== undefined && `ui-typography--weight-${weight}`,
        className,
      ),
    },
    children,
  );
