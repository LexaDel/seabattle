import type { FC, SVGProps } from 'react';

import { BaseIcon } from './BaseIcon';

export const LayersIcon: FC<SVGProps<SVGSVGElement>> = (props) => (
  <BaseIcon {...props}>
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </BaseIcon>
);
