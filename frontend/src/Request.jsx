import { useState, useMemo, useEffect, useRef } from 'react'
import pytron from 'pytron-client'
import { Send, Copy, History, Settings, Moon, Sun, Zap, Trash2, X, Save, Folder, Plus, ChevronRight, ChevronDown } from 'lucide-react'
import Prism from 'prismjs'
import 'prismjs/themes/prism-tomorrow.css' // Use a darker theme for code
import './App.css'
import Notifications from './Notifications'
import Sidebar from './Sidebar'
import AddressBar from './AddressBar'
import ResponseViewer from './ResponseViewer'
import ConsoleDrawer from './ConsoleDrawer'

const METHOD_COLORS = {
  GET: '#10b981',    // Emerald
  POST: '#3b82f6',   // Blue
  PUT: '#f59e0b',    // Amber
  PATCH: '#8b5cf6',  // Violet
  DELETE: '#ef4444', // Red
}

export default function Request() {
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
  const [advancedMode, setAdvancedMode] = useState(false)
  const [timeoutValue, setTimeoutValue] = useState(30)
  const [retries, setRetries] = useState(1)
  const [raiseForStatus, setRaiseForStatus] = useState(false)
  
  // protocol is stored per-tab
  const PROTOCOLS = ['HTTP', 'WebSocket', 'Socket.IO', 'GraphQL', 'gRPC', 'MQTT']
  const wsMapRef = useRef(new Map())
  const [consoleInput, setConsoleInput] = useState('')

  // Initialize theme and data
  useEffect(() => {
    const savedHistory = localStorage.getItem('postman_history')
    if (savedHistory) setHistory(JSON.parse(savedHistory))
    // Load collections from backend (SQLite)
    (async () => {
      try {
        const cols = await pytron.get_collections()
        if (Array.isArray(cols)) setCollections(cols)
      } catch (e) {
        console.warn('Failed to load collections from backend', e)
        const savedCollections = localStorage.getItem('postman_collections')
        if (savedCollections) setCollections(JSON.parse(savedCollections))
      }
    })()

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
    // Create collection on backend
    ;(async () => {
      try {
        const res = await pytron.add_collection(name)
        if (res && res.id) {
          const newCols = [...collections, res]
          setCollections(newCols)
          setCreatingCollection(false)
          setNewCollectionName('')
          notify(`Collection "${name}" created`, 'success')
          setSaveCollectionId(res.id)
        }
      } catch (e) {
        notify('Failed to create collection', 'error')
      }
    })()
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
    // Persist request to backend
    ;(async () => {
      try {
        const cId = Number(saveCollectionId)
        const res = await pytron.add_request_to_collection(cId, newReq)
        if (res && res.ok) {
          // reload collections from backend to stay in sync
          const cols = await pytron.get_collections()
          if (Array.isArray(cols)) setCollections(cols)
          setShowSaveModal(false)
          updateActiveTab({ name: saveName })
        } else {
          notify('Failed to save request to collection', 'error')
        }
      } catch (e) {
        notify('Failed to save request to collection', 'error')
      }
    })()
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
      addLog('info','HTTP', `Sending ${activeTab?.method} ${activeTab?.url} ${advancedMode ? '(advanced)' : ''}`)
      const paramsPayload = (activeTab?.params || []).filter(p => p.key && p.key.trim() !== '')
      const paramsStr = paramsPayload.length ? JSON.stringify(paramsPayload) : ''
      addLog('out','HTTP', `${activeTab?.method} ${activeTab?.url}`)
      let res
      if (advancedMode) {
        res = await pytron.send_request_advanced(activeTab?.method || 'GET', activeTab?.url, finalHeaders, activeTab?.body || '', paramsStr, timeoutValue, true, retries, raiseForStatus)
      } else {
        res = await pytron.send_request(activeTab?.method || 'GET', activeTab?.url, finalHeaders, activeTab?.body || '', paramsStr)
      }
      setResponse(res)
      setResTab('body')
      saveToHistory({ method: activeTab?.method, url: activeTab?.url, params: paramsPayload, protocol: activeTab?.protocol }, res)
      addLog('in','HTTP', `${res.status_code} ${res.reason || ''}`)
      if (res && !res.ok) {
        addLog('err','HTTP', res.error || 'Request failed')
      }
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

  function handleUpdateResponse(updated) {
    setResponse(updated)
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
      <Notifications notifications={notifications} />
      <Sidebar
        sidebarTab={sidebarTab}
        setSidebarTab={setSidebarTab}
        creatingCollection={creatingCollection}
        newCollectionName={newCollectionName}
        setNewCollectionName={setNewCollectionName}
        submitNewCollection={submitNewCollection}
        cancelCreateCollection={cancelCreateCollection}
        createCollection={createCollection}
        toggleDarkMode={toggleDarkMode}
        darkMode={darkMode}
        collections={collections}
        historyGroups={historyGroups}
        loadRequest={loadRequest}
        history={history}
        clearHistory={clearHistory}
      />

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
          <AddressBar
            activeTab={activeTab}
            updateActiveTab={updateActiveTab}
            wsConnect={wsConnect}
            wsDisconnect={wsDisconnect}
            send={send}
            loading={loading}
            openSaveModal={openSaveModal}
            advancedMode={advancedMode}
            setAdvancedMode={setAdvancedMode}
            timeout={timeoutValue}
            setTimeoutValue={setTimeoutValue}
            retries={retries}
            setRetries={setRetries}
            raiseForStatus={raiseForStatus}
            setRaiseForStatus={setRaiseForStatus}
          />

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
          <ResponseViewer
            response={response}
            resTab={resTab}
            setResTab={setResTab}
            JsonTreeWrapper={JsonTreeWrapper}
            isHtmlPreview={isHtmlPreview}
            copyRaw={copyRaw}
            onUpdateResponse={handleUpdateResponse}
          />

        </div>

        {/* Console Drawer */}
        <ConsoleDrawer
          activeTab={activeTab}
          logsContainerRef={logsContainerRef}
          updateActiveTab={updateActiveTab}
          wsSendMessage={wsSendMessage}
          consoleInput={consoleInput}
          setConsoleInput={setConsoleInput}
        />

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
