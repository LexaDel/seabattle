import { APP_PATHS } from '../config/paths';

const ROUTE_PATHS = Object.values(APP_PATHS).filter((path) => path !== APP_PATHS.home);

function getRoutePrefix(): string {
  const normalizedPath = window.location.pathname.replace(/\/+$/, '');
  const routePath = ROUTE_PATHS.find((path) => normalizedPath.endsWith(path));

  return routePath === undefined ? '' : normalizedPath.slice(0, -routePath.length);
}

function getScriptBasePath(): string {
  const script = document.querySelector<HTMLScriptElement>('script[src$="seabattle.min.js"]');
  const scriptSrc = script?.getAttribute('src');

  if (script === null || scriptSrc === null || scriptSrc === undefined) {
    return '';
  }

  const scriptPathname = new URL(scriptSrc, window.location.href).pathname;
  const basePath = scriptPathname.slice(0, scriptPathname.lastIndexOf('/'));

  return basePath === '/' ? '' : basePath;
}

export function getRouterBasename(): string {
  return getRoutePrefix() || getScriptBasePath();
}
