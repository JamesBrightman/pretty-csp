import React, { useEffect, useRef } from 'react';
import styles from './styles.module.css';

export default function LiveEditor({
  value,
  onChange,
  label,
  readOnly = false,
  language = 'typescript',
}) {
  const container = useRef(null);
  const editor = useRef(null);
  const currentValue = useRef(value);
  const currentOnChange = useRef(onChange);
  currentValue.current = value;
  currentOnChange.current = onChange;

  useEffect(() => {
    let disposed = false;
    import('./editorSetup').then(({ createEditor }) => {
      if (disposed) return;
      editor.current = createEditor({
        parent: container.current,
        value: currentValue.current,
        label,
        readOnly,
        language,
        onChange: (text) => currentOnChange.current?.(text),
      });
    });
    return () => {
      disposed = true;
      editor.current?.destroy();
      editor.current = null;
    };
  }, [label, readOnly, language]);

  useEffect(() => {
    const view = editor.current;
    if (view && view.state.doc.toString() !== value)
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
  }, [value]);

  return <div className={styles.editor} ref={container} />;
}
