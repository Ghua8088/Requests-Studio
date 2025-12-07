import React, { useState, useEffect } from 'react'

export default function ResponseViewer({ response, resTab, setResTab, JsonTreeWrapper, isHtmlPreview, copyRaw, onUpdateResponse }) {
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState('')

  useEffect(() => {
    // Reset editor when response or tab changes
    setEditing(false)
    setEditValue('')
  }, [response, resTab])

  const startEdit = () => {
    if (!response) return
    if (resTab === 'body') {
      const v = response.json ? JSON.stringify(response.json, null, 2) : (response.text || '')
      setEditValue(v)
    } else if (resTab === 'headers') {
      setEditValue(response.headers ? JSON.stringify(response.headers, null, 2) : '{}')
    }
    setEditing(true)
  }

  const cancelEdit = () => {
    setEditing(false)
    setEditValue('')
  }

  const saveEdit = () => {
    if (!response) return
    const updated = { ...response }
    try {
      if (resTab === 'body') {
        // try parse JSON
        try {
          updated.json = JSON.parse(editValue)
          updated.text = JSON.stringify(updated.json, null, 2)
        } catch (e) {
          updated.json = null
          updated.text = editValue
        }
      } else if (resTab === 'headers') {
        try {
          updated.headers = JSON.parse(editValue)
        } catch (e) {
          // ignore invalid JSON and keep as string mapping
          try {
            updated.headers = JSON.parse(editValue)
          } catch (_){ updated.headers = updated.headers || {} }
        }
      }
      onUpdateResponse && onUpdateResponse(updated)
      setEditing(false)
    } catch (e) {
      // noop
    }
  }

  return (
    <div className="response-pane">
      <div className="response-header" style={{padding: '0 0 8px 0', background: 'transparent', borderBottom: 'none'}}>
        <div className="req-config-tabs" style={{marginBottom: 0, borderBottom: 'none', gap: 16}}>
          {['body', 'headers', 'visualize'].map(t => (
             <button key={t} className={`req-config-tab ${resTab === t ? 'active' : ''}`} onClick={() => setResTab(t)}>
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        <div style={{display: 'flex', gap: 8}}>
          <button className="icon-btn" onClick={copyRaw} title="Copy raw">Copy</button>
          {(resTab === 'body' || resTab === 'headers') && response && (
            editing ? (
              <>
                <button className="send-btn" onClick={saveEdit}>Save</button>
                <button className="icon-btn" onClick={cancelEdit}>Cancel</button>
              </>
            ) : (
              <button className="icon-btn" onClick={startEdit}>Edit</button>
            )
          )}
        </div>
      </div>

      <div className="response-viewer" style={{border: '1px solid var(--border-color)', borderRadius: 4, background: 'var(--input-bg)'}}>
         {!response && (
           <div className="empty-response">
             <div className="spaceman-img"></div>
             <p>Click Send to get a response</p>
           </div>
         )}
         {response && (
           <>
             {resTab === 'body' && (
               editing ? (
                 <textarea className="code-editor" value={editValue} onChange={e => setEditValue(e.target.value)} style={{minHeight: 200}} />
               ) : (
                 response.json 
                  ? <pre className="language-json"><code>{JSON.stringify(response.json, null, 2)}</code></pre>
                  : <pre className="text-viewer">{response.text}</pre>
               )
             )}
             {resTab === 'headers' && (
               editing ? (
                 <textarea className="code-editor" value={editValue} onChange={e => setEditValue(e.target.value)} style={{minHeight: 120}} />
               ) : (
                 <pre className="language-json"><code>{JSON.stringify(response.headers, null, 2)}</code></pre>
               )
             )}
             {resTab === 'visualize' && (
                response.json ? <JsonTreeWrapper data={response.json} /> : (
                  isHtmlPreview
                    ? <iframe className="preview-iframe" sandbox="allow-same-origin" title="Preview" srcDoc={response.text}></iframe>
                    : <pre className="text-viewer">{response.text || response.error}</pre>
                )
             )}
           </>
         )}
      </div>
    </div>
  )
}
