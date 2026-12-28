export interface Pane {
  readonly view: "text" | "board";
  readonly isBeatsNote: boolean;
  readonly propertiesRead: boolean;
  readonly textChosen: boolean;
}

export type PaneSwitch = "show-board" | "show-text" | "forget-text" | "none";

export function paneSwitch(pane: Pane): PaneSwitch {
  const { view, isBeatsNote, propertiesRead, textChosen } = pane;
  if (view === "text") {
    if (isBeatsNote) return textChosen ? "none" : "show-board";
    return propertiesRead && textChosen ? "forget-text" : "none";
  }
  return propertiesRead && !isBeatsNote ? "show-text" : "none";
}
