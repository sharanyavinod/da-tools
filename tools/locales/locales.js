/* eslint-disable no-underscore-dangle */
/* eslint-disable import/no-unresolved */
import { html, LitElement } from 'da-lit';
import DA_SDK from 'https://da.live/nx/utils/sdk.js';
import getStyle from 'https://da.live/nx/public/utils/styles.js';
import {
  setContext,
  getLangs,
  populatePageData,
  copyPage,
  publishPages,
} from './index.js';
import './locales-visual.js';

// Styles
const sl = await getStyle('https://da.live/nx/public/sl/styles.css');
const styles = await getStyle(import.meta.url);

function buildTreeData(langs, config) {
  const { sourceLang } = config;
  const source = { label: sourceLang.name, page: sourceLang };

  const nodes = langs
    .filter((l) => l !== sourceLang)
    .map((lang) => {
      const node = { label: lang.name, page: lang };
      const locales = lang.locales?.filter((loc) => loc.name);
      if (locales?.length) {
        node.children = locales.map((locale) => ({
          label: locale.name,
          page: locale,
        }));
      }
      return node;
    });

  return { source, nodes };
}

//   // findInLang(langs) {
//   //   return langs.find((item) => this.path.startsWith(`${item.location}/`));
//   // }

//   // flattenLocaleLangs() {
//   //   return this._locales.reduce((acc, locale) => {
//   //     acc.push(...locale.langs);
//   //     return acc;
//   //   }, []);
//   // }
//   getPage(lang) {
//     const found = this.findCurrentLang();
//     if (!found) return;

//     const copyFromLocation = found.globalLocation || found.location;
//     const copyFromPath = this.path.replace(found.location, copyFromLocation);
//     const newPath = this.path.replace(found.location, lang.location);
//     const newFullPath = `/${this.org}/${lang.site}${newPath}`;
//     const newAEMFullPath = `/${this.org}/${lang.site}/main${newPath}`;

//     // eslint-disable-next-line consistent-return
//     return {
//       ...lang,
//       currentPath: copyFromPath,
//       newFullPath,
//       newPath,
//       newAEMFullPath,
//     };
//   }

//   // async handlePublishAll(items) {
//   //   this._message = { text: 'Publishing ...' };
//   //   const publishLangs = items[0].langs
//   //     ? this.flattenLocaleLangs(items)
//   //     : items;
//   //   const pageList = publishLangs
//   //     .filter((lang) => lang.aemStatus)
//   //     .map((lang) => ({ path: this.getPage(lang).newAEMFullPath }));
//   //   const published = await publishPages(pageList);
//   //   if (published) {
//   //     await this._copyToClipboard(published);
//   //   }
//   //   setTimeout(() => { this._message = undefined; }, 2500);
//   // }

//   // renderLocaleLangs(name, langs) {
//   //   return html` <p>${name}</p>
//   //     <div class="locale-lang-list-container">
//   //       <ul class="locale-lang-group-list">
//   //         ${langs.map((lang) => {
//   //     const page = this.getPage(lang);
//   //     const isCurrent = page.newPath === this.path && this.site === lang.site;
//   //     return html` <li>
//   //           <p class="${isCurrent ? 'current' : ''}">${lang.name}</p>
//   //           <div class="locale-lang-buttons">
//   //             ${this.renderActionButtons(page)}
//   //           </div>
//   //           <div class="aem-status">
//   //             ${this.renderAEMStatus(page)}
//   //           </div>
//   //         </li>`;
//   //   })}
//   //       </ul>
//   //     </div>`;
//   // }

//   // eslint-disable-next-line class-methods-use-this

//   renderLocales(locales) {
//     if (!locales?.length) return '';

//     return html`<ul class="locale-lang-group-list">
//       ${locales.map((locale) => {
//       return html`<li>${this.renderGroup(locale.name, locale)}</li>`;
//     })}
//     </ul>`;
//   }

//   //   <button @click=${() => this.handlePublishAll(items)}>
//   //   Publish all
//   // </button>

//   render() {

//     return html`
//     <div class="lang-group-container">
//       <ul class="lang-group-list">
//         ${this._langs.map((item) => {
//       return html` <li class="lang-top-list-item">
//               ${this.renderGroup(item.name, item)}
//               ${this.renderLocales(item.locales)}
//             </li>
//           `;
//     })}
//       </ul>
//     </div>
//   `;
//   }
// }
class NxLocales extends LitElement {
  static properties = {
    _langs: { state: true },
    _message: { state: true },
    _loading: { state: true },
    _config: { state: true },
    _treeData: { state: true },
    _view: { state: true },
  };

  connectedCallback() {
    super.connectedCallback();
    this.shadowRoot.adoptedStyleSheets = [sl, styles];
    this._view = 'table';
    this.setup();
  }

  async setup() {
    const { message, langs, config } = await getLangs(this.path);

    if (message) {
      this._message = message;
      return;
    }

    this._langs = langs;

    this._loading = true;
    const { langs: updatedLangs, config: updatedConfig } = await populatePageData(langs, config);
    this._langs = updatedLangs;
    this._config = updatedConfig;
    this._treeData = buildTreeData(updatedLangs, updatedConfig);
    this._loading = false;
  }

  async _copyToClipboard(publishedUrls) {
    const urls = publishedUrls.map((page) => page.resp.live.url);
    if (urls && urls.length > 0) {
      this._message = { text: `${urls.length} page(s) published - Urls copied to clipboard` };
      const type = 'text/plain';
      const clipboardItemData = { [type]: [urls.join('\n')] };
      const clipboardItem = new ClipboardItem(clipboardItemData);
      try {
        await navigator.clipboard.write([clipboardItem]);
      } catch (err) {
        this._message = {
          text: 'Failed to copy URLs to clipboard. Please copy manually.',
        };
      }
    } else {
      this._message = { text: 'No pages published' };
    }
  }

  async handleOpen(pagePath) {
    this.actions.setHref(`https://da.live/edit#${pagePath}`);
  }

  async handleCreate(newPath) {
    await copyPage(
      `/${this.org}/${this.site}${this.path}`,
      newPath,
    );
    this.actions.setHref(`https://da.live/edit#${newPath}`);
  }

  async handlePublish(path) {
    this._message = { text: 'Publishing ...' };
    const pageList = [{ path }];
    const published = await publishPages(pageList);
    if (published) {
      await this._copyToClipboard(published);
    }
    setTimeout(() => { this._message = undefined; }, 2500);
  }

  renderActionButtons(page) {
    if (!page.status) return '';

    const { newFullPath } = page;

    const publishButton = page.exists ? html`<button class="publish-button" @click=${() => this.handlePublish(newFullPath)}>Publish</button>` : '';
    const editButton = page.exists ? html`<button class="edit-button" @click=${() => this.handleOpen(newFullPath)}>Edit</button>` : html`<button class="create-button" @click=${() => this.handleCreate(newFullPath)}>Create</button>`;

    return html`
          ${publishButton}
          ${editButton}
        `;
  }

  static renderAEMStatus(page) {
    if (!page.status || !page.exists || !page.aemStatus?.live) return '';
    const aemStatus = page.aemStatus.live;

    return html`
        <p
          title="${aemStatus.status === 200 ? aemStatus.lastModified : 'Not published'}"
          class="icon icon-aem ${aemStatus.status ? `status-${aemStatus.status}` : ''}"
        ></p>
      `;
  }

  renderGroup(name, lang) {
    const isCurrent = lang.pagePath === this.path;

    return html` <p class="${isCurrent ? 'current' : ''}">${name}</p>
        <div class="info-group">
          ${this.renderActionButtons(lang)}
          ${NxLocales.renderAEMStatus(lang)}
        </div>
 `;
  }

  renderLocales(locales) {
    if (!locales?.length) return '';

    return html`
      <ul class="locale-list">
        ${locales.map((locale) => (locale.name ? html`
          <li>
            <div class="locale-row">${this.renderGroup(locale.name, locale)}</div>
          </li>
        ` : ''))}
      </ul>`;
  }

  renderLanguage(item) {
    if (!item) return '';

    return html`
      <div class="lang-row">
        ${this.renderGroup(item.name, item)}
      </div>
      ${this.renderLocales(item.locales)}
    `;
  }

  static langClass(item) {
    if (item.isSource) return 'source';
    return item.isSynced ? 'synced' : 'outdated';
  }

  renderTableView() {
    return html`
      <ul class="lang-list">
        ${this._langs.map((item) => html`
          <li class="${NxLocales.langClass(item)}">
            ${this.renderLanguage(item)}           
          </li>
        `)}
      </ul>`;
  }

  renderVisualView() {
    return html`
      <nx-locales-visual
        .treeData=${this._treeData}
        .loading=${this._loading}
        @locale-edit=${(e) => this.handleOpen(e.detail.page.newFullPath)}
        @locale-publish=${(e) => this.handlePublish(e.detail.page.newFullPath)}>
      </nx-locales-visual>`;
  }

  renderToggle() {
    return html`
        <div class="view-toggle">
        <button
          class="${this._view === 'table' ? 'active' : ''}"
          @click=${() => { this._view = 'table'; }}>Table</button>
        <button
          class="${this._view === 'visual' ? 'active' : ''}"
          @click=${() => { this._view = 'visual'; }}>Visual</button>
      </div>
    `;
  }

  static renderLegend() {
    return html`
      <div class="tree-legend">
        <span class="tree-legend-item"><span class="status-dot synced"></span> In sync</span>
        <span class="tree-legend-item"><span class="status-dot outdated"></span> Out of sync</span>
        <span class="tree-legend-item"><span class="status-dot source"></span> Source</span>
      </div>
    `;
  }

  render() {
    if (!this._langs || !this._config) return '';

    return html`
        <div class="locale-container">
      ${this.renderToggle()}
      ${NxLocales.renderLegend()}
      ${this._view === 'table' ? this.renderTableView() : this.renderVisualView()}
      </div >`;
  }
}

customElements.define('nx-locales', NxLocales);

(async function init() {
  const { context, token, actions } = await DA_SDK;
  setContext({ ...context, token });

  const nxLocales = document.createElement('nx-locales');
  nxLocales.org = context.org;
  nxLocales.site = context.repo;
  [nxLocales.path] = context.path.split('?');
  nxLocales.actions = actions;

  document.body.append(nxLocales);
}());
