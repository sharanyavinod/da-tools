/* eslint-disable no-underscore-dangle */
/* eslint-disable import/no-unresolved */
import { html, LitElement } from 'da-lit';
import getStyle from 'https://da.live/nx/public/utils/styles.js';

const styles = await getStyle(import.meta.url);

class NxLocalesVisual extends LitElement {
  static properties = {
    treeData: { type: Object },
    loading: { type: Boolean },
    _selectedNode: { state: true },
  };

  connectedCallback() {
    super.connectedCallback();
    this.shadowRoot.adoptedStyleSheets = [styles];
    this._selectedNode = null;

    this._zoom = 1;
    this._panX = 0;
    this._panY = 0;
    this._isDragging = false;
    this._boundPointerMove = this._handleCanvasPointerMove.bind(this);
    this._boundPointerUp = this._handleCanvasPointerUp.bind(this);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    document.removeEventListener('pointermove', this._boundPointerMove);
    document.removeEventListener('pointerup', this._boundPointerUp);
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has('treeData') || (changedProperties.has('loading') && !this.loading)) {
      requestAnimationFrame(() => this._fitToView());
    }
  }

  _applyTransform() {
    const inner = this.shadowRoot?.querySelector('.tree-canvas-inner');
    if (inner) {
      inner.style.transform = `translate(${this._panX}px, ${this._panY}px) scale(${this._zoom})`;
    }
    const display = this.shadowRoot?.querySelector('.zoom-level');
    if (display) display.textContent = `${Math.round(this._zoom * 100)}%`;
  }

  _handleCanvasWheel(e) {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    const direction = e.deltaY > 0 ? -1 : 1;
    const factor = 1 + direction * 0.1;
    const newZoom = Math.min(3, Math.max(0.15, this._zoom * factor));
    const scale = newZoom / this._zoom;

    this._panX = cx - (cx - this._panX) * scale;
    this._panY = cy - (cy - this._panY) * scale;
    this._zoom = newZoom;
    this._applyTransform();
  }

  _handleCanvasPointerDown(e) {
    const path = e.composedPath();
    const isOnInteractive = path.some(
      (el) => el.classList
        && (el.classList.contains('tree-card') || el.classList.contains('tree-btn')
          || el.classList.contains('zoom-controls')),
    );
    if (isOnInteractive) return;

    this._isDragging = true;
    this._dragStartX = e.clientX - this._panX;
    this._dragStartY = e.clientY - this._panY;

    document.addEventListener('pointermove', this._boundPointerMove);
    document.addEventListener('pointerup', this._boundPointerUp);
  }

  _handleCanvasPointerMove(e) {
    if (!this._isDragging) return;
    this._panX = e.clientX - this._dragStartX;
    this._panY = e.clientY - this._dragStartY;
    this._applyTransform();
  }

  _handleCanvasPointerUp() {
    this._isDragging = false;
    document.removeEventListener('pointermove', this._boundPointerMove);
    document.removeEventListener('pointerup', this._boundPointerUp);
  }

  _zoomIn() {
    this._zoom = Math.min(3, this._zoom * 1.25);
    this._applyTransform();
  }

  _zoomOut() {
    this._zoom = Math.max(0.15, this._zoom * 0.8);
    this._applyTransform();
  }

  _fitToView() {
    const canvas = this.shadowRoot?.querySelector('.tree-canvas');
    const tree = this.shadowRoot?.querySelector('.tree');
    if (!canvas || !tree) return;

    const canvasRect = canvas.getBoundingClientRect();
    const treeRect = tree.getBoundingClientRect();
    if (!treeRect.width || !treeRect.height) return;

    // Natural (un-zoomed) size
    const naturalWidth = treeRect.width / this._zoom;
    const naturalHeight = treeRect.height / this._zoom;

    const pad = 40;
    const scaleX = (canvasRect.width - pad) / naturalWidth;
    const scaleY = (canvasRect.height - pad) / naturalHeight;
    this._zoom = Math.max(0.15, Math.min(scaleX, scaleY, 1.5));

    this._panX = (canvasRect.width - naturalWidth * this._zoom) / 2;
    this._panY = (canvasRect.height - naturalHeight * this._zoom) / 2;
    this._applyTransform();
  }

  static getStatusInfo(page) {
    if (!page.exists) return { cls: 'missing', label: 'Missing' };
    if (page.isSynced === false) return { cls: 'out-of-sync', label: 'Out of sync' };
    if (page.isSynced) return { cls: 'synced', label: 'In sync' };
    return { cls: 'synced', label: 'Exists' };
  }

  renderTreeCard(node, isSource) {
    const { page, label } = node;

    if (!page) {
      return html`
        <div class="tree-card group">
          <span class="tree-card-title">${label}</span>
        </div>
      `;
    }

    const status = NxLocalesVisual.getStatusInfo(page);
    const isSelected = this._selectedNode === page.newFullPath;
    const modDate = page.lastModified
      ? new Date(page.lastModified).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
      })
      : '';

    const cls = isSource ? 'source' : status.cls;
    const statusLabel = isSource ? 'Source' : status.label;

    const handleClick = () => {
      this._selectedNode = isSelected ? null : page.newFullPath;
    };

    const emitEdit = (e) => {
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent('locale-edit', { detail: { page }, bubbles: true, composed: true }));
    };

    const emitPublish = (e) => {
      e.stopPropagation();
      this.dispatchEvent(new CustomEvent('locale-publish', { detail: { page }, bubbles: true, composed: true }));
    };

    return html`
      <div class="tree-card ${cls} ${isSelected ? 'selected' : ''}"
           @click=${handleClick}>
        <span class="tree-card-title">${label}</span>
        <span class="tree-card-meta">
          <span class="status-dot ${cls}"></span>
          ${statusLabel}${modDate ? ` · ${modDate}` : ''}
        </span>
        ${isSelected && !isSource ? html`
          <div class="tree-card-actions">
            <button class="tree-btn edit" @click=${emitEdit}>Edit</button>
            <button class="tree-btn pub" @click=${emitPublish}>Publish</button>
          </div>
        ` : ''}
      </div>
    `;
  }

  render() {
    const data = this.treeData;
    if (!data?.source) return html`<p class="tree-empty">Unable to determine source page.</p>`;
    if (!data.nodes?.length) return html`<p class="tree-empty">No connected pages found. Use the Table view to create pages.</p>`;

    return html`
      <div class="tree-canvas"
           @wheel=${this._handleCanvasWheel}
           @pointerdown=${this._handleCanvasPointerDown}>
        <div class="tree-canvas-inner">
          <div class="tree">
            <div class="tree-root">
              ${this.renderTreeCard(data.source, true)}
            </div>

            <div class="tree-level">
              ${data.nodes.map((item) => {
    if (item.children) {
      return html`
                    <div class="tree-child">
                      <div class="tree-group-head">
                        ${this.renderTreeCard(item)}
                      </div>
                      <div class="tree-level">
                        ${item.children.map((child) => html`
                          <div class="tree-child ${child.page?.isSynced === false ? 'warn' : ''}">
                            ${this.renderTreeCard(child)}
                          </div>
                        `)}
                      </div>
                    </div>
                  `;
    }
    return html`
                  <div class="tree-child ${item.page?.isSynced === false ? 'warn' : ''}">
                    ${this.renderTreeCard(item)}
                  </div>
                `;
  })}
            </div>
          </div>
        </div>

        <div class="zoom-controls">
          <button @click=${() => this._zoomOut()}>−</button>
          <span class="zoom-level">100%</span>
          <button @click=${() => this._zoomIn()}>+</button>
          <button class="zoom-fit" @click=${() => this._fitToView()}>Fit</button>
        </div>
      </div>
    `;
  }
}

customElements.define('nx-locales-visual', NxLocalesVisual);
