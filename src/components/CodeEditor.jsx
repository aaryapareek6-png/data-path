// A small code editor with colours (CodeMirror).
import { useMemo } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { sql } from '@codemirror/lang-sql'
import { EditorView } from '@codemirror/view'

const look = EditorView.theme({
  '&': { fontSize: '15px' },
  '.cm-content': { fontFamily: 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace', padding: '10px 0' },
  '.cm-gutters': { backgroundColor: '#f8fafc', border: 'none', color: '#94a3b8' },
  '&.cm-focused': { outline: 'none' },
})

export default function CodeEditor({ value, onChange, lang = 'python', readOnly = false }) {
  const extensions = useMemo(() => [lang === 'sql' ? sql() : python(), look, EditorView.lineWrapping], [lang])
  return (
    <div className={`overflow-hidden rounded-2xl border-2 bg-white ${readOnly ? 'border-slate-200 opacity-90' : 'border-slate-300 focus-within:border-sky-400'}`}>
      <CodeMirror
        value={value}
        onChange={onChange}
        extensions={extensions}
        editable={!readOnly}
        minHeight="110px"
        basicSetup={{
          lineNumbers: true,
          foldGutter: false,
          highlightActiveLine: false,
          highlightActiveLineGutter: false,
          autocompletion: false,
          searchKeymap: false,
        }}
      />
    </div>
  )
}
