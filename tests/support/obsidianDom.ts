interface ElementInfo {
  readonly cls?: string;
}

export function installObsidianDomHelpers(): void {
  Node.prototype.empty = function (this: Node): void {
    while (this.firstChild) this.removeChild(this.firstChild);
  };
  Node.prototype.createSpan = function (
    this: Node,
    info?: ElementInfo | string,
  ): HTMLSpanElement {
    const span = (this.ownerDocument ?? document).createElement("span");
    if (typeof info === "object" && info.cls) span.className = info.cls;
    this.appendChild(span);
    return span;
  };
  Element.prototype.addClass = function (
    this: Element,
    ...names: string[]
  ): void {
    this.classList.add(...names);
  };
  Element.prototype.toggleClass = function (
    this: Element,
    names: string | string[],
    on: boolean,
  ): void {
    for (const name of [names].flat()) this.classList.toggle(name, on);
  };
  HTMLElement.prototype.setCssProps = function (
    this: HTMLElement,
    props: Record<string, string>,
  ): void {
    for (const [name, value] of Object.entries(props)) {
      this.style.setProperty(name, value);
    }
  };
}
