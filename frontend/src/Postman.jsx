import { useState, useMemo, useEffect, useRef } from 'react'
import pytron from 'pytron-client'
import { Send, Copy, History, Settings, Moon, Sun, Zap, Trash2, X, Save, Folder, Plus, ChevronRight, ChevronDown } from 'lucide-react'
import Prism from 'prismjs'
import 'prismjs/themes/prism-tomorrow.css' // Use a darker theme for code
import './App.css'

const METHOD_COLORS = {
  GET: '#10b981',    // Emerald
  POST: '#3b82f6',   // Blue
  PUT: '#f59e0b',    // Amber
  PATCH: '#8b5cf6',  // Violet
  DELETE: '#ef4444', // Red
}

export default function Postman() {
  const initialTab = () => ({
    id: Date.now(),
    name: 'New Request',
    protocol: 'HTTP',
    method: 'GET',
    url: '',
    headers: '{\n  "Accept": "application/json"\n}',
    body: '',
    params: [{ key: '', value: '' }],
    authType: 'none',
    authToken: '',
    response: null,
    wsConnected: false,
    logs: [],
  })

  const [tabs, setTabs] = useState([initialTab()])
  const [activeTabIndex, setActiveTabIndex] = useState(0)
  const activeTab = tabs[activeTabIndex]

  // Update current active tab
  function updateActiveTab(partial) {
    if (!activeTab) return
    setTabs(prev => prev.map((t, idx) => idx === activeTabIndex ? { ...t, ...partial } : t))
  }

  function addTab() {
    const newTab = { ...initialTab(), id: Date.now(), name: 'New Request' }
    const newTabs = [...tabs, newTab]
    setTabs(newTabs)
    setActiveTabIndex(newTabs.length - 1)
  }

  function closeTab(idx) {
    if (tabs.length === 1) {
      const newT = { ...initialTab(), id: Date.now(), name: 'New Request' }
      setTabs([newT])
      setActiveTabIndex(0)
      return
    }
    
    const newTabs = tabs.filter((_, i) => i !== idx)
    let newIndex = activeTabIndex
    
    if (idx === activeTabIndex) {
      newIndex = Math.max(0, activeTabIndex - 1)
    } else if (idx < activeTabIndex) {
      newIndex = Math.max(0, activeTabIndex - 1)
    }
    
    setTabs(newTabs)
    setActiveTabIndex(newIndex)
  }

  const [response, setResponse] = useState(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState('params') // request tabs
  const [resTab, setResTab] = useState('body') // response tabs
  
  // Sidebar State
  const [sidebarTab, setSidebarTab] = useState('history') // 'history' | 'collections'
  const [history, setHistory] = useState([])
  const [collections, setCollections] = useState([])
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [saveCollectionId, setSaveCollectionId] = useState('')
  // Notification / UI-inline collection creator
  const [notifications, setNotifications] = useState([])
  const [creatingCollection, setCreatingCollection] = useState(false)
  const [newCollectionName, setNewCollectionName] = useState('')

  const [darkMode, setDarkMode] = useState(true)
  
  // protocol is stored per-tab
  const PROTOCOLS = ['HTTP', 'WebSocket', 'Socket.IO', 'GraphQL', 'gRPC', 'MQTT']
  const wsMapRef = useRef(new Map())
  const [consoleInput, setConsoleInput] = useState('')

  // Initialize theme and data
  useEffect(() => {
    const savedHistory = localStorage.getItem('postman_history')
    if (savedHistory) setHistory(JSON.parse(savedHistory))
    
    const savedCollections = localStorage.getItem('postman_collections')
    if (savedCollections) setCollections(JSON.parse(savedCollections))

    // Check local storage or system preference
    const savedDark = localStorage.getItem('dark_mode')
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const isDark = savedDark !== null ? savedDark === 'true' : systemDark
    
    setDarkMode(isDark)
    if (isDark) document.body.classList.add('dark')
  }, [])

  useEffect(() => {
    if (response && response.json && resTab === 'body') {
      setTimeout(() => Prism.highlightAll(), 0)
    }
  }, [response, resTab])

  const saveToHistory = (req, res) => {
    const entry = { id: Date.now(), protocol: req.protocol || 'HTTP', method: req.method, url: req.url, params: req.params || [], status: res.status_code, time: new Date().toISOString() }
    const newHistory = [entry, ...history.slice(0, 49)]
    setHistory(newHistory)
    localStorage.setItem('postman_history', JSON.stringify(newHistory))
  }

  // Collections Logic
  function notify(message, level = 'info', ttl = 3000) {
    const id = Date.now() + Math.random()
    setNotifications(n => [...n, { id, message, level }])
    setTimeout(() => setNotifications(n => n.filter(x => x.id !== id)), ttl)
  }

  const createCollection = () => {
    // show inline creator in sidebar
    setCreatingCollection(true)
    setNewCollectionName('')
  }

  const submitNewCollection = () => {
    const name = (newCollectionName || '').trim()
    if (!name) {
      notify('Collection name required', 'error')
      return
    }
    const newCol = { id: Date.now(), name, requests: [] }
    const newCols = [...collections, newCol]
    setCollections(newCols)
    localStorage.setItem('postman_collections', JSON.stringify(newCols))
    setCreatingCollection(false)
    setNewCollectionName('')
    notify(`Collection "${name}" created`, 'success')
    // If user was saving a request, preselect the new collection
    setSaveCollectionId(newCol.id)
  }

  const cancelCreateCollection = () => {
    setCreatingCollection(false)
    setNewCollectionName('')
  }

  const openSaveModal = () => {
    setSaveName(activeTab.name || activeTab.url || 'New Request')
    setSaveCollectionId(collections.length > 0 ? collections[0].id : '')
    setShowSaveModal(true)
  }

  const saveRequestToCollection = () => {
    if (!saveCollectionId) {
      notify('Please create a collection first', 'error')
      return
    }
    const newReq = {
      id: Date.now(),
      name: saveName,
      method: activeTab.method,
      url: activeTab.url,
      headers: activeTab.headers,
      body: activeTab.body,
      params: activeTab.params,
      authType: activeTab.authType,
      authToken: activeTab.authToken,
      protocol: activeTab.protocol
    }
    
    const newCols = collections.map(c => {
      if (c.id === Number(saveCollectionId)) {
        return { ...c, requests: [...c.requests, newReq] }
      }
      return c
    })
    
    setCollections(newCols)
    localStorage.setItem('postman_collections', JSON.stringify(newCols))
    setShowSaveModal(false)
    updateActiveTab({ name: saveName })
  }

  const loadRequest = (req) => {
    updateActiveTab({
      name: req.name,
      method: req.method,
      url: req.url,
      headers: req.headers,
      body: req.body,
      params: req.params,
      authType: req.authType,
      authToken: req.authToken,
      protocol: req.protocol || 'HTTP'
    })
  }

  // Group History by Date
  const historyGroups = useMemo(() => {
    const groups = {}
    history.forEach(h => {
      const date = new Date(h.time).toLocaleDateString()
      if (!groups[date]) groups[date] = []
      groups[date].push(h)
    })
    return groups
  }, [history])

  // Params handling
  function addParam() {
    if (!activeTab) return
    const newTabs = [...tabs]
    newTabs[activeTabIndex] = { ...newTabs[activeTabIndex], params: [...(newTabs[activeTabIndex].params || []), { key: '', value: '' }] }
    setTabs(newTabs)
  }
  function removeParam(idx) {
    if (!activeTab) return
    const newTabs = [...tabs]
    newTabs[activeTabIndex] = { ...newTabs[activeTabIndex], params: newTabs[activeTabIndex].params.filter((_, i) => i !== idx) }
    setTabs(newTabs)
  }
  function updateParam(idx, field, value) {
    if (!activeTab) return
    const newTabs = [...tabs]
    const cur = newTabs[activeTabIndex]
    const newParams = cur.params.map((p, i) => i === idx ? { ...p, [field]: value } : p)
    newTabs[activeTabIndex] = { ...cur, params: newParams }
    setTabs(newTabs)
  }

  const clearHistory = () => {
    setHistory([])
    localStorage.removeItem('postman_history')
  }

  const logsContainerRef = useRef(null)
  function addLog(direction, proto, message, tabId = null) {
    const entry = { id: Date.now(), dir: direction, protocol: proto, message, time: new Date().toISOString() }
    setTabs(prev => prev.map(t => {
      const targetId = tabId || activeTab?.id
      if (t.id === targetId) {
        const nextLogs = [...(t.logs || []), entry]
        if (nextLogs.length > 200) nextLogs.shift()
        return { ...t, logs: nextLogs }
      }
      return t
    }))
  }

  useEffect(() => {
    if (logsContainerRef.current) {
      logsContainerRef.current.scrollTop = logsContainerRef.current.scrollHeight
    }
  }, [activeTab?.logs])

  async function wsConnect() {
    if (!activeTab?.url) { addLog('err','WebSocket','Missing URL'); return }
    const tabId = activeTab.id
    try {
      const wsUrl = activeTab.url.startsWith('ws://') || activeTab.url.startsWith('wss://') ? activeTab.url : activeTab.url.replace(/^http/, 'ws')
      const ws = new WebSocket(wsUrl)
      wsMapRef.current.set(tabId, ws)
      ws.onopen = () => { 
        setTabs(prev => prev.map(t => t.id === tabId ? { ...t, wsConnected: true } : t))
        addLog('info','WebSocket','Connected', tabId) 
      }
      ws.onmessage = (ev) => { addLog('in','WebSocket', ev.data, tabId) }
      ws.onclose = () => { 
        setTabs(prev => prev.map(t => t.id === tabId ? { ...t, wsConnected: false } : t))
        addLog('info','WebSocket','Disconnected', tabId)
        wsMapRef.current.delete(tabId)
      }
      ws.onerror = (e) => { addLog('err','WebSocket', 'Connection error', tabId) }
    } catch (e) {
      addLog('err','WebSocket', String(e), tabId)
    }
  }

  function wsDisconnect() {
    const tabId = activeTab?.id
    if (!tabId) return
    try {
      const ws = wsMapRef.current.get(tabId)
      if (ws) ws.close()
      // State update happens in onclose
    } catch (e) {
      addLog('err','WebSocket',String(e), tabId)
    }
  }

  async function wsSendMessage(msg) {
    const tabId = activeTab?.id
    if (!tabId) return
    try {
      const ws = wsMapRef.current.get(tabId)
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        addLog('err','WebSocket','Not connected', tabId)
        return
      }
      ws.send(msg)
      addLog('out','WebSocket',msg, tabId)
    } catch (e) {
      addLog('err','WebSocket',String(e), tabId)
    }
  }

  async function send() {
    // Behavior depends on protocol
    if (activeTab?.protocol === 'WebSocket') {
      if (!activeTab.wsConnected) {
        await wsConnect()
      }
      // If there is console input, send that, otherwise send body
      const msg = consoleInput || activeTab?.body
      if (msg) {
        await wsSendMessage(msg)
      }
      return
    }

    if (activeTab?.protocol !== 'HTTP') {
      addLog('err', activeTab?.protocol || 'Unknown', 'Unsupported protocol in this demo')
      return
    }

    setLoading(true)
    setResponse(null)
    
    // Construct Headers
    let finalHeaders = '{}'
    try {
      const headerObj = JSON.parse(activeTab?.headers || '{}')
      if (activeTab?.authType === 'bearer' && activeTab?.authToken) {
        headerObj['Authorization'] = `Bearer ${activeTab.authToken}`
      }
      finalHeaders = JSON.stringify(headerObj)
    } catch (e) {
      alert("Invalid JSON in Headers")
      setLoading(false)
      return
    }

    try {
      const paramsPayload = (activeTab?.params || []).filter(p => p.key && p.key.trim() !== '')
      const paramsStr = paramsPayload.length ? JSON.stringify(paramsPayload) : ''
      addLog('out','HTTP', `${activeTab?.method} ${activeTab?.url}`)
      const res = await pytron.send_request(activeTab?.method || 'GET', activeTab?.url, finalHeaders, activeTab?.body || '', paramsStr)
      setResponse(res)
      setResTab('body')
      saveToHistory({ method: activeTab?.method, url: activeTab?.url, params: paramsPayload, protocol: activeTab?.protocol }, res)
      addLog('in','HTTP', `${res.status_code} ${res.reason || ''}`)
    } catch (err) {
      setResponse({ ok: false, error: String(err), status_code: 0 })
      addLog('err','HTTP', String(err))
    } finally {
      setLoading(false)
    }
  }

  function copyRaw() {
    if (!response) return
    const text = response.json ? JSON.stringify(response.json, null, 2) : response.text
    navigator.clipboard?.writeText(text)
  }

  function toggleDarkMode() {
    const newDark = !darkMode
    setDarkMode(newDark)
    localStorage.setItem('dark_mode', newDark)
    document.body.classList.toggle('dark', newDark)
  }

  // Small JSON tree renderer used for `visualize` output
  function JsonTreeWrapper({ data }) {
    return (
      <div className="json-tree">
        <JsonNode name={null} data={data} path="root" depth={0} />
      </div>
    )
  }

  function JsonNode({ name, data, path, depth = 0 }) {
    const [open, setOpen] = useState(true)
    const isObj = data && typeof data === 'object'
    const isArray = Array.isArray(data)

    const toggle = (e) => { e?.stopPropagation(); setOpen(v => !v) }

    const renderValue = (val) => {
      if (val === null) return <span className="node-value">null</span>
      if (typeof val === 'string') return <span className="node-value">"{val}"</span>
      if (typeof val === 'number' || typeof val === 'boolean') return <span className="node-value">{String(val)}</span>
      return <span className="node-value">{String(val)}</span>
    }

    if (!isObj) {
      return (
        <div className="json-node" style={{ paddingLeft: depth * 12 }}>
          {name !== null && <span className="node-key">{name}:&nbsp;</span>} {renderValue(data)}
        </div>
      )
    }

    const keys = isArray ? data.map((v, i) => i) : Object.keys(data)

    return (
      <div className="json-node" style={{ paddingLeft: depth * 12 }}>
        <div className="node-label" onClick={toggle}>
          <span className="node-toggle">{open ? '▾' : '▸'}</span>
          {name !== null && <span className="node-key">{name}</span>}
          <span className="node-type">{isArray ? `[${data.length}]` : `{${keys.length}}`}</span>
        </div>
        {open && (
          <div className="node-children">
            {keys.map((k, i) => (
              <JsonNode key={i} name={isArray ? k : k} data={isArray ? data[k] : data[k]} path={`${path}.${k}`} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    )
  }


  // Dynamic Styles
  const methodColor = METHOD_COLORS[activeTab?.method] || '#666'
  // quick helpers for response
  const responseContentType = response && response.headers && (response.headers['content-type'] || response.headers['Content-Type'] || '')
  const isHtmlPreview = responseContentType && responseContentType.includes('text/html')

  return (
    <div className="app-container">
      {/* Notifications */}
      <div className="notifications">
        {notifications.map(n => (
          <div key={n.id} className={`notification ${n.level}`}>
            {n.message}
          </div>
        ))}
      </div>
      {/* --- Sidebar --- */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="flex-row">
            <Zap className="logo-icon" size={20} />
            <h3>Requests Studio</h3>
          </div>
          <div className="flex-row">
            <button className="icon-btn sm" onClick={createCollection} title="New Collection"><Plus size={16} /></button>
            <button className="icon-btn sm" onClick={toggleDarkMode} title="Toggle Theme">
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
        
        <div className="sidebar-tabs">
          <div className={`sidebar-tab ${sidebarTab === 'history' ? 'active' : ''}`} onClick={() => setSidebarTab('history')}>History</div>
          <div className={`sidebar-tab ${sidebarTab === 'collections' ? 'active' : ''}`} onClick={() => setSidebarTab('collections')}>Collections</div>
        </div>

        <div className="sidebar-content">
          {creatingCollection && sidebarTab === 'collections' && (
            <div style={{padding: 12, display: 'flex', gap: 8, alignItems: 'center'}}>
              <input autoFocus placeholder="New collection name" value={newCollectionName} onChange={e => setNewCollectionName(e.target.value)} style={{flex: 1, padding: '6px 8px', borderRadius: 4, border: '1px solid var(--border-color)', background: 'var(--input-bg)', color: 'var(--text-primary)'}} />
              <button className="send-btn" onClick={submitNewCollection} style={{height: 36}}>Create</button>
              <button className="icon-btn sm" onClick={cancelCreateCollection}><X size={14} /></button>
            </div>
          )}
          {sidebarTab === 'history' && (
            <div className="history-list">
              {Object.keys(historyGroups).length === 0 && <div className="empty-state" style={{padding: 20, textAlign: 'center', color: 'var(--text-secondary)'}}>No history yet</div>}
              {Object.keys(historyGroups).map(date => (
                <div key={date}>
                  <div className="history-date-group">{date}</div>
                  {historyGroups[date].map(entry => (
                    <div key={entry.id} className="history-item" onClick={() => loadRequest(entry)}>
                      <span className="badge" style={{color: METHOD_COLORS[entry.method] || 'var(--text-secondary)'}}>{entry.method || entry.protocol}</span>
                      <span className="url-truncate">{entry.url}</span>
                    </div>
                  ))}
                </div>
              ))}
              {history.length > 0 && (
                <button className="clear-btn" onClick={clearHistory}><Trash2 size={14} /> Clear History</button>
              )}
            </div>
          )}

          {sidebarTab === 'collections' && (
            <div className="history-list">
              {collections.length === 0 && <div className="empty-state" style={{padding: 20, textAlign: 'center', color: 'var(--text-secondary)'}}>No collections</div>}
              {collections.map(col => (
                <div key={col.id}>
                  <div className="collection-item" style={{fontWeight: 600}}>
                    <Folder size={16} className="folder-icon" /> {col.name}
                  </div>
                  {col.requests.map(req => (
                    <div key={req.id} className="history-item" style={{paddingLeft: 32}} onClick={() => loadRequest(req)}>
                      <span className="badge" style={{color: METHOD_COLORS[req.method]}}>{req.method}</span>
                      <span className="url-truncate">{req.name}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* --- Main Content --- */}
      <div className="main-content">
        
        {/* Top Bar (Tabs) */}
        <div className="top-bar">
          <div className="request-tabs" style={{flex: 1, overflowX: 'auto'}}>
            {tabs.map((t, i) => (
              <div key={t.id} className={`request-tab ${i === activeTabIndex ? 'active' : ''}`} onClick={() => setActiveTabIndex(i)}>
                <span className="tab-title" style={{color: METHOD_COLORS[t.method]}}>{t.method}</span>
                <span className="tab-title">{t.name || t.url || 'Untitled'}</span>
                <button className="icon-btn sm" onClick={(e) => { e.stopPropagation(); closeTab(i) }}><X size={12} /></button>
              </div>
            ))}
            <button className="icon-btn sm" onClick={addTab}><Plus size={14} /></button>
          </div>
        </div>

        {/* Request Area */}
        <div className="request-area">
          
          {/* Address Bar */}
          <div className="address-bar-row">
            <div className="url-group">
              <select 
                className="method-select" 
                value={activeTab?.method || 'GET'}
                onChange={e => updateActiveTab({ method: e.target.value })}
                style={{ color: METHOD_COLORS[activeTab?.method] || methodColor }}
                disabled={activeTab?.protocol !== 'HTTP'}
              >
                {Object.keys(METHOD_COLORS).map(m => <option key={m} value={m}>{m}</option>)}
              </select>
              <input 
                className="url-input" 
                placeholder={activeTab?.protocol === 'WebSocket' ? 'wss://example.com/socket' : 'Enter request URL'}
                value={activeTab?.url || ''} 
                onChange={e => updateActiveTab({ url: e.target.value })} 
              />
            </div>
            
            {activeTab?.protocol === 'WebSocket' ? (
               <button className="send-btn" onClick={() => activeTab.wsConnected ? wsDisconnect() : wsConnect()}>
                 {activeTab.wsConnected ? 'Disconnect' : 'Connect'}
               </button>
            ) : (
              <button className="send-btn" onClick={send} disabled={loading || !activeTab?.url}>
                {loading ? <span className="loader"></span> : 'Send'}
              </button>
            )}
            
            <button className="save-btn" onClick={openSaveModal}>
              <Save size={16} /> Save
            </button>
          </div>

          {/* Request Config Tabs */}
          <div className="req-config-tabs">
            {['params', 'auth', 'headers', 'body'].map(t => (
              <button key={t} className={`req-config-tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            {tab === 'params' && (
              <div className="params-panel" style={{padding: 0}}>
                <table className="params-table">
                  <thead>
                    <tr>
                      <th>Key</th>
                      <th>Value</th>
                      <th style={{width: 40}}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeTab?.params || []).map((p, i) => (
                      <tr key={i}>
                        <td><input placeholder="Key" value={p.key} onChange={e => updateParam(i, 'key', e.target.value)} /></td>
                        <td><input placeholder="Value" value={p.value} onChange={e => updateParam(i, 'value', e.target.value)} /></td>
                        <td><button className="icon-btn sm" onClick={() => removeParam(i)}><X size={12} /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button className="icon-btn sm" style={{marginTop: 8}} onClick={addParam}>+ Add Param</button>
              </div>
            )}

            {tab === 'auth' && (
              <div className="auth-config" style={{padding: 0}}>
                <div className="form-row">
                  <label>Type</label>
                  <select value={activeTab?.authType || 'none'} onChange={e => updateActiveTab({ authType: e.target.value })}>
                    <option value="none">No Auth</option>
                    <option value="bearer">Bearer Token</option>
                  </select>
                </div>
                {activeTab?.authType === 'bearer' && (
                  <div className="form-row">
                    <label>Token</label>
                    <input type="password" value={activeTab?.authToken || ''} onChange={e => updateActiveTab({ authToken: e.target.value })} placeholder="Enter JWT..." />
                  </div>
                )}
              </div>
            )}

            {tab === 'headers' && (
              <textarea className="code-editor" value={activeTab?.headers || ''} onChange={e => updateActiveTab({ headers: e.target.value })} spellCheck="false" style={{border: '1px solid var(--border-color)', borderRadius: 4}} />
            )}
            
            {tab === 'body' && (
              <textarea className="code-editor" value={activeTab?.body || ''} onChange={e => updateActiveTab({ body: e.target.value })} placeholder="{}" spellCheck="false" style={{border: '1px solid var(--border-color)', borderRadius: 4}} />
            )}
          </div>

          {/* Response Pane */}
          <div className="response-pane">
            <div className="response-header" style={{padding: '0 0 8px 0', background: 'transparent', borderBottom: 'none'}}>
              <div className="req-config-tabs" style={{marginBottom: 0, borderBottom: 'none', gap: 16}}>
                {['body', 'headers', 'visualize'].map(t => (
                   <button key={t} className={`req-config-tab ${resTab === t ? 'active' : ''}`} onClick={() => setResTab(t)}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
              <div className="meta-info">
                {response && (
                  <>
                    <span className={`status-badge ${response.ok ? 'success' : 'error'}`}>
                      {response.status_code || 'ERR'}
                    </span>
                    <span className="meta-metric">{response.elapsed ? `${(response.elapsed * 1000).toFixed(0)}ms` : ''}</span>
                  </>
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
                     response.json 
                      ? <pre className="language-json"><code>{JSON.stringify(response.json, null, 2)}</code></pre>
                      : <pre className="text-viewer">{response.text}</pre>
                   )}
                   {resTab === 'headers' && (
                     <pre className="language-json"><code>{JSON.stringify(response.headers, null, 2)}</code></pre>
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

        </div>

        {/* Console Drawer */}
        <div className="console-drawer">
          <div className="response-header" style={{padding: '8px 16px', minHeight: 36}}>
            <div className="flex-row">
              <span style={{fontSize: '0.8rem', fontWeight: 600}}>Console</span>
              <span style={{fontSize: '0.75rem', color: 'var(--text-secondary)'}}>{activeTab?.protocol}</span>
            </div>
            <button className="icon-btn sm" onClick={() => updateActiveTab({ logs: [] })} title="Clear Console"><Trash2 size={14} /></button>
          </div>
          <div className="console-logs" ref={logsContainerRef} style={{flex: 1, borderRadius: 0, margin: 0}}>
            {(activeTab?.logs || []).length === 0 && <div className="placeholder-msg" style={{padding: 20}}>Console is empty</div>}
            {(activeTab?.logs || []).map(log => (
              <div key={log.id} className={`console-log ${log.dir}`}>
                <div className="log-meta" style={{minWidth: 140}}>{log.time.split('T')[1].split('.')[0]}</div>
                <div className="log-msg">{log.message}</div>
              </div>
            ))}
          </div>
          {activeTab?.protocol === 'WebSocket' && (
            <div style={{padding: 8, borderTop: '1px solid var(--border-color)', display: 'flex', gap: 8}}>
              <input className="console-input" style={{flex: 1}} placeholder="Message..." value={consoleInput} onChange={e => setConsoleInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') wsSendMessage(consoleInput) }} />
              <button className="icon-btn" onClick={() => wsSendMessage(consoleInput)}>Send</button>
            </div>
          )}
        </div>

      </div>

      {/* Save Modal */}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Save Request</h3>
            <div className="form-row">
              <label>Request Name</label>
              <input value={saveName} onChange={e => setSaveName(e.target.value)} />
            </div>
            <div className="form-row" style={{marginTop: 12}}>
              <label>Add to Collection</label>
              <select value={saveCollectionId} onChange={e => setSaveCollectionId(e.target.value)}>
                <option value="" disabled>Select a collection</option>
                {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {collections.length === 0 && <div style={{fontSize: '0.8rem', color: 'orange', marginTop: 4}}>No collections found. Create one in the sidebar first.</div>}
            </div>
            <div className="modal-actions">
              <button className="icon-btn" onClick={() => setShowSaveModal(false)}>Cancel</button>
              <button className="send-btn" onClick={saveRequestToCollection} style={{padding: '0 16px', height: 36}}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}