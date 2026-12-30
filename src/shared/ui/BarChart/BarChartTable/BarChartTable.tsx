import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useId, useState } from 'react';

import type { BarChartItem } from '../types';

import { Button } from '../../Button';
import { Typography } from '../../Typography';
import { VisuallyHidden } from '../../VisuallyHidden';

import './BarChartTable.scss';

export interface BarChartTableProps {
  items: BarChartItem[];
  caption: string;
  labelHeader?: string;
}

export const BarChartTable: FC<BarChartTableProps> = ({ items, caption, labelHeader }) => {
  const t = useTranslation();
  const tableId = useId();
  const [isTableOpen, setIsTableOpen] = useState(false);
  const labelColumnHeader = labelHeader ?? t('common.chart.label');

  const handleToggleTable = () => {
    setIsTableOpen((open) => !open);
  };

  if (items.length === 0) {
    return null;
  }

  const table = (
    <table id={tableId} className="ui-bar-chart__table">
      <caption>
        <Typography as="span" variant="small" color="secondary">
          {caption}
        </Typography>
      </caption>
      <thead>
        <tr>
          <th scope="col">
            <Typography as="span" variant="small" color="secondary">
              {labelColumnHeader}
            </Typography>
          </th>
          <th scope="col">
            <Typography as="span" variant="small" color="secondary">
              {t('common.chart.value')}
            </Typography>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.label}>
            <td>
              <Typography as="span" variant="body" color="inherit">
                {item.label}
              </Typography>
            </td>
            <td>
              <Typography as="span" variant="body" color="inherit">
                {item.title ?? item.value}
              </Typography>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="ui-bar-chart__table-block">
      <div className="ui-bar-chart__table-actions">
        <Button
          type="button"
          variant="ghost"
          size="small"
          aria-expanded={isTableOpen}
          aria-controls={tableId}
          onClick={handleToggleTable}
        >
          {t(isTableOpen ? 'common.chart.hideTable' : 'common.chart.showTable')}
        </Button>
      </div>
      {isTableOpen ? (
        <div className="ui-bar-chart__table-viewport" role="region" aria-label={caption} tabIndex={0}>
          {table}
        </div>
      ) : (
        <VisuallyHidden as="div">{table}</VisuallyHidden>
      )}
    </div>
  );
};
