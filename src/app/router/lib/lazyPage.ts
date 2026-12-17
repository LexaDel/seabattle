import type { ComponentType, LazyExoticComponent } from 'react';

import { lazy } from 'react';

type LazyPageFactory<P> = () => Promise<{ default: ComponentType<P> }>;

export function lazyPage<P extends object>(factory: LazyPageFactory<P>): LazyExoticComponent<ComponentType<P>> {
  return lazy(factory);
}
