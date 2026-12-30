import type { FC } from 'react';

import { useTranslation } from '@/shared/i18n';
import { useId, useState } from 'react';

import type { WinRateRingLegendItem } from '../WinRateRing';

import { Button } from '../../Button';
import { Typography } from '../../Typography';
import { VisuallyHidden } from '../../VisuallyHidden';

import './WinRateRingTable.scss';

export interface WinRateRingTableProps {
  label: string;
  displayValue: string;
  legend: WinRateRingLegendItem[];
}

export const WinRateRingTable: FC<WinRateRingTableProps> = ({ label, displayValue, legend }) => {
  const t = useTranslation();
  const tableId = useId();
  const [isTableOpen, setIsTableOpen] = useState(false);

  const handleToggleTable = () => {
    setIsTableOpen((open) => !open);
  };

  const table = (
    <table id={tableId} className="ui-win-rate-ring__table">
      <caption>
        <Typography as="span" variant="small" color="secondary">
          {label}
        </Typography>
      </caption>
      <tbody>
        <tr>
          <th scope="row">
            <Typography as="span" variant="small" color="secondary">
              {label}
            </Typography>
          </th>
          <td>
            <Typography as="span" variant="body" color="inherit">
              {displayValue}
            </Typography>
          </td>
        </tr>
        {legend.map((item, index) => (
          <tr key={index}>
            <th scope="row">
              <Typography as="span" variant="small" color="secondary">
                {item.label}
              </Typography>
            </th>
            <td>
              <Typography as="span" variant="body" color="inherit">
                {item.valueText ?? item.label}
              </Typography>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <div className="ui-win-rate-ring__table-block">
      <div className="ui-win-rate-ring__table-actions">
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
        <div className="ui-win-rate-ring__table-viewport" role="region" aria-label={label} tabIndex={0}>
          {table}
        </div>
      ) : (
        <VisuallyHidden as="div">{table}</VisuallyHidden>
      )}
    </div>
  );
};
