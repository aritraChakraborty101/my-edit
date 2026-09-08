/**
 * Muted "ghost" overlay rendered at the caret. Lives in a Shadow DOM host so
 * LinkedIn's styles (and CSP) can't touch it. This is a single-line overlay
 * anchored to the caret rect — it does not attempt to reflow with wrapped text.
 */
export class GhostText {
  private host: HTMLDivElement;
  private span: HTMLSpanElement;
  private visible = false;

  constructor() {
    this.host = document.createElement('div');
    this.host.style.cssText =
      'position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;';
    const shadow = this.host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      .ghost {
        position: fixed;
        font: inherit;
        white-space: pre;
        color: rgba(120, 120, 130, 0.85);
        background: transparent;
        max-width: 60ch;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hint {
        margin-left: 6px;
        padding: 0 4px;
        border-radius: 3px;
        font-size: 11px;
        color: rgba(255,255,255,0.9);
        background: rgba(90,90,110,0.8);
      }
    `;
    this.span = document.createElement('span');
    this.span.className = 'ghost';

    shadow.append(style, this.span);
  }

  mount() {
    if (!this.host.isConnected) document.body.appendChild(this.host);
  }

  show(rect: DOMRect, text: string, fontFromEl: HTMLElement) {
    this.mount();
    const cs = getComputedStyle(fontFromEl);
    this.span.style.font = cs.font || `${cs.fontSize} ${cs.fontFamily}`;
    this.span.style.lineHeight = cs.lineHeight;
    this.span.style.left = `${Math.round(rect.right + 1)}px`;
    this.span.style.top = `${Math.round(rect.top)}px`;
    this.span.textContent = text;

    const hint = document.createElement('span');
    hint.className = 'hint';
    hint.textContent = 'Tab';
    this.span.appendChild(hint);

    this.visible = true;
  }

  hide() {
    if (!this.visible) return;
    this.span.textContent = '';
    this.visible = false;
  }

  isVisible() {
    return this.visible;
  }

  destroy() {
    this.host.remove();
  }
}
