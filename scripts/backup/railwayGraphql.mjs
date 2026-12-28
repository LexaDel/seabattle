// Railway GraphQL transport + gateway for backup runner (zero npm dependencies, Node 24 fetch).
import { spawnSync } from 'node:child_process';

export function enumVal(name) {
  return { __gqlEnum: String(name) };
}

export function gql(value) {
  if (value !== null && typeof value === 'object' && typeof value.__gqlEnum === 'string') return value.__gqlEnum;
  if (value === null) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return '[' + value.map(gql).join(', ') + ']';
  if (typeof value === 'object') {
    const entries = Object.entries(value).filter(([, v]) => v !== undefined);
    return '{' + entries.map(([k, v]) => `${k}: ${gql(v)}`).join(', ') + '}';
  }
  throw new Error('Unsupported GraphQL value type: ' + typeof value);
}

function sanitize(text, secrets = []) {
  let s = String(text || '');
  for (const secret of secrets) {
    if (secret) s = s.split(secret).join('***');
  }
  s = s.replace(/postgres(ql)?:\/\/[^\s"']+/gi, '[db-url-hidden]');
  return s.slice(0, 1000);
}

/**
 * HTTP transport to Railway public GraphQL API (used in GitHub Actions with RAILWAY_TOKEN).
 * Supports both account tokens (`Authorization: Bearer`) and project tokens (`Project-Access-Token`).
 */
export function createHttpTransport({ token, fetchImpl = globalThis.fetch, endpoints }) {
  if (!token) throw new Error('RAILWAY_TOKEN is required for HTTP transport');
  const urls = endpoints || ['https://backboard.railway.com/graphql/v2', 'https://backboard.railway.app/graphql/v2'];
  let authMode = 'bearer'; // or 'project'

  async function sendWithMode(url, query, mode) {
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (mode === 'project') headers['Project-Access-Token'] = token;
    else headers.Authorization = `Bearer ${token}`;
    const res = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify({ query }) });
    const text = await res.text();
    let body = null;
    try {
      body = JSON.parse(text);
    } catch {
      // non-json
    }
    const looksAuthError =
      res.status === 401 ||
      res.status === 403 ||
      (body && Array.isArray(body.errors) && body.errors.some((e) => /auth|forbidden|token/i.test(String(e.message))));
    return { status: res.status, body, text, looksAuthError };
  }

  return async function transport(query, label = 'graphql') {
    let lastErr = null;
    for (let i = 0; i < urls.length; i += 1) {
      const url = urls[i];
      let r;
      try {
        r = await sendWithMode(url, query, authMode);
        if (r.looksAuthError && (i === 0 || authMode === 'bearer')) {
          const altMode = authMode === 'bearer' ? 'project' : 'bearer';
          const r2 = await sendWithMode(url, query, altMode);
          if (r2.status === 200 && r2.body && !r2.body.errors) {
            authMode = altMode;
            r = r2;
          }
        }
      } catch (err) {
        lastErr = new Error(`Railway HTTP request failed (${label}): ${sanitize(err.message, [token])}`);
        continue;
      }
      if (r.status === 200 && r.body && !r.body.errors && r.body.data !== undefined) return r.body.data;
      lastErr = new Error(
        `Railway GraphQL error (${label}) HTTP ${r.status}: ${sanitize(r.body ? JSON.stringify(r.body.errors || r.body) : r.text, [token])}`,
      );
      // Only retry next endpoint for network/endpoint-level errors, not application errors
      if (r.status !== 200 && r.status !== 400) continue;
      throw lastErr;
    }
    throw lastErr || new Error('Railway transport failed');
  };
}

/**
 * Local CLI transport via `railway api` (operator machine already authenticated with Railway CLI; token never read by script).
 */
export function createCliTransport({ cliPath = 'railway', spawnImpl = spawnSync } = {}) {
  return function transport(query, label = 'graphql') {
    const r = spawnImpl(cliPath, ['api', query], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 });
    if (r.error || r.status !== 0) {
      throw new Error(
        `railway api failed (${label}, exit ${r.status}): ${String(r.stderr || r.error?.message || '').slice(0, 400)}`,
      );
    }
    let j;
    try {
      j = JSON.parse(r.stdout);
    } catch {
      throw new Error(`railway api non-JSON stdout (${label}): ${String(r.stdout).slice(0, 300)}`);
    }
    if (j.errors && j.errors.length) {
      throw new Error(`Railway GraphQL errors (${label}): ${j.errors.map((e) => e.message).join(' | ')}`);
    }
    return j.data;
  };
}

/**
 * High-level Railway gateway used by backupRunner. Never prints secret values.
 */
export function createRailwayGateway({ transport, sleepImpl }) {
  const sleep = sleepImpl || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const call = (query, label) => Promise.resolve(transport(query, label));

  return {
    async listProjectServices(projectId) {
      const d = await call(
        `query { project(id: ${gql(projectId)}) { services { edges { node { id name deletedAt } } } } }`,
        'project-services',
      );
      return d.project.services.edges.map((e) => e.node).filter((s) => !s.deletedAt);
    },

    async createRepoService({ projectId, environmentId, name, repo, branch }) {
      const d = await call(
        `mutation { serviceCreate(input: ${gql({
          projectId,
          environmentId,
          name,
          branch,
          source: { repo },
        })}) { id name } }`,
        'service-create',
      );
      return d.serviceCreate;
    },

    async getInstance(serviceId, environmentId) {
      const d = await call(
        `query { serviceInstance(serviceId: ${gql(serviceId)}, environmentId: ${gql(environmentId)}) { builder dockerfilePath startCommand healthcheckPath restartPolicyType numReplicas } }`,
        'service-instance',
      );
      return d.serviceInstance;
    },

    async getServiceDatabaseUrl(projectId, environmentId, serviceId) {
      const d = await call(
        `query { variables(projectId: ${gql(projectId)}, environmentId: ${gql(environmentId)}, serviceId: ${gql(serviceId)}, unrendered: false) }`,
        'variables-read',
      );
      const v = d.variables && d.variables.DATABASE_URL;
      if (!v) throw new Error('DATABASE_URL not found on service ' + serviceId);
      return v;
    },

    async upsertVariables({ projectId, environmentId, serviceId, variables }) {
      const d = await call(
        `mutation { variableCollectionUpsert(input: ${gql({
          projectId,
          environmentId,
          serviceId,
          skipDeploys: true,
          variables,
        })}) }`,
        'variables-upsert',
      );
      if (d.variableCollectionUpsert !== true) throw new Error('variableCollectionUpsert returned non-true');
    },

    async hasVariable({ projectId, environmentId, serviceId, name }) {
      const d = await call(
        `query { variables(projectId: ${gql(projectId)}, environmentId: ${gql(environmentId)}, serviceId: ${gql(serviceId)}) }`,
        'variables-has',
      );
      const map = d.variables || {};
      return Object.prototype.hasOwnProperty.call(map, name);
    },

    async deleteVariable({ projectId, environmentId, serviceId, name }) {
      const d = await call(
        `mutation { variableDelete(input: ${gql({ projectId, environmentId, serviceId, name })}) }`,
        'variable-delete',
      );
      if (d.variableDelete !== true) throw new Error('variableDelete returned non-true for ' + name);
    },

    async updateInstance({ serviceId, environmentId, input }) {
      const d = await call(
        `mutation { serviceInstanceUpdate(serviceId: ${gql(serviceId)}, environmentId: ${gql(environmentId)}, input: ${gql(input)}) }`,
        'instance-update',
      );
      if (d.serviceInstanceUpdate !== true) throw new Error('serviceInstanceUpdate returned non-true');
    },

    async stopDeployment(deploymentId) {
      await call(`mutation { deploymentStop(id: ${gql(deploymentId)}) }`, 'deployment-stop');
    },

    async listDeployments(serviceId, environmentId, first = 20) {
      const d = await call(
        `query { deployments(first: ${Number(first)}, input: { serviceId: ${gql(serviceId)}, environmentId: ${gql(environmentId)} }) { edges { node { id status createdAt } } } }`,
        'deployments-list',
      );
      const list = d.deployments.edges.map((e) => e.node);
      list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
      return list;
    },

    async deployCommit({ serviceId, environmentId, commitSha }) {
      const d = await call(
        `mutation { serviceInstanceDeployV2(serviceId: ${gql(serviceId)}, environmentId: ${gql(environmentId)}, commitSha: ${gql(commitSha)}) }`,
        'deploy-v2',
      );
      if (!d.serviceInstanceDeployV2) throw new Error('serviceInstanceDeployV2 did not return deployment ID');
      return d.serviceInstanceDeployV2;
    },

    async getDeploymentStatus(deploymentId) {
      const d = await call(`query { deployment(id: ${gql(deploymentId)}) { status } }`, 'deployment-status');
      return d.deployment ? d.deployment.status : 'UNKNOWN';
    },

    async getLogMessages(deploymentId, startIso) {
      let cursor = startIso;
      const seen = new Set();
      const all = [];
      for (let page = 0; page < 100; page += 1) {
        const q = `query { deploymentLogs(deploymentId: ${gql(deploymentId)}, limit: 1000, startDate: ${gql(cursor)}) { timestamp message } }`;
        const d = await call(q, 'deployment-logs');
        const logs = (d && d.deploymentLogs) || [];
        for (const entry of logs) {
          const key = `${entry.timestamp}\u0000${entry.message}`;
          if (!seen.has(key)) {
            seen.add(key);
            all.push({ timestamp: entry.timestamp, message: String(entry.message) });
          }
        }
        if (logs.length < 1000) break;
        const lastTs = logs[logs.length - 1].timestamp;
        cursor = new Date(new Date(lastTs).getTime() + 1).toISOString();
      }
      all.sort((a, b) => (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0));
      return all.map((x) => x.message);
    },

    sleep,
  };
}
