import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const ChevronDownIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <polyline points="6 9 12 15 18 9" />
  </BaseIcon>
);
