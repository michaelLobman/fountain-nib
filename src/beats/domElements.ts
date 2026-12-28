export type DomElement = Element & HTMLOrSVGElement;

export function isDomElement(target: unknown): target is DomElement {
  return (
    typeof (target as Partial<Element> | null)?.closest === "function" &&
    "dataset" in (target as object)
  );
}
