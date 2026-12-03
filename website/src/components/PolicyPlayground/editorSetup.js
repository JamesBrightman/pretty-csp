import { basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { StreamLanguage } from '@codemirror/language';
import { oneDark } from '@codemirror/theme-one-dark';

const csp = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.match(/Content-Security-Policy(?=:)/)) return 'keyword';
    if (stream.match(/[a-z][a-z-]*(?=\s|;|$)/)) return 'propertyName';
    if (stream.match(/'[^']*'/)) return 'string';
    if (stream.match(/https?:\/\/[^;\s]+/)) return 'link';
    stream.next();
    return null;
  },
});

export function createEditor({
  parent,
  value,
  label,
  readOnly,
  language,
  onChange,
}) {
  return new EditorView({
    parent,
    doc: value,
    extensions: [
      basicSetup,
      oneDark,
      language === 'typescript' ? javascript({ typescript: true }) : csp,
      EditorState.readOnly.of(readOnly),
      EditorView.editable.of(!readOnly),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({
        'aria-label': label,
        'aria-readonly': String(readOnly),
        role: 'textbox',
        'aria-multiline': 'true',
        tabindex: '0',
      }),
      EditorView.updateListener.of((update) => {
        if (update.docChanged && !readOnly)
          onChange(update.state.doc.toString());
      }),
      EditorView.theme({
        '&': { height: '100%', fontSize: '14px', backgroundColor: '#282a3a' },
        '.cm-scroller': {
          overflow: 'auto',
          fontFamily: 'var(--ifm-font-family-monospace)',
          lineHeight: '1.7',
        },
        '.cm-content': { padding: '16px 0' },
        '.cm-gutters': {
          backgroundColor: '#282a3a',
          borderRight: '0',
          color: '#9498ad',
        },
        '.cm-line': { padding: '0 16px 0 8px' },
        '&.cm-focused': {
          outline: '2px solid var(--ifm-color-primary)',
          outlineOffset: '2px',
        },
      }),
    ],
  });
}
