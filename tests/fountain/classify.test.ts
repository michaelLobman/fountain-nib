import { describe, expect, it } from "vitest";
import {
  classifyLines,
  classifyScript,
  isAwaitingDialogue,
} from "../../src/fountain/classify";
import type { LineKind } from "../../src/fountain/classify";

function classify(text: string): LineKind[] {
  return classifyLines(text.split("\n")).map((line) => line.kind);
}

describe("classifyLines: scene heading text", () => {
  it.each([
    "INT. KITCHEN - NIGHT",
    "EXT. ROOFTOP - DAY",
    "EST. CITY SKYLINE",
    "INT./EXT. CAR - MOVING",
    "INT/EXT CAR - MOVING",
    "EXT/INT DOORWAY",
    "I/E TRAIN",
    "INT KITCHEN",
    "int. kitchen - night",
    "Ext. alley",
    "INT. KITCHEN - NIGHT #12#",
    "   INT. INDENTED THREE SPACES",
  ])("accepts %j", (line) => {
    expect(classify(line)).toEqual(["sceneHeading"]);
  });

  it.each([".FLASHBACK", ".snowglobe", ".1985"])(
    "accepts forced heading %j",
    (line) => {
      expect(classify(line)).toEqual(["sceneHeading"]);
    },
  );

  it.each([
    ["no dot or space after prefix", "INTERIOR KITCHEN"],
    ["prefix alone", "INT"],
    ["word that starts with a prefix", "Estimate the cost."],
    ["sentence starting with Est.", "Est. 1922, the hotel stands empty."],
    ["lowercase est", "est. city skyline"],
    ["ellipsis", "...and then"],
    ["period then space", ". KITCHEN"],
    ["period then punctuation", ".?"],
    ["forced action", "!INT. NOT A HEADING"],
    ["four-space indent (Markdown code)", "    INT. KITCHEN"],
    ["tab indent (Markdown code)", "\tINT. KITCHEN"],
    ["empty line", ""],
  ])("rejects %s", (_reason, line) => {
    expect(classify(line)).not.toContain("sceneHeading");
  });
});

describe("classifyLines: scene heading context", () => {
  it("requires a blank line before and after", () => {
    expect(classify("Action.\n\nINT. KITCHEN\n\nMore action.")).toEqual([
      "action",
      "blank",
      "sceneHeading",
      "blank",
      "action",
    ]);
  });

  it("rejects a heading with text directly above it", () => {
    expect(classify("Action.\nINT. KITCHEN\n\nMore.")[1]).toBe("action");
  });

  it("reads a heading with text directly below as action, never a character", () => {
    expect(classify("\nINT. KITCHEN - DAY\nMara walks in.")).toEqual([
      "blank",
      "action",
      "action",
    ]);
  });

  it("treats the start and end of the note as blank lines", () => {
    expect(classify("INT. KITCHEN")).toEqual(["sceneHeading"]);
  });

  it("treats whitespace-only lines as blank", () => {
    expect(classify("  \nINT. KITCHEN\n\t")).toEqual([
      "blank",
      "sceneHeading",
      "blank",
    ]);
  });
});

describe("classifyLines: character and dialogue", () => {
  it("recognizes a character, parenthetical, and dialogue", () => {
    expect(
      classify("Action.\n\nMARA\n(quietly)\nWhere is it?\n\nMore action."),
    ).toEqual([
      "action",
      "blank",
      "character",
      "parenthetical",
      "dialogue",
      "blank",
      "action",
    ]);
  });

  it("continues dialogue across lines and parentheticals", () => {
    expect(classify("MARA\nWhere is it?\n(beat)\nTell me.")).toEqual([
      "character",
      "dialogue",
      "parenthetical",
      "dialogue",
    ]);
  });

  it.each([
    ["an extension", "MARA (V.O.)"],
    ["a lower-case extension", "MARA (cont'd)"],
    ["digits", "COP #2"],
    ["accented capitals", "ÉLODIE"],
    ["a period inside the name", "MR. T"],
    ["a forced lower-case name", "@McCLANE"],
    ["up to three spaces of indent", "   MARA"],
  ])("accepts a character with %s", (_reason, line) => {
    expect(classify(`${line}\nHello.`)[0]).toBe("character");
  });

  it.each([
    ["mixed case", "Mara"],
    ["no letters", "1985"],
    ["only an extension", "(V.O.)"],
    ["a lone @", "@"],
    ["forced action", "!MARA"],
    ["four spaces of indent", "    MARA"],
    ["a sentence ending in a period", "BOOM. THE DOOR EXPLODES."],
    ["a single word ending in !", "BANG!"],
    ["a question", "WHO?"],
    ["action after a parenthetical", "ALEX (30S) stands in the wings."],
  ])("rejects a character with %s", (_reason, line) => {
    expect(classify(`${line}\nHello.`)[0]).toBe("action");
  });

  it("requires a blank line before a character", () => {
    expect(classify("Action.\nMARA\nHello.")[1]).toBe("action");
  });

  it("requires a line right after a character", () => {
    expect(classify("MARA\n\nHello.")[0]).toBe("action");
  });

  it("requires the line after a character to be indented at most three spaces", () => {
    expect(classify("MARA\n    Hello.")).toEqual(["action", "action"]);
  });

  it("ends dialogue at a Markdown line", () => {
    expect(classify("MARA\nHello.\n%% note %%\nAction.")).toEqual([
      "character",
      "dialogue",
      "markdown",
      "action",
    ]);
  });

  it("reads a parenthetical-looking line outside dialogue as action", () => {
    expect(classify("(quietly)")).toEqual(["action"]);
  });
});

describe("classifyLines: transitions", () => {
  it.each([
    "CUT TO:",
    "SMASH CUT TO:",
    "  DISSOLVE TO:",
    "cut to:",
    "Match cut to:",
    "dissolve  to:",
    "FLASH FORWARD TO:",
  ])("accepts %j between blank lines", (line) => {
    expect(classify(`\n${line}\n`)[1]).toBe("transition");
  });

  it.each(["Her list comes down to:", "SHE TURNS to:", "Flash forward to:"])(
    "reads %j as action: only known transitions may be lowercase",
    (line) => {
      expect(classify(`\n${line}\n`)[1]).toBe("action");
    },
  );

  it("keeps a line ending in to: as dialogue inside a speech", () => {
    expect(classify("MARA\ncut to:")[1]).toBe("dialogue");
  });

  it("requires blank lines around a transition", () => {
    expect(classify("Action.\nCUT TO:")[1]).toBe("action");
  });

  it.each(["CUT TO:", "SMASH CUT TO:", "FLASH FORWARD TO:"])(
    "reads %j with text directly below as action, never a character",
    (line) => {
      expect(classify(`\n${line}\nAnd this is not dialogue.`)).toEqual([
        "blank",
        "action",
        "action",
      ]);
    },
  );

  it.each([
    "FADE OUT.",
    "fade out",
    "Fade to black.",
    "CUT TO BLACK.",
    "THE END",
    "The End.",
    "the  end",
  ])("accepts the ending %j without forcing", (line) => {
    expect(classify(`Mara leaves.\n\n${line}\n`)[2]).toBe("transition");
  });

  it("accepts THE END as the note's last line, with nothing after it", () => {
    expect(classify("FADE OUT.\n\nThe End.")).toEqual([
      "transition",
      "blank",
      "transition",
    ]);
  });

  it.each(["Fade out the music.", "The end of the road.", "THE END IS NIGH"])(
    "reads %j as action: only the whole ending counts",
    (line) => {
      expect(classify(`\n${line}\n`)[1]).toBe("action");
    },
  );

  it("never reads THE END with text under it as a character", () => {
    expect(classify("\nTHE END\nRoll credits.")).toEqual([
      "blank",
      "action",
      "action",
    ]);
  });

  it.each([">FADE OUT.", "> Fade to black."])(
    "accepts forced transition %j anywhere",
    (line) => {
      expect(classify(`Action.\n${line}\nMore.`)[1]).toBe("transition");
    },
  );
});

describe("classifyLines: centered text and page breaks", () => {
  it.each([">THE END<", "> THE END <", ">THE END<   "])(
    "reads %j as centered",
    (line) => {
      expect(classify(line)).toEqual(["centered"]);
    },
  );

  it("allows consecutive centered lines", () => {
    expect(classify(">ACT ONE<\n>The Drawer<")).toEqual([
      "centered",
      "centered",
    ]);
  });

  it.each(["===", "=====", " ===  "])("reads %j as a page break", (line) => {
    expect(classify(line)).toEqual(["pageBreak"]);
  });

  it.each(["==", "=== x", "x ==="])(
    "does not read %j as a page break",
    (line) => {
      expect(classify(line)).toEqual(["action"]);
    },
  );
});

describe("classifyLines: FADE IN", () => {
  it.each([
    "FADE IN:",
    "Fade in:",
    "fade in",
    "FADE IN.",
    "FADE IN ON:",
    ">FADE IN:",
    "> FADE IN:",
  ])("reads %j as FADE IN", (line) => {
    expect(classify(`\n${line}\n`)[1]).toBe("fadeIn");
  });

  it("reads FADE IN even with text right after it", () => {
    expect(classify("FADE IN:\nA dark room.")).toEqual(["fadeIn", "action"]);
  });

  it.each(["FADE INTO BLACK", "!FADE IN:", "Fade in on a beach."])(
    "reads %j as action",
    (line) => {
      expect(classify(line)).toEqual(["action"]);
    },
  );

  it.each(["Fade in the music.", "FADE IN SLOWLY."])(
    "reads %j inside an action paragraph as action",
    (line) => {
      expect(classify(`Mara sits.\n${line}`)).toEqual(["action", "action"]);
    },
  );

  it("keeps FADE IN as dialogue inside a speech", () => {
    expect(classify("MARA\nFade in.")[1]).toBe("dialogue");
  });

  it("keeps >FADE IN< centered", () => {
    expect(classify(">FADE IN<")).toEqual(["centered"]);
  });
});

describe("classifyLines: forced action", () => {
  it("keeps a ! line as action even when it looks like another element", () => {
    expect(classify("!INT. KITCHEN\n\n!CUT TO:\n\n!MARA\nHi.")).toEqual([
      "action",
      "blank",
      "action",
      "blank",
      "action",
      "action",
    ]);
  });

  it("reads an embed as action", () => {
    expect(classify("![[storyboard.png]]")).toEqual(["action"]);
  });
});

describe("classifyLines: Markdown regions", () => {
  it("ignores frontmatter and treats it as a boundary", () => {
    const kinds = classify("---\ntitle: The Drawer\n---\nINT. KITCHEN\n");
    expect(kinds).toEqual([
      "markdown",
      "markdown",
      "markdown",
      "sceneHeading",
      "blank",
    ]);
  });

  it("only recognizes frontmatter on the first line", () => {
    expect(classify("\n---\n\nINT. KITCHEN\n\n---")[3]).toBe("sceneHeading");
  });

  it("does not treat unclosed frontmatter as frontmatter", () => {
    expect(classify("---\n\nINT. KITCHEN")[2]).toBe("sceneHeading");
  });

  it("ignores lines inside backtick code fences", () => {
    const kinds = classify("```css\n\n.container { color: red; }\n\n```");
    expect(kinds).toEqual(Array(5).fill("markdown"));
  });

  it("ignores lines inside tilde code fences", () => {
    expect(classify("~~~\nINT. KITCHEN\n~~~")).toEqual(
      Array(3).fill("markdown"),
    );
  });

  it("only closes a fence with the same character and enough length", () => {
    const kinds = classify("````\n```\n~~~~\nINT. KITCHEN\n````\n\nINT. HALL");
    expect(kinds).toEqual([
      "markdown",
      "markdown",
      "markdown",
      "markdown",
      "markdown",
      "blank",
      "sceneHeading",
    ]);
  });

  it("runs an unclosed fence to the end of the note", () => {
    expect(classify("```\n\nINT. KITCHEN")).toEqual(Array(3).fill("markdown"));
  });

  it("does not open a backtick fence whose info string has a backtick", () => {
    expect(classify("``` a`b\n\nINT. KITCHEN")[2]).toBe("sceneHeading");
  });

  it("treats a code block as a boundary for the next heading", () => {
    expect(classify("```\ncode\n```\nINT. KITCHEN")[3]).toBe("sceneHeading");
  });

  it("treats # headings as Markdown and as boundaries", () => {
    expect(classify("# Act One\nINT. KITCHEN\n## Notes")).toEqual([
      "markdown",
      "sceneHeading",
      "markdown",
    ]);
  });

  it.each([
    ["===", "Fade in on the city\n==="],
    ["---", "Fade in on the city\n---"],
  ])(
    "treats text underlined with %s as a Markdown heading",
    (_marker, text) => {
      expect(classify(text)).toEqual(["markdown", "markdown"]);
    },
  );

  it("treats every line of an underlined paragraph as the heading", () => {
    expect(classify("Action.\n\nMARA\nHello.\n---")).toEqual([
      "action",
      "blank",
      "markdown",
      "markdown",
      "markdown",
    ]);
  });

  it("does not underline a > line into a heading", () => {
    expect(classify(">THE END<\n===")).toEqual(["centered", "pageBreak"]);
  });

  it.each(["---", "***", "___", "- - -"])(
    "treats a standalone %j rule as Markdown",
    (line) => {
      expect(classify(`Action.\n\n${line}\n\nMore.`)[2]).toBe("markdown");
    },
  );

  it("does not treat a #tag as a heading", () => {
    expect(classify("#draft")).toEqual(["action"]);
  });
});

describe("classifyLines: %% comments", () => {
  it("treats a comment-only line as Markdown", () => {
    expect(classify("%% fix this %%")).toEqual(["markdown"]);
  });

  it("treats every line of a multi-line comment as Markdown", () => {
    expect(classify("%%\nINT. KITCHEN\n%%\n\nINT. HALL")).toEqual([
      "markdown",
      "markdown",
      "markdown",
      "blank",
      "sceneHeading",
    ]);
  });

  it("classifies the text around an inline comment", () => {
    expect(classify("MARA %%rename?%%\nHello.")).toEqual([
      "character",
      "dialogue",
    ]);
  });

  it("masks inline comments with spaces, keeping offsets", () => {
    const [line] = classifyLines(["Hi %%x%% there"]);
    expect(line?.text).toBe("Hi       there");
  });

  it.each([
    ["mid-line", ["Hi %%x%% there"], "Hi there"],
    ["with no spaces around it", ["Hi%%x%%there"], "Hithere"],
    ["at the start", ["%%x%% Hi."], "Hi."],
    ["at the end", ["Hi. %%x%%"], "Hi. "],
    ["closing a multi-line comment", ["%%", "x %% Hi."], "Hi."],
  ])("removes a comment %s from the print text", (_where, lines, expected) => {
    expect(classifyLines(lines).at(-1)?.printText).toBe(expected);
  });

  it("does not open a code fence inside a comment", () => {
    expect(classify("%%\n```\n%%\n\nINT. HALL")[4]).toBe("sceneHeading");
  });

  it("does not open a comment inside a code fence", () => {
    expect(classify("```\n%%\n```\n\nINT. HALL")[4]).toBe("sceneHeading");
  });
});

describe("classifyLines: Fountain notes", () => {
  it("treats a line holding only a [[note]] as Markdown", () => {
    expect(classify("Mara waits.\n\n[[check this]]\n\nBob leaves.")).toEqual([
      "action",
      "blank",
      "markdown",
      "blank",
      "action",
    ]);
  });

  it("leaves an inline [[note]] out of the printed text", () => {
    const [line] = classifyLines(["Mara [[too slow?]] waits."]);
    expect(line?.printText).toBe("Mara waits.");
  });

  it("reads a name followed by a [[note]] as a character", () => {
    expect(classify("\nMARA [[louder]]\nHi.")).toEqual([
      "blank",
      "character",
      "dialogue",
    ]);
  });

  it("records where note text sits, across lines", () => {
    const lines = classifyLines(["Mara [[a]] waits.", "[[cut", "this]] Go."]);
    expect(lines.map((line) => line.unprinted)).toEqual([
      [{ from: 5, to: 10 }],
      [{ from: 0, to: 5 }],
      [{ from: 0, to: 6 }],
    ]);
    expect(lines.map((line) => line.printText)).toEqual([
      "Mara waits.",
      "",
      "Go.",
    ]);
  });

  it("keeps an ![[embed]] as it was", () => {
    const [line] = classifyLines(["Look. ![[photo.png]] Gone."]);
    expect(line?.printText).toBe("Look. ![[photo.png]] Gone.");
  });

  it("ignores a note opener inside inline code", () => {
    const [line] = classifyLines(["Type `[[x]]` now."]);
    expect(line?.printText).toBe("Type `[[x]]` now.");
  });
});

describe("classifyLines: Fountain boneyard and synopses", () => {
  it("treats a /* */ boneyard as Markdown, across lines", () => {
    expect(
      classify("Mara waits.\n\n/* cut\nBOB\nHi. */\n\nBob leaves."),
    ).toEqual([
      "action",
      "blank",
      "markdown",
      "markdown",
      "markdown",
      "blank",
      "action",
    ]);
  });

  it.each(["Type `ls /*` now.", "Type `50%%` now."])(
    "ignores a comment opener inside inline code in %j",
    (line) => {
      expect(classify(`${line}\n\nBob leaves.`)).toEqual([
        "action",
        "blank",
        "action",
      ]);
    },
  );

  it("keeps the text around an inline boneyard", () => {
    const [line] = classifyLines(["Mara /* slowly */ waits."]);
    expect(line?.printText).toBe("Mara waits.");
  });

  it("records where boneyard text sits on each line", () => {
    const lines = classifyLines([
      "Mara /* slowly */ waits.",
      "/* cut",
      "",
      "Hi. */ Bob leaves.",
    ]);
    expect(lines.map((line) => line.unprinted)).toEqual([
      [{ from: 5, to: 17 }],
      [{ from: 0, to: 6 }],
      [],
      [{ from: 0, to: 6 }],
    ]);
  });

  it.each([
    "Mara %% note %% waits.",
    "```\n/* code */\n```",
    "---\n/* x */\n---",
    "Look. ![[photo.png]]",
  ])("records no unprinted text for %j", (text) => {
    expect(
      classifyLines(text.split("\n")).flatMap((line) => line.unprinted),
    ).toEqual([]);
  });

  it.each(["= Mara finds the drawer.", "=Mara finds it", "  = indented"])(
    "treats the synopsis %j as Markdown",
    (line) => {
      expect(classify(line)).toEqual(["markdown"]);
    },
  );

  it.each(["===", "==highlight== here"])(
    "does not read %j as a synopsis",
    (line) => {
      expect(classify(line)).not.toEqual(["markdown"]);
    },
  );
});

describe("classifyLines: learned character names", () => {
  it.each([
    ["title case", "Matt"],
    ["lowercase", "matt"],
    ["an extension", "Matt (V.O.)"],
    ["surrounding spaces", "  Matt "],
  ])("accepts a known name in %s", (_reason, line) => {
    expect(classify(`MATT\nHi.\n\n${line}\nBye.`)).toEqual([
      "character",
      "dialogue",
      "blank",
      "character",
      "dialogue",
    ]);
  });

  it("learns a name used later in the note", () => {
    expect(classify("Matt\nHi.\n\nMATT\nBye.")[0]).toBe("character");
  });

  it("learns a forced name", () => {
    expect(classify("@McCLANE\nHi.\n\nMcclane\nBye.")[3]).toBe("character");
  });

  it.each([
    ["a sentence starting with the name", "Matt walks in."],
    ["a sentence after the name and a parenthetical", "Matt (30s) walks in."],
    ["an unknown name", "Sarah"],
    ["the name forced to action", "!Matt"],
  ])("rejects %s", (_reason, line) => {
    expect(classify(`MATT\nHi.\n\n${line}\nBye.`)[3]).toBe("action");
  });

  it("does not learn from lowercase lines", () => {
    expect(classify("Matt\nHi.\n\nMatt\nBye.")).not.toContain("character");
  });

  it("does not learn from a name with nothing under it", () => {
    expect(classify("MATT\n\nMatt\nBye.")[2]).toBe("action");
  });

  it("does not learn from the title page", () => {
    expect(classify("Title: MATT\n\nMatt\nBye.")[2]).toBe("action");
  });

  it("follows the usual rules for where a character can be", () => {
    expect(classify("MATT\nHi.\n\nAction.\nMatt\nBye.")[4]).toBe("action");
  });
});

describe("isAwaitingDialogue", () => {
  function awaiting(text: string): boolean {
    const lines = text.split("\n");
    return isAwaitingDialogue(classifyScript(lines), lines.length - 1);
  }

  it.each([
    ["a new name in capitals", "\nMATT\n"],
    ["a known name in lowercase", "MATT\nHi.\n\nMatt\n"],
    ["a forced name", "@McCLANE\n"],
    ["a name with an extension", "\nMATT (V.O.)\n"],
    ["a three-word name", "\nMARY JANE WATSON (V.O.)\n"],
    ["a long known name", "OLD MAN AT BAR\nHi.\n\nOld man at bar\n"],
    ["a long forced name", "@Old Man At Bar\n"],
  ])("is true under %s", (_reason, text) => {
    expect(awaiting(text)).toBe(true);
  });

  it.each([
    ["an unknown lowercase name", "\nMatt\n"],
    ["a scene heading", "\nINT. KITCHEN\n"],
    ["a transition", "\nCUT TO:\n"],
    ["a name with text above it", "Action.\nMATT\n"],
    ["a line that isn't blank", "\nMATT\nHi."],
    ["a line of four words in capitals", "\nMIKE PROVES A BUG.\n"],
    ["action after a parenthetical", "\nALEX (30S) stands in the wings.\n"],
    ["the first line", ""],
  ])("is false under %s", (_reason, text) => {
    expect(awaiting(text)).toBe(false);
  });
});
