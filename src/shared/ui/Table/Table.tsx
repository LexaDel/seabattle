import type { HTMLAttributes, ReactNode, Ref } from 'react';

import clsx from 'clsx';
import { forwardRef, useCallback, useEffect, useRef } from 'react';

import './Table.scss';

export interface TableProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  children: ReactNode;
  label: string;
  footer?: ReactNode;
  maxHeight?: string | number;
  resetScrollKey?: string | number;
}

function assignRef(ref: Ref<HTMLDivElement> | undefined, node: HTMLDivElement | null): void {
  if (typeof ref === 'function') {
    ref(node);
  } else if (ref !== null && ref !== undefined) {
    ref.current = node;
  }
}

export const Table = forwardRef<HTMLDivElement, TableProps>(
  ({ children, label, footer, maxHeight, resetScrollKey, className, style, ...props }, forwardedRef) => {
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const prevResetKeyRef = useRef(resetScrollKey);

    const setViewportNode = useCallback(
      (node: HTMLDivElement | null) => {
        viewportRef.current = node;
        assignRef(forwardedRef, node);
      },
      [forwardedRef],
    );

    useEffect(() => {
      if (prevResetKeyRef.current !== resetScrollKey) {
        prevResetKeyRef.current = resetScrollKey;
        const node = viewportRef.current;
        if (node !== null) {
          node.scrollTop = 0;
          node.scrollLeft = 0;
        }
      }
    });

    const viewportStyle = maxHeight !== undefined ? { maxHeight } : undefined;

    return (
      <div {...props} className={clsx('ui-table', className)} style={style}>
        <div
          ref={setViewportNode}
          className="ui-table__viewport"
          role="region"
          aria-label={label}
          tabIndex={0}
          style={viewportStyle}
        >
          {children}
        </div>
        {footer !== undefined && <div className="ui-table__footer">{footer}</div>}
      </div>
    );
  },
);

Table.displayName = 'Table';
