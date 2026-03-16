/* eslint-disable import/no-unresolved */
import { Queue } from 'https://da.live/nx/public/utils/tree.js';

const AEM_ORIGIN = 'https://admin.hlx.page';
const DA_ORIGIN = 'https://admin.da.live';
const LANG_CONF = '/.da/translate.json';

function joinPath(...segments) {
  return segments.join('/').replace(/\/{2,}/g, '/');
}

export const [setContext, getContext] = (() => {
  let ctx;
  return [
    (supplied) => {
      ctx = (() => {
        const {
          org, repo: site, path, token,
        } = supplied;
        return {
          org, site, path, token,
        };
      })();
      return ctx;
    },
    () => ctx,
  ];
})();

export async function fetchDAPage(org, path) {
  const { token, site } = getContext();
  const opts = { method: 'HEAD', headers: { Authorization: `Bearer ${token}` } };
  const resp = await fetch(`${DA_ORIGIN}/source/${org}/${site}${path}.html`, opts);
  if (resp.status !== 200) return { exists: false };

  const headerVal = resp.headers.get('last-modified');
  return {
    exists: true,
    lastModified: headerVal ? new Date(headerVal).getTime() : null,
  };
}

async function fetchAEMStatus(org, aemPath) {
  const { token, site } = getContext();
  const opts = { headers: { Authorization: `Bearer ${token}` } };
  const statusUrl = `${AEM_ORIGIN}/status/${org}/${site}/main${aemPath}`;
  try {
    const res = await fetch(statusUrl, opts);
    if (!res.ok) { throw new Error(res.status); }
    const data = await res.json();
    return { preview: data.preview, live: data.live };
  } catch {
    return null;
  }
}

export async function getLangs(path) {
  const { org, site, token } = getContext();
  const opts = { headers: { Authorization: `Bearer ${token}` } };

  const params = new URLSearchParams(window.location.search);
  const globalConfig = params.get('global');
  const configSource = globalConfig || `/${org}/${site}`;
  const resp = await fetch(`${DA_ORIGIN}/source${configSource}${LANG_CONF}`, opts);
  if (!resp.ok) return { message: { text: 'There was an error fetching languages.', type: 'error' } };
  const sheet = await resp.json();
  const { data: langData } = sheet.languages;
  const { data: configData } = sheet.config;
  const firstSegment = path.split('/')[1];
  const matchedLang = langData.find((row) => row.code === firstSegment);
  const pagePath = matchedLang ? path.slice(firstSegment.length + 1) : path;
  const langs = langData.map((row) => ({
    name: row.name,
    code: row.code,
    location: row.location,
    pagePath: joinPath(row.location, pagePath),
    locales: row.locales.split(',').map((locale) => locale.trim()),
    status: false,
  }));

  const sourceLang = configData.find((item) => item.key === 'source.language')?.value ?? langs[0].name;

  return { langs, config: { sourceLang, pagePath, site } };
}

export async function populatePageData(langs, config) {
  const { org, site } = getContext();
  const fullPath = (pagePath) => `/${org}/${site}${pagePath}`;

  const updatedLangs = await Promise.all(langs.map(async (lang) => {
    const { exists, lastModified } = await fetchDAPage(org, lang.pagePath);
    const aemStatus = exists
      ? await fetchAEMStatus(org, lang.pagePath)
      : null;

    const localeLangs = await Promise.all(lang.locales.map(async (localeLang) => {
      const localePath = joinPath(localeLang, config.pagePath);
      const localeDA = await fetchDAPage(org, localePath);
      const localeAemStatus = localeDA.exists
        ? await fetchAEMStatus(org, localePath)
        : null;

      return {
        name: localeLang,
        path: localePath,
        newFullPath: fullPath(localePath),
        status: true,
        exists: localeDA.exists,
        lastModified: localeDA.lastModified,
        aemStatus: localeAemStatus,
      };
    }));

    lang.locales = localeLangs;

    return {
      ...lang,
      newFullPath: fullPath(lang.pagePath),
      status: true,
      exists,
      lastModified,
      aemStatus,
    };
  }));

  // Find the source language and mark isSynced on all others
  const sourceLang = updatedLangs.find((l) => l.name === config.sourceLang)
    || updatedLangs[0];
  const sourceTime = sourceLang?.lastModified;
  sourceLang.isSource = true;

  updatedLangs.forEach((lang) => {
    if (lang !== sourceLang && lang.exists && sourceTime) {
      lang.isSynced = lang.lastModified >= sourceTime;
    }
    lang.locales.forEach((locale) => {
      if (locale.exists && sourceTime) {
        locale.isSynced = locale.lastModified >= sourceTime;
      }
    });
  });

  return { langs: updatedLangs, config: { ...config, sourceLang } };
}

export async function copyPage(sourcePath, destPath) {
  const { token } = getContext();
  const body = new FormData();
  body.append('destination', `${destPath}.html`);
  const opts = { method: 'POST', body, headers: { Authorization: `Bearer ${token}` } };
  await fetch(`${DA_ORIGIN}/copy${sourcePath}.html`, opts);
}

export async function publishPages(pages) {
  const { token } = getContext();
  const opts = { method: 'POST', headers: { Authorization: `Bearer ${token}` } };

  const publish = async (url) => {
    let resp = await fetch(`${AEM_ORIGIN}/preview${url.path}`, opts);
    if (resp.status === 200) {
      resp = await fetch(`${AEM_ORIGIN}/live${url.path}`, opts);
    }
    url.status = resp.status;
    url.resp = await resp.json();
  };

  const queue = new Queue(publish, 5);

  return new Promise((resolve) => {
    const throttle = setInterval(() => {
      const nextUrl = pages.find((url) => !url.inProgress);
      if (nextUrl) {
        nextUrl.inProgress = true;
        queue.push(nextUrl);
      } else {
        const finished = pages.every((url) => url.status);
        if (finished) {
          clearInterval(throttle);
          resolve(pages);
        }
      }
    }, 250);
  });
}
