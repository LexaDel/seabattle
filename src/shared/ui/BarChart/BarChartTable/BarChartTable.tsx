import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';

import type { BarChartItem } from '../types';

import { Typography } from '../../Typography';
import { VisuallyHidden } from '../../VisuallyHidden';

import './BarChartTable.scss';

export interface BarChartTableProps {
  items: BarChartItem[];
  caption: string;
}

export const BarChartTable: FC<BarChartTableProps> = ({ items, caption }) => {
  const t = useTranslation();

  return (
    <VisuallyHidden as="div">
      <table className="ui-bar-chart__table">
        <caption>
          <Typography as="span" variant="small" color="secondary">
            {caption}
          </Typography>
        </caption>
        <thead>
          <tr>
            <th>
              <Typography as="span" variant="small" color="secondary">
                {t('common.chart.label')}
              </Typography>
            </th>
            <th>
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
    </VisuallyHidden>
  );
};
