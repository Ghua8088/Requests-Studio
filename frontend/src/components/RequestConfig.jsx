import React from 'react'
import { KeyValueTable } from './Shared'
import Editor from '@monaco-editor/react'

export const RequestConfig = ({ activeTab, updateActiveTab, sendWSMessage }) => {
  if (!activeTab) return null

  return (
    <div className="config-container">
      <div className="config-header">
        {['params', 'auth', 'headers', 'body', 'scripts'].map(st => (
          <div key={st} className={`config-tab ${activeTab.activeSubTab === st ? 'active' : ''}`} onClick={() => updateActiveTab({ activeSubTab: st })}>
            {st.toUpperCase()}
          </div>
        ))}
      </div>
      <div className="config-content">
        {activeTab.activeSubTab === 'params' && <KeyValueTable items={activeTab.params} onUpdate={(idx, f, v) => { const n = [...activeTab.params]; n[idx][f] = v; updateActiveTab({ params: n }) }} onAdd={() => updateActiveTab({ params: [...activeTab.params, { key: '', value: '', enabled: true }] })} onRemove={idx => updateActiveTab({ params: activeTab.params.filter((_, i) => i !== idx) })} />}
        {activeTab.activeSubTab === 'headers' && <KeyValueTable items={activeTab.headers} onUpdate={(idx, f, v) => { const n = [...activeTab.headers]; n[idx][f] = v; updateActiveTab({ headers: n }) }} onAdd={() => updateActiveTab({ headers: [...activeTab.headers, { key: '', value: '', enabled: true }] })} onRemove={idx => updateActiveTab({ headers: activeTab.headers.filter((_, i) => i !== idx) })} />}
        {activeTab.activeSubTab === 'auth' && (
          <div className="auth-panel">
            <select value={activeTab.auth.type} onChange={e => updateActiveTab({ auth: { ...activeTab.auth, type: e.target.value } })}>
              <option value="none">No Auth</option>
              <option value="bearer">Bearer Token</option>
              <option value="basic">Basic Auth</option>
            </select>
            {activeTab.auth.type === 'bearer' && <input style={{ marginTop: 12 }} placeholder="Token" value={activeTab.auth.config.token || ''} onChange={e => updateActiveTab({ auth: { ...activeTab.auth, config: { ...activeTab.auth.config, token: e.target.value } } })} />}
            {activeTab.auth.type === 'basic' && (
              <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                <input style={{ flex: 1 }} placeholder="Username" value={activeTab.auth.config.user || ''} onChange={e => updateActiveTab({ auth: { ...activeTab.auth, config: { ...activeTab.auth.config, user: e.target.value } } })} />
                <input style={{ flex: 1 }} type="password" placeholder="Password" value={activeTab.auth.config.pass || ''} onChange={e => updateActiveTab({ auth: { ...activeTab.auth, config: { ...activeTab.auth.config, pass: e.target.value } } })} />
              </div>
            )}
          </div>
        )}
        {activeTab.activeSubTab === 'body' && (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div className="tab-switcher" style={{ display: 'flex', gap: 12, padding: '8px 16px', borderBottom: '1px solid var(--border-color)' }}>
              {['json', 'graphql', 'rpc'].map(type => (
                <div 
                  key={type} 
                  className={`sub-tab ${activeTab.bodyType === type ? 'active' : ''}`} 
                  onClick={() => updateActiveTab({ bodyType: type })}
                  style={{ cursor: 'pointer', fontSize: '0.7rem', opacity: activeTab.bodyType === type ? 1 : 0.6 }}
                >
                  {type.toUpperCase()}
                </div>
              ))}
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
              {activeTab.bodyType === 'json' ? (
                <Editor
                  height="100%"
                  language="json"
                  theme="vs-dark"
                  value={activeTab.body}
                  onChange={v => updateActiveTab({ body: v || '' })}
                  options={{ minimap: { enabled: false }, formatOnPaste: true }}
                />
              ) : activeTab.bodyType === 'graphql' ? (
                 <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 300 }}>
                   <div style={{ flex: 2, display: 'flex', flexDirection: 'column', minHeight: 150 }}>
                      <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', padding: '4px 16px' }}>QUERY</label>
                      <div style={{ flex: 1, position: 'relative' }}>
                        <Editor
                          height="100%"
                          language="graphql"
                          theme="vs-dark"
                          value={activeTab.gqlQuery || ''}
                          onChange={v => updateActiveTab({ gqlQuery: v || '' })}
                          options={{ minimap: { enabled: false } }}
                        />
                      </div>
                   </div>
                   <div style={{ flex: 1, display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--border-color)', minHeight: 150 }}>
                      <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', padding: '4px 16px' }}>VARIABLES (JSON)</label>
                      <div style={{ flex: 1, position: 'relative' }}>
                        <Editor
                          height="100%"
                          language="json"
                          theme="vs-dark"
                          value={activeTab.gqlVariables || ''}
                          onChange={v => updateActiveTab({ gqlVariables: v || '' })}
                          options={{ minimap: { enabled: false } }}
                        />
                      </div>
                   </div>
                 </div>
              ) : (
                <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-row">
                    <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>RPC METHOD</label>
                    <input 
                      value={activeTab.rpcMethod || ''} 
                      onChange={e => updateActiveTab({ rpcMethod: e.target.value })} 
                        placeholder="e.g. getUser"
                        style={{ background: 'var(--bg-input)', border: '1px solid var(--border-color)', borderRadius: 4, padding: '8px 12px', color: 'white' }}
                      />
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 200 }}>
                    <label style={{ fontSize: '0.6rem', color: 'var(--text-muted)', marginBottom: 4 }}>PARAMS (JSON ARRAY OR OBJECT)</label>
                    <div style={{ flex: 1, position: 'relative' }}>
                      <Editor
                        height="100%"
                        language="json"
                        theme="vs-dark"
                        value={activeTab.rpcParams || ''}
                        onChange={v => updateActiveTab({ rpcParams: v || '' })}
                        options={{ minimap: { enabled: false } }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
            {activeTab.protocol === 'WebSocket' && activeTab.wsConnected && (
              <button className="send-btn" style={{ margin: 8 }} onClick={() => {
                  let msg = activeTab.body
                  if (activeTab.bodyType === 'graphql') msg = JSON.stringify({query: activeTab.gqlQuery, variables: JSON.parse(activeTab.gqlVariables || '{}')})
                  if (activeTab.bodyType === 'rpc') msg = JSON.stringify({jsonrpc: "2.0", method: activeTab.rpcMethod, params: JSON.parse(activeTab.rpcParams || '[]'), id: Date.now()})
                  sendWSMessage(msg)
              }}>Emit Message</button>
            )}
          </div>
        )}
        {activeTab.activeSubTab === 'scripts' && (
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column', gap: 16, padding: 16, minHeight: 400 }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 150 }}>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 4 }}>PRE-REQUEST SCRIPT (PYTHON)</label>
              <div style={{ flex: 1, position: 'relative' }}>
                <Editor
                  height="100%"
                  language="python"
                  theme="vs-dark"
                  value={activeTab.preScript}
                  onChange={v => updateActiveTab({ preScript: v || '' })}
                  options={{ minimap: { enabled: false } }}
                />
              </div>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 150 }}>
              <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 4 }}>POST-RESPONSE SCRIPT (PYTHON)</label>
              <div style={{ flex: 1, position: 'relative' }}>
                <Editor
                  height="100%"
                  language="python"
                  theme="vs-dark"
                  value={activeTab.postScript}
                  onChange={v => updateActiveTab({ postScript: v || '' })}
                  options={{ minimap: { enabled: false } }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
