import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const ChevronRightIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <polyline points="9 18 15 12 9 6" />
  </BaseIcon>
);
