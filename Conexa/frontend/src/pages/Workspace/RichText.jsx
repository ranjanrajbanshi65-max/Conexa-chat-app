import React, { useEffect, useRef } from "react";
import DOMPurify from "dompurify"; // npm install dompurify

// shared documents are cleaned before they are shown, so a member cannot inject scripts
export const cleanHtml = (html) => DOMPurify.sanitize(html || "", {
  ALLOWED_TAGS: ["h1", "h2", "h3", "p", "div", "br", "b", "strong", "i", "em", "u", "s", "strike", "ul", "ol", "li", "blockquote", "a"],
  ALLOWED_ATTR: ["href"],
});

export const TEMPLATES = {
  "Meeting notes": "<h2>Meeting notes</h2><p><b>Date:</b> </p><p><b>Attendees:</b> </p><h3>Agenda</h3><ul><li></li></ul><h3>Decisions</h3><ul><li></li></ul><h3>Action items</h3><ul><li></li></ul>",
  "Project plan": "<h2>Project plan</h2><h3>Goal</h3><p></p><h3>Scope</h3><ul><li></li></ul><h3>Milestones</h3><ol><li></li></ol><h3>Risks</h3><ul><li></li></ul>",
  "Daily report": "<h2>Daily report</h2><h3>Done today</h3><ul><li></li></ul><h3>Next</h3><ul><li></li></ul><h3>Blockers</h3><ul><li></li></ul>",
};

const TOOLS = [
  ["B", "Bold", "bold"], ["I", "Italic", "italic"], ["U", "Underline", "underline"],
  ["H1", "Heading 1", "formatBlock", "h1"], ["H2", "Heading 2", "formatBlock", "h2"], ["¶", "Normal text", "formatBlock", "p"],
  ["• List", "Bulleted list", "insertUnorderedList"], ["1. List", "Numbered list", "insertOrderedList"],
  ["❝", "Quote", "formatBlock", "blockquote"], ["↶", "Undo", "undo"], ["↷", "Redo", "redo"],
];

export default function RichText({ value, readOnly, onChange }) {
  const ref = useRef(null);
  // filled once; a new key is used when another version must be shown
  useEffect(() => { ref.current.innerHTML = cleanHtml(value); }, []);
  const changed = () => onChange(ref.current.innerHTML);

  const run = (command, arg) => {
    ref.current.focus();
    document.execCommand(command, false, arg);
    changed();
  };
  const link = () => {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;
    const range = selection.getRangeAt(0).cloneRange();
    const url = window.prompt("Link address (https://...)");
    if (!url || !/^https?:\/\//i.test(url)) return;
    selection.removeAllRanges();
    selection.addRange(range);
    run("createLink", url);
  };
  const template = (name) => {
    if (!name) return;
    if (ref.current.textContent.trim() && !window.confirm("Replace the current text with this template?")) return;
    ref.current.innerHTML = TEMPLATES[name];
    changed();
  };

  return (
    <div className="wsp-rich">
      {!readOnly &&
        <div className="wsp-bar" role="toolbar" aria-label="Formatting">
          {TOOLS.map(([text, label, command, arg]) =>
            <button key={label} type="button" className="wsp-btn" title={label} aria-label={label}
              onMouseDown={(e) => e.preventDefault()} onClick={() => run(command, arg)}>{text}</button>)}
          <button type="button" className="wsp-btn" onMouseDown={(e) => e.preventDefault()} onClick={link}>Link</button>
          <select aria-label="Template" value="" onChange={(e) => template(e.target.value)}>
            <option value="">Templates</option>
            {Object.keys(TEMPLATES).map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>}
      <div ref={ref} className="wsp-page" role="textbox" aria-multiline="true" aria-label="Document"
        contentEditable={!readOnly} suppressContentEditableWarning onInput={changed}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
        onDrop={(e) => e.preventDefault()} />
    </div>
  );
}