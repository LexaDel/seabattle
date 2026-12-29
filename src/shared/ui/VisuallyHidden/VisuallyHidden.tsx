import type { ElementType, FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';
import { createElement } from 'react';

import './VisuallyHidden.scss';

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLElement> {
  as?: ElementType;
  children?: ReactNode;
}

export const VisuallyHidden: FC<VisuallyHiddenProps> = ({ as = 'span', className, children, ...props }) =>
  createElement(as, { ...props, className: clsx('ui-visually-hidden', className) }, children);
