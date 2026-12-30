import type { FC, HTMLAttributes, ReactNode } from 'react';

import clsx from 'clsx';

import './TableHeader.scss';

export type TableHeaderLayout = 'table' | 'grid';
export type TableHeaderAlign = 'left' | 'center' | 'right';

export interface TableHeaderColumn {
  key: string;
  label: ReactNode;
  align?: TableHeaderAlign;
  hideOnMobile?: boolean;
  className?: string;
}

export interface TableHeaderProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  columns: readonly TableHeaderColumn[];
  layout?: TableHeaderLayout;
}

function getHeaderCellClass(column: TableHeaderColumn): string {
  return clsx(
    'ui-table-header__cell',
    column.align && column.align !== 'left' && `ui-table-header__cell--align-${column.align}`,
    column.hideOnMobile && 'ui-table-header__cell--hide-mobile',
    column.className,
  );
}

export const TableHeader: FC<TableHeaderProps> = ({ columns, layout = 'table', className, ...props }) => {
  if (layout === 'grid') {
    return (
      <div {...props} className={clsx('ui-table-header', 'ui-table-header--grid', className)} aria-hidden="true">
        {columns.map((column) => (
          <div key={column.key} className={getHeaderCellClass(column)}>
            {column.label}
          </div>
        ))}
      </div>
    );
  }

  return (
    <thead {...props} className={clsx('ui-table-header', className)}>
      <tr>
        {columns.map((column) => (
          <th key={column.key} scope="col" className={getHeaderCellClass(column)}>
            {column.label}
          </th>
        ))}
      </tr>
    </thead>
  );
};
