import { useState, useEffect, useMemo, useRef } from 'react'
import pytron from 'pytron-client'
import {
  Plus, Save, Zap, X, Terminal, Send, Check, Code
} from 'lucide-react'
import Prism from 'prismjs'
import 'prismjs/themes/prism-tomorrow.css'

import { ResponsePreview } from './components/ResponsePreview'
import { KeyValueTable } from './components/Shared'
import { Sidebar } from './components/Sidebar'
import { AddressBar } from './components/AddressBar'
import { RequestConfig } from './components/RequestConfig'
import { WelcomeBoard } from './components/WelcomeBoard'
import { CodeGeneratorModal } from './components/CodeGeneratorModal'

const METHOD_COLORS = {
  GET: '#00f5d4',    // Success/Emerald
  POST: '#9d4edd',   // Primary/Purple
  PUT: '#ff9e00',    // Accent/Gold
  PATCH: '#bc8cff',
  DELETE: '#f15bb5', // Danger/Pink
  OPTIONS: '#666',
}

export default function Studio() {
  // --- Initializers ---
  const createNewTab = (data = {}) => {
    // If it's from history, some fields are in request_data
    const r = data.request_data || {}
    let headers = data.headers || r.headers || [{ key: 'Content-Type', value: 'application/json', enabled: true }]
    if (typeof headers === 'string') {
      try {
        const parsed = JSON.parse(headers)
        headers = Object.entries(parsed).map(([key, value]) => ({ key, value, enabled: true }))
      } catch (e) { headers = [] }
    }

    let params = data.params || r.params || [{ key: '', value: '', enabled: true }]
    if (typeof params === 'string') {
      try {
        const parsed = JSON.parse(params)
        params = Object.entries(parsed).map(([key, value]) => ({ key, value, enabled: true }))
      } catch (e) { params = [] }
    }

    return {
      id: Date.now() + Math.random(),
      name: data.name || r.name || 'New Request',
      method: data.method || r.method || 'GET',
      url: data.url || r.url || '',
      headers: Array.isArray(headers) ? headers : [],
      params: Array.isArray(params) ? params : [],
      body: data.body || r.body || '',
      bodyType: data.bodyType || r.bodyType || 'json',
      auth: data.auth || r.auth || { type: 'none', config: {} },
      response: data.response_data || null,
      loading: false,
      activeSubTab: 'params',
      responseTab: 'Body',
      logs: [],
      wsConnected: false,
      preScript: data.preScript || r.preScript || '',
      postScript: data.postScript || r.postScript || '',
      protocol: data.protocol || r.protocol || 'HTTP',
      gqlQuery: data.gqlQuery || r.gqlQuery || '',
      gqlVariables: data.gqlVariables || r.gqlVariables || '',
      rpcMethod: data.rpcMethod || r.rpcMethod || '',
      rpcParams: data.rpcParams || r.rpcParams || '',
    }
  }

  const createNewServerRoute = () => ({
    id: Date.now(),
    path: '/',
    method: 'GET',
    status: 200,
    body: '{"message": "Hello from Request Studio!"}',
    headers: { 'Content-Type': 'application/json' },
    script: ''
  })


  // --- State ---
  const [tabs, setTabs] = useState(() => {
    try {
      const saved = localStorage.getItem('requests_studio_tabs')
      if (saved) return JSON.parse(saved)
    } catch { }
    return [createNewTab()]
  })
  const [activeTabIndex, setActiveTabIndex] = useState(() => {
    try {
      const saved = localStorage.getItem('requests_studio_active_tab')
      if (saved) return parseInt(saved) || 0
    } catch { }
    return 0
  })
  const [collections, setCollections] = useState([])
  const [environments, setEnvironments] = useState([])
  const [activeEnvId, setActiveEnvId] = useState(null)
  const [history, setHistory] = useState([])
  const [sidebarTab, setSidebarTab] = useState('collections')
  const [showConsole, setShowConsole] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [sidebarSearch, setSidebarSearch] = useState('')
  const [curlCopied, setCurlCopied] = useState(false)

  // Modals
  const [activeModal, setActiveModal] = useState(null) // { title, label, value, onConfirm }
  const [showSaveModal, setShowSaveModal] = useState(false)
  const [showLoadModal, setShowLoadModal] = useState(false)
  const [showCodeModal, setShowCodeModal] = useState(false)
  const [loadOptions, setLoadOptions] = useState({ count: 50, concurrency: 10 })
  const [loadResults, setLoadResults] = useState(null)
  const [loadRunning, setLoadRunning] = useState(false)
  const [loadConsent, setLoadConsent] = useState(false)
  const [isProxyActive, setIsProxyActive] = useState(false)
  const [capturedRequests, setCapturedRequests] = useState([])
  const [targetColId, setTargetColId] = useState(null)

  const activeTab = tabs[activeTabIndex]
  const logsContainerRef = useRef(null)

  // --- Initialize ---
  useEffect(() => {
    async function init() {
      try {
        const [loadedCollections, loadedEnvs, loadedHistory] = await Promise.all([
          pytron.get_collections(),
          pytron.get_environments(),
          pytron.get_history(50)
        ])
        setCollections(loadedCollections)
        setEnvironments(loadedEnvs)
        setHistory(loadedHistory)

        const active = loadedEnvs.find(e => e.is_active)
        if (active) setActiveEnvId(active.id)

        // Check if proxy is active
        pytron.is_proxy_running && pytron.is_proxy_running().then(setIsProxyActive).catch(() => { })

        pytron.on('request_captured', (data) => {
          setCapturedRequests(prev => [data, ...prev].slice(0, 100))
        })
      } catch (err) {
        if (!localStorage.getItem('requests_studio_tabs')) {
          setTabs([createNewTab()])
        }
      }
    }
    init()
  }, [])

  useEffect(() => {
    localStorage.setItem('requests_studio_tabs', JSON.stringify(tabs))
  }, [tabs])

  useEffect(() => {
    localStorage.setItem('requests_studio_active_tab', activeTabIndex)
  }, [activeTabIndex])

  const activeEnv = useMemo(() => environments.find(e => e.id === activeEnvId), [environments, activeEnvId])

  const filteredHistory = useMemo(() => {
    if (!sidebarSearch) return history
    const q = sidebarSearch.toLowerCase()
    return history.filter(h => h.url?.toLowerCase().includes(q) || h.method?.toLowerCase().includes(q))
  }, [history, sidebarSearch])

  const filteredCollections = useMemo(() => {
    if (!sidebarSearch) return collections
    const q = sidebarSearch.toLowerCase()
    return collections.map(col => ({
      ...col,
      requests: (col.requests || []).filter(r => r.name?.toLowerCase().includes(q) || r.url?.toLowerCase().includes(q))
    })).filter(col => col.name.toLowerCase().includes(q) || col.requests.length > 0)
  }, [collections, sidebarSearch])

  // --- Helpers ---
  const updateActiveTab = (partial) => {
    setTabs(prev => {
      const next = [...prev]
      if (next[activeTabIndex]) {
        next[activeTabIndex] = { ...next[activeTabIndex], ...partial }
      }
      return next
    })
  }

  const deleteHistoryItem = async (e, id) => {
    e.stopPropagation()
    await pytron.delete_history_item(id)
    setHistory(prev => prev.filter(h => h.id !== id))
  }

  const clearHistory = () => {
    setActiveModal({
      title: 'Clear History',
      message: 'Are you sure you want to delete all history records? This cannot be undone.',
      onConfirm: async () => {
        await pytron.clear_history()
        setHistory([])
      }
    })
  }

  const addLog = (dir, msg, tabId = null) => {
    const entry = { id: Date.now(), dir, msg, time: new Date().toLocaleTimeString() }
    const targetId = tabId || activeTab?.id
    setTabs(prev => prev.map(t => {
      if (t.id === targetId) {
        const nextLogs = [...(t.logs || []), entry].slice(-100)
        return { ...t, logs: nextLogs }
      }
      return t
    }))
  }

  // --- Request Logic ---
  const sendRequest = async () => {
    if (!activeTab || !activeTab.url) return

    if (activeTab.protocol === 'WebSocket') {
      handleWSConnect()
      return
    }

    if (activeTab.protocol === 'GRPC') {
      handleGRPCSend()
      return
    }

    updateActiveTab({ loading: true, response: null })
    let vars = { ...(activeEnv?.variables || {}) }
    let currentHeaders = (activeTab.headers || []).filter(h => h.enabled && h.key).reduce((acc, h) => ({ ...acc, [h.key]: h.value }), {})
    let currentParams = (activeTab.params || []).filter(p => p.enabled && p.key).reduce((acc, p) => ({ ...acc, [p.key]: p.value }), {})
    let currentBody = activeTab.body

    if (activeTab.bodyType === 'graphql') {
      currentHeaders['Content-Type'] = 'application/json'
      try {
        currentBody = JSON.stringify({
          query: activeTab.gqlQuery,
          variables: JSON.parse(activeTab.gqlVariables || '{}')
        })
      } catch (e) {
        addLog('err', 'Invalid GraphQL variables JSON')
      }
    } else if (activeTab.bodyType === 'rpc') {
      currentHeaders['Content-Type'] = 'application/json'
      try {
        currentBody = JSON.stringify({
          jsonrpc: "2.0",
          method: activeTab.rpcMethod,
          params: JSON.parse(activeTab.rpcParams || '[]'),
          id: Date.now()
        })
      } catch (e) {
        addLog('err', 'Invalid RPC params JSON')
      }
    }

    try {
      // --- Pre-Request Script ---
      if (activeTab.preScript) {
        addLog('info', 'Running Pre-request script...')
        const preResult = await pytron.execute_script(activeTab.preScript, {
          headers: currentHeaders,
          params: currentParams,
          body: currentBody,
          variables: vars
        })
        if (preResult.success) {
          currentHeaders = preResult.headers
          currentParams = preResult.params
          currentBody = preResult.body
          vars = preResult.variables
          if (preResult.logs) preResult.logs.forEach(msg => addLog('script', msg))
        } else {
          addLog('err', `Pre-script error: ${preResult.error}`)
        }
      }

      const start = Date.now()

      if (activeTab.auth.type === 'bearer') currentHeaders['Authorization'] = `Bearer ${activeTab.auth.config.token || ''}`
      else if (activeTab.auth.type === 'basic') {
        const auth = btoa(`${activeTab.auth.config.user || ''}:${activeTab.auth.config.pass || ''}`)
        currentHeaders['Authorization'] = `Basic ${auth}`
      }

      addLog('out', `${activeTab.method} ${activeTab.url}`)

      const [subUrl, subHeaders, subBody] = await Promise.all([
        pytron.substitute_variables(activeTab.url, vars),
        pytron.substitute_variables(JSON.stringify(currentHeaders), vars),
        pytron.substitute_variables(currentBody, vars)
      ])

      const result = await pytron.send_request_advanced(
        activeTab.method,
        subUrl,
        subHeaders,
        subBody,
        JSON.stringify(Object.entries(currentParams).map(([key, value]) => ({ key, value, enabled: true })))
      )

      const elapsed = Date.now() - start
      updateActiveTab({ loading: false, response: { ...result, elapsed } })
      addLog('in', `${result.status_code} ${result.reason || ''}`)

      // --- Post-Response Script ---
      if (activeTab.postScript) {
        addLog('info', 'Running Post-response script...')
        const postResult = await pytron.execute_script(activeTab.postScript, {
          headers: currentHeaders,
          params: currentParams,
          body: currentBody,
          variables: vars,
          response: result
        })
        if (postResult.success) {
          vars = postResult.variables
          if (postResult.logs) postResult.logs.forEach(msg => addLog('script', msg))

          // If variables were updated, we might want to save them back to the environment
          if (activeEnvId) {
            const updatedEnv = { ...activeEnv, variables: vars }
            pytron.save_environment(updatedEnv).then(newEnv => {
              setEnvironments(prev => prev.map(e => e.id === newEnv.id ? newEnv : e))
            })
          }
        } else {
          addLog('err', `Post-script error: ${postResult.error}`)
        }
      }

      await pytron.add_history({
        method: activeTab.method,
        url: activeTab.url,
        status_code: result.status_code,
        elapsed_ms: elapsed,
        request_data: {
          headers: activeTab.headers,
          params: activeTab.params,
          body: activeTab.body,
          auth: activeTab.auth,
          preScript: activeTab.preScript,
          postScript: activeTab.postScript,
          protocol: activeTab.protocol,
          bodyType: activeTab.bodyType,
          gqlQuery: activeTab.gqlQuery,
          gqlVariables: activeTab.gqlVariables,
          rpcMethod: activeTab.rpcMethod,
          rpcParams: activeTab.rpcParams,
          grpcMethod: activeTab.grpcMethod
        },
        response_data: result
      })
      setHistory(await pytron.get_history(50))
    } catch (err) {
      updateActiveTab({ loading: false, response: { ok: false, error: String(err), status_code: 0 } })
      addLog('err', String(err))
    }
  }

  const handleGRPCSend = async () => {
    updateActiveTab({ loading: true, response: null })
    const vars = { ...(activeEnv?.variables || {}) }
    try {
      const subUrl = await pytron.substitute_variables(activeTab.url, vars)
      const subMethod = await pytron.substitute_variables(activeTab.grpcMethod, vars)
      const subBody = await pytron.substitute_variables(activeTab.bodyType === 'rpc' ? JSON.stringify({ jsonrpc: "2.0", method: activeTab.rpcMethod, params: JSON.parse(activeTab.rpcParams || '[]'), id: Date.now() }) : activeTab.body, vars)

      addLog('out', `GRPC CALL ${subMethod} @ ${subUrl}`)
      const start = Date.now()
      const result = await pytron.send_grpc_request(subUrl, subMethod, subBody)
      const elapsed = Date.now() - start

      updateActiveTab({ loading: false, response: { ...result, elapsed } })
      if (result.ok) addLog('in', `GRPC OK`)
      else addLog('err', `GRPC Error: ${result.error}`)
    } catch (e) {
      updateActiveTab({ loading: false })
      addLog('err', String(e))
    }
  }

  // --- WebSocket Logic ---
  const wsRef = useRef({})
  const handleWSConnect = () => {
    const tabId = activeTab.id
    if (activeTab.wsConnected) {
      wsRef.current[tabId]?.close()
      return
    }

    try {
      const ws = new WebSocket(activeTab.url)
      wsRef.current[tabId] = ws
      addLog('info', `Connecting to ${activeTab.url}...`)

      ws.onopen = () => {
        updateActiveTab({ wsConnected: true })
        addLog('info', 'WebSocket Connected')
      }
      ws.onmessage = (e) => addLog('in', e.data)
      ws.onclose = () => {
        updateActiveTab({ wsConnected: false })
        addLog('info', 'WebSocket Disconnected')
      }
      ws.onerror = (e) => addLog('err', 'WebSocket Error')
    } catch (e) {
      addLog('err', String(e))
    }
  }

  const sendWSMessage = (msg) => {
    const ws = wsRef.current[activeTab?.id]
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(msg)
      addLog('out', msg)
    }
  }

  const copyAsCurl = () => {
    if (!activeTab) return
    const headersObj = {};
    (activeTab.headers || []).filter(h => h.enabled && h.key).forEach(h => { headersObj[h.key] = h.value })
    let curl = `curl -X ${activeTab.method} '${activeTab.url}'`
    Object.entries(headersObj).forEach(([k, v]) => { curl += ` \\\n  -H '${k}: ${v}'` })
    if (activeTab.body && ['POST', 'PUT', 'PATCH'].includes(activeTab.method)) {
      curl += ` \\\n  -d '${activeTab.body.replace(/'/g, "'\\''")}' `
    }
    navigator.clipboard?.writeText(curl).then(() => {
      setCurlCopied(true)
      setTimeout(() => setCurlCopied(false), 2000)
    })
  }

  const onExportCollection = async (col) => {
    try {
      const path = await pytron.dialog_save_file('Export Collection', '', `${col.name}.json`, ['json'])
      if (path) {
        const cleanCol = { name: col.name, requests: col.requests }
        const res = await pytron.write_json_file(path, cleanCol)
        if (res.ok) {
          pytron.notify('Export Successful', `Collection exported to ${path}`)
        } else {
          pytron.notify('Export Failed', res.error)
        }
      }
    } catch (e) {
      console.error(e)
    }
  }

  const onImportCollection = async () => {
    try {
      const path = await pytron.dialog_open_file('Import Collection', '', ['json'])
      if (path) {
        const res = await pytron.read_json_file(path)
        if (res.ok && res.data) {
          const imported = res.data
          if (!imported.name || !Array.isArray(imported.requests)) {
            pytron.notify('Import Failed', 'Invalid collection JSON structure')
            return
          }
          const saved = await pytron.save_collection({ name: imported.name, requests: imported.requests })
          setCollections(prev => [...prev, saved])
          pytron.notify('Import Successful', `Imported collection: ${saved.name}`)
        } else {
          pytron.notify('Import Failed', res.error || 'Failed to read file')
        }
      }
    } catch (e) {
      console.error(e)
    }
  }

  const onExportEnvironment = async (env) => {
    try {
      const path = await pytron.dialog_save_file('Export Environment', '', `${env.name}.json`, ['json'])
      if (path) {
        const cleanEnv = { name: env.name, variables: env.variables }
        const res = await pytron.write_json_file(path, cleanEnv)
        if (res.ok) {
          pytron.notify('Export Successful', `Environment exported to ${path}`)
        } else {
          pytron.notify('Export Failed', res.error)
        }
      }
    } catch (e) {
      console.error(e)
    }
  }

  const onImportEnvironment = async () => {
    try {
      const path = await pytron.dialog_open_file('Import Environment', '', ['json'])
      if (path) {
        const res = await pytron.read_json_file(path)
        if (res.ok && res.data) {
          const imported = res.data
          if (!imported.name || typeof imported.variables !== 'object') {
            pytron.notify('Import Failed', 'Invalid environment JSON structure')
            return
          }
          const saved = await pytron.save_environment({ name: imported.name, variables: imported.variables, is_active: 0 })
          setEnvironments(prev => [...prev, saved])
          pytron.notify('Import Successful', `Imported environment: ${saved.name}`)
        } else {
          pytron.notify('Import Failed', res.error || 'Failed to read file')
        }
      }
    } catch (e) {
      console.error(e)
    }
  }


  // Keyboard Shortcuts
  useEffect(() => {
    const handler = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return

      // Ctrl + Enter: Send
      if (e.key === 'Enter') {
        sendRequest()
      }
      // Ctrl + N: New Tab
      else if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        const nTabs = [...tabs, createNewTab()]
        setTabs(nTabs)
        setActiveTabIndex(nTabs.length - 1)
      }
      // Ctrl + Tab: Cycle Tabs
      else if (e.key === 'Tab') {
        e.preventDefault()
        setActiveTabIndex(prev => (prev + 1) % tabs.length)
      }
      // Ctrl + S: Save
      else if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        setShowSaveModal(true)
      }
      // Ctrl + 1-9: Switch to Tab
      else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key) - 1
        if (idx < tabs.length) {
          e.preventDefault()
          setActiveTabIndex(idx)
        }
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [tabs, activeTabIndex]) // Re-bind on state change to capture latest closures

  // --- Components moved to separate files ---

  return (
    <div className="app-container">
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        sidebarTab={sidebarTab}
        setSidebarTab={setSidebarTab}
        sidebarSearch={sidebarSearch}
        setSidebarSearch={setSidebarSearch}
        filteredCollections={filteredCollections}
        filteredHistory={filteredHistory}
        capturedRequests={capturedRequests}
        setCapturedRequests={setCapturedRequests}
        environments={environments}
        activeEnvId={activeEnvId}
        setActiveEnvId={setActiveEnvId}
        tabs={tabs}
        setTabs={setTabs}
        createNewTab={createNewTab}
        setActiveTabIndex={setActiveTabIndex}
        clearHistory={clearHistory}
        deleteHistoryItem={deleteHistoryItem}
        setActiveModal={setActiveModal}
        setCollections={setCollections}
        collections={collections}
        setEnvironments={setEnvironments}
        METHOD_COLORS={METHOD_COLORS}
        pytron={pytron}
        onExportCollection={onExportCollection}
        onImportCollection={onImportCollection}
        onExportEnvironment={onExportEnvironment}
        onImportEnvironment={onImportEnvironment}
      />

      <main className="main-content">
        <nav className="top-nav">
          <div className="tabs-container">
            {tabs.map((t, i) => (
              <div key={t.id} className={`nav-tab ${i === activeTabIndex ? 'active' : ''}`} onClick={() => setActiveTabIndex(i)}>
                <span className={`status-dot ${t.loading ? 'blue' : !t.response ? 'grey' : t.response.status_code >= 500 ? 'red' : t.response.status_code >= 400 ? 'yellow' : t.response.status_code >= 200 ? 'green' : 'red'}`} />
                <span className="method-badge" style={{ color: METHOD_COLORS[t.method] }}>{t.method}</span>
                <span className="tab-title" title={t.url || t.name || 'Untitled'}>{t.url || t.name || 'Untitled'}</span>
                <X size={14} className="close-tab" onClick={(e) => {
                  e.stopPropagation()
                  const nextTabs = tabs.filter((_, idx) => idx !== i)
                  setTabs(nextTabs)
                  if (activeTabIndex >= nextTabs.length) {
                    setActiveTabIndex(Math.max(0, nextTabs.length - 1))
                  }
                }} />
              </div>
            ))}
            <button className="icon-button" onClick={() => setTabs([...tabs, createNewTab()])}><Plus size={18} /></button>
          </div>
          <div className="top-nav-actions" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className={`proxy-toggle ${isProxyActive ? 'active' : ''}`} onClick={async () => {
              if (isProxyActive) { await pytron.stop_proxy(); setIsProxyActive(false) }
              else { await pytron.start_proxy(8080); setIsProxyActive(true) }
            }} style={{
              fontSize: '0.65rem', fontWeight: 900, padding: '4px 10px', borderRadius: 99,
              background: isProxyActive ? 'var(--success)' : 'rgba(255,255,255,0.05)',
              color: isProxyActive ? '#000' : 'var(--text-muted)', cursor: 'pointer', transition: 'all 0.2s'
            }}>
              {isProxyActive ? 'PROXY ACTIVE: 8080' : 'PROXY OFF'}
            </div>
            <div className="env-selector">
              <select className="env-dropdown" value={activeEnvId || ''} onChange={e => setActiveEnvId(Number(e.target.value))}>
                <option value="">No Environment</option>
                {environments.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
          </div>
        </nav>

        <div className="request-area-container" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {tabs.length > 0 ? (
            <div className="request-area">
              <AddressBar
                activeTab={activeTab}
                updateActiveTab={updateActiveTab}
                sendRequest={sendRequest}
                copyAsCurl={copyAsCurl}
                curlCopied={curlCopied}
                setShowSaveModal={setShowSaveModal}
                setShowLoadModal={setShowLoadModal}
                setShowCodeModal={setShowCodeModal}
                METHOD_COLORS={METHOD_COLORS}
              />

              <RequestConfig
                activeTab={activeTab}
                updateActiveTab={updateActiveTab}
                sendWSMessage={sendWSMessage}
              />

              <div className="response-container">
                <div className="response-header">
                  <div className="flex-row" style={{ gap: 16 }}>
                    {['Body', 'Headers', 'Health', 'Preview', 'Visualize'].map(rt => (
                      <div key={rt} className={`resp-tab ${activeTab?.responseTab === rt ? 'active' : ''}`} onClick={() => updateActiveTab({ responseTab: rt })}>{rt}</div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {activeTab?.response && (() => {
                      const s = activeTab.response.status_code
                      const cls = s >= 500 ? 'error' : s >= 400 ? 'warning' : s >= 300 ? 'redirect' : 'success'
                      const size = activeTab.response.text ? (new TextEncoder().encode(activeTab.response.text).length / 1024).toFixed(1) + ' KB' : ''
                      return (
                        <div className={`status-indicator ${cls}`}>
                          {s} • {activeTab.response.elapsed}ms{size ? ` • ${size}` : ''}
                        </div>
                      )
                    })()}
                    {activeTab?.response && (
                      <button className="icon-button" title="Save response to file" style={{ padding: 4 }} onClick={async () => {
                        try {
                          const ext = activeTab.response.json ? 'json' : 'txt'
                          const path = await pytron.dialog_save_file('Save Response Body', '', `response.${ext}`, [ext])
                          if (path) {
                            const content = activeTab.response.json ? JSON.stringify(activeTab.response.json, null, 2) : (activeTab.response.text || '')
                            const res = await pytron.write_text_file(path, content)
                            if (res.ok) {
                              pytron.notify('Save Successful', `Response body saved to ${path}`)
                            } else {
                              pytron.notify('Save Failed', res.error)
                            }
                          }
                        } catch (e) {
                          console.error(e)
                        }
                      }}>
                        <Save size={14} />
                      </button>
                    )}
                  </div>

                </div>
                <div className="response-body">
                  <ResponsePreview response={activeTab?.response} tab={activeTab?.responseTab || 'Body'} />
                </div>
              </div>
            </div>
          ) : (
            <WelcomeBoard
              onNewRequest={() => {
                const n = createNewTab()
                setTabs([n])
                setActiveTabIndex(0)
              }}
              onNewCollection={() => setActiveModal({
                title: 'New Collection',
                label: 'Name',
                value: '',
                onConfirm: async (val) => {
                  const res = await pytron.add_collection(val)
                  setCollections([...collections, res])
                }
              })}
              onNewEnv={() => setActiveModal({
                title: 'New Environment',
                label: 'Name',
                value: '',
                onConfirm: async (val) => {
                  const res = await pytron.add_environment(val)
                  setEnvironments([...environments, res])
                }
              })}
            />
          )}
        </div>

        {
          showConsole && (
            <div className="console-drawer">
              <div className="console-header">
                <span>CONSOLE</span>
                <button className="icon-button" onClick={() => setShowConsole(false)}><X size={14} /></button>
              </div>
              <div className="console-logs" ref={logsContainerRef}>
                {activeTab?.logs.map(l => (
                  <div key={l.id} className={`log-entry ${l.dir}`}>
                    <span className="log-time">[{l.time}]</span>
                    <span className="log-msg">{l.msg}</span>
                  </div>
                ))}
              </div>
            </div>
          )
        }

        <footer className="status-bar">
          <div className="status-item"><Zap size={14} className="logo-icon" /> <span>STUDIO READY</span></div>
          <div className="status-item" style={{ cursor: 'pointer' }} onClick={() => setShowConsole(!showConsole)}><Terminal size={14} /> <span>CONSOLE</span></div>
        </footer>
      </main>

      {/* Generic Modal */}
      {activeModal && (
        <div className="modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{activeModal.title}</h3>
              <button className="icon-button" onClick={() => setActiveModal(null)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              {activeModal.message ? (
                <p style={{ opacity: 0.8, fontSize: '0.9rem', lineHeight: 1.5 }}>{activeModal.message}</p>
              ) : (
                <div className="form-row">
                  <label>{activeModal.label}</label>
                  <input autoFocus value={activeModal.value} onChange={e => setActiveModal({ ...activeModal, value: e.target.value })} onKeyDown={e => e.key === 'Enter' && (activeModal.onConfirm(activeModal.value), setActiveModal(null))} />
                </div>
              )}
            </div>
            <div className="modal-actions">
              <button className="icon-button" onClick={() => setActiveModal(null)}>Cancel</button>
              <button className="send-btn" onClick={() => { activeModal.onConfirm(activeModal.value); setActiveModal(null); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Load Modal */}
      {showLoadModal && (
        <div className="modal-overlay" onClick={() => setShowLoadModal(false)}>
          <div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Performance Benchmarker</h3>
              <button className="icon-button" onClick={() => setShowLoadModal(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              {!loadResults ? (
                <>
                  <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>Benchmark {activeTab?.url} with concurrent requests.</p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div className="form-row">
                      <label>Total Requests</label>
                      <input type="number" value={loadOptions.count} onChange={e => setLoadOptions({ ...loadOptions, count: parseInt(e.target.value) })} />
                    </div>
                    <div className="form-row">
                      <label>Concurrency (Threads)</label>
                      <input type="number" value={loadOptions.concurrency} onChange={e => setLoadOptions({ ...loadOptions, concurrency: parseInt(e.target.value) })} />
                    </div>
                  </div>
                  <div style={{ marginTop: 24, padding: 16, borderRadius: 8, background: 'rgba(255,158,0,0.05)', border: '1px solid rgba(255,158,0,0.1)' }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--warning)', marginBottom: 12 }}>
                      ⚠️ <strong>Responsible Usage Warning:</strong> Load testing can be indistinguishable from a DDoS attack. Only perform tests on servers you own or have explicit permission to test.
                    </p>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.8rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={loadConsent} onChange={e => setLoadConsent(e.target.checked)} />
                      <span>I have permission to test this endpoint</span>
                    </label>
                  </div>
                </>
              ) : (
                <div className="load-results">
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
                    <div style={{ background: 'rgba(0,245,212,0.1)', padding: 16, borderRadius: 12, textAlign: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--success)' }}>{loadResults.success}</div>
                      <div style={{ fontSize: '0.65rem', opacity: 0.6 }}>SUCCESS</div>
                    </div>
                    <div style={{ background: 'rgba(255,158,0,0.1)', padding: 16, borderRadius: 12, textAlign: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--warning)' }}>{loadResults.avg_ms}ms</div>
                      <div style={{ fontSize: '0.65rem', opacity: 0.6 }}>AVG LATENCY</div>
                    </div>
                    <div style={{ background: 'rgba(241,91,181,0.1)', padding: 16, borderRadius: 12, textAlign: 'center' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--danger)' }}>{loadResults.p95_ms}ms</div>
                      <div style={{ fontSize: '0.65rem', opacity: 0.6 }}>P95 LATENCY</div>
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-input)', padding: 12, borderRadius: 8, fontSize: '0.75rem', maxHeight: 200, overflow: 'auto' }}>
                    {loadResults.results.map((r, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }} title={r.error || ''}>
                        <span style={{ color: r.ok ? 'var(--success)' : 'var(--danger)' }}>
                          {r.status === 'ERR' ? 'ERROR' : `HTTP ${r.status}`}
                        </span>
                        <span style={{ opacity: 0.5 }}>{Math.round(r.elapsed * 1000)}ms</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="modal-actions">
              {loadResults ? (
                <button className="send-btn" onClick={() => { setLoadResults(null); setLoadConsent(false); }}>Reset</button>
              ) : (
                <button className="send-btn" disabled={loadRunning || !loadConsent} onClick={async () => {
                  setLoadRunning(true)
                  const res = await pytron.run_load_test(
                    activeTab.method,
                    activeTab.url,
                    JSON.stringify(activeTab.headers),
                    activeTab.body,
                    JSON.stringify(activeTab.params),
                    loadOptions.count,
                    loadOptions.concurrency
                  )
                  setLoadResults(res)
                  setLoadRunning(false)
                }}>
                  {loadRunning ? 'RUNNING BENCHMARK...' : 'START BENCHMARK'}
                </button>
              )}
              <button className="icon-button" onClick={() => setShowLoadModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Save Request</h3>
              <button className="icon-button" onClick={() => setShowSaveModal(false)}><X size={18} /></button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <label>Name</label>
                <input autoFocus value={activeTab?.name ?? ''} onChange={e => updateActiveTab({ name: e.target.value })} />
              </div>
              <div className="form-row" style={{ marginTop: 12 }}>
                <label>Collection</label>
                <select value={targetColId || ''} onChange={e => setTargetColId(e.target.value)}>
                  <option value="">Select Collection</option>
                  {collections.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button className="icon-button" onClick={() => setShowSaveModal(false)}>Cancel</button>
              <button className="send-btn" onClick={() => {
                const colId = targetColId
                if (colId) {
                  const col = collections.find(c => c.id === Number(colId))
                  if (col) {
                    const newReq = { id: Date.now(), name: activeTab.name, method: activeTab.method, url: activeTab.url, headers: activeTab.headers, params: activeTab.params, body: activeTab.body, auth: activeTab.auth, preScript: activeTab.preScript, postScript: activeTab.postScript, bodyType: activeTab.bodyType, gqlQuery: activeTab.gqlQuery, gqlVariables: activeTab.gqlVariables, rpcMethod: activeTab.rpcMethod, rpcParams: activeTab.rpcParams, grpcMethod: activeTab.grpcMethod, protocol: activeTab.protocol }
                    pytron.save_collection({ ...col, requests: [...(col.requests || []), newReq] }).then(upd => {
                      setCollections(prev => prev.map(c => c.id === upd.id ? upd : c))
                      setShowSaveModal(false)
                    })
                  }
                }
              }}>Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}