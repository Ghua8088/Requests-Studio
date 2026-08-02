import React, { useState, useEffect } from 'react'
import {
  Zap, ChevronsRight, ChevronsLeft, Search, X, Folder, History,
  Globe, Trash2, Plus, Download, Upload, Bot, Layers, Activity,
  Clock, Play, Square, Copy, Check, ChevronDown, ChevronRight
} from 'lucide-react'

// Returns a status-code pill element
function ScPill({ code }) {
  if (!code) return null
  let cls = 'sc-pill--0'
  if (code >= 500) cls = 'sc-pill--5xx'
  else if (code >= 400) cls = 'sc-pill--4xx'
  else if (code >= 300) cls = 'sc-pill--3xx'
  else if (code >= 200) cls = 'sc-pill--2xx'
  return <span className={`sc-pill ${cls}`}>{code}</span>
}

const TABS = [
  { key: 'collections', label: 'COL',  Icon: Folder   },
  { key: 'history',     label: 'HIS',  Icon: Clock    },
  { key: 'intercept',   label: 'INT',  Icon: Activity },
  { key: 'environments',label: 'ENV',  Icon: Layers   },
  { key: 'mcp',         label: 'MCP',  Icon: Bot      },
]

export const Sidebar = ({
  sidebarCollapsed, setSidebarCollapsed,
  sidebarTab, setSidebarTab,
  sidebarSearch, setSidebarSearch,
  filteredCollections, filteredHistory, environments,
  activeEnvId, setActiveEnvId,
  tabs, setTabs, createNewTab, setActiveTabIndex,
  clearHistory, deleteHistoryItem,
  capturedRequests, setCapturedRequests,
  setActiveModal, setCollections, collections, setEnvironments,
  METHOD_COLORS, pytron,
  onExportCollection, onImportCollection,
  onExportEnvironment, onImportEnvironment
}) => {
  const [expanded, setExpanded] = useState({}) // folder expand state
  const [mcp, setMcp] = useState({ active: false, port: 8000, last_tool_call: null })
  const [mcpCopied, setMcpCopied] = useState(false)

  // Poll MCP status whenever we're on the MCP tab
  useEffect(() => {
    if (!pytron?.get_mcp_status) return
    pytron.get_mcp_status().then(s => { if (s) setMcp(s) }).catch(() => {})
  }, [sidebarTab])

  const toggleFolder = id =>
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }))

  const openInTab = item => {
    const t = createNewTab(item)
    setTabs(prev => {
      const next = [...prev, t]
      setActiveTabIndex(next.length - 1)
      return next
    })
  }

  const toggleMcp = async () => {
    try {
      if (mcp.active) {
        await pytron.stop_mcp_server()
      } else {
        await pytron.start_mcp_server(mcp.port || 8000)
      }
      const s = await pytron.get_mcp_status()
      if (s) setMcp(s)
    } catch (e) {
      console.error('MCP toggle error', e)
    }
  }

  const copyMcpConfig = async () => {
    const cfg = {
      mcpServers: {
        'requests-studio': { url: `http://127.0.0.1:${mcp.port || 8000}` }
      }
    }
    await navigator.clipboard.writeText(JSON.stringify(cfg, null, 2))
    setMcpCopied(true)
    setTimeout(() => setMcpCopied(false), 2000)
  }

  return (
    <aside className={`sidebar${sidebarCollapsed ? ' sidebar--collapsed' : ''}`}>

      {/* ── Header ─────────────────────────────────────────── */}
      <div className="sidebar-header">
        {!sidebarCollapsed && (
          <div className="sidebar-logo">
            <Zap size={18} fill="currentColor" style={{ color: 'var(--primary)', flexShrink: 0 }} />
            <span>STUDIO</span>
          </div>
        )}
        <button
          className="icon-button"
          onClick={() => setSidebarCollapsed(v => !v)}
          title={sidebarCollapsed ? 'Expand' : 'Collapse'}
          style={{ marginLeft: sidebarCollapsed ? 'auto' : 0 }}
        >
          {sidebarCollapsed ? <ChevronsRight size={15} /> : <ChevronsLeft size={15} />}
        </button>
      </div>

      {/* ── Collapsed: icon rail ────────────────────────────── */}
      {sidebarCollapsed ? (
        <div className="sidebar-icon-nav">
          {TABS.map(({ key, Icon, label }) => (
            <button
              key={key}
              className={`sidebar-icon-btn${sidebarTab === key ? ' active' : ''}`}
              onClick={() => { setSidebarTab(key); setSidebarCollapsed(false) }}
              title={label}
            >
              <Icon size={18} />
              {key === 'mcp' && mcp.active && <span className="sb-tab__dot" />}
            </button>
          ))}
        </div>

      ) : (
        <>
          {/* ── Tab bar ──────────────────────────────────────── */}
          <div className="sidebar-tabs">
            {TABS.map(({ key, label, Icon }) => (
              <div
                key={key}
                className={`sidebar-tab${sidebarTab === key ? ' active' : ''}`}
                onClick={() => setSidebarTab(key)}
                title={key}
              >
                <Icon size={12} />
                {label}
                {key === 'mcp' && mcp.active && <span className="tab-dot" />}
              </div>
            ))}
          </div>

          {/* ── Search (not shown on MCP tab) ────────────────── */}
          {sidebarTab !== 'mcp' && (
            <div className="sb-search">
              <Search size={12} className="sb-search-icon" />
              <input
                className="sb-search-input"
                placeholder="Search..."
                value={sidebarSearch}
                onChange={e => setSidebarSearch(e.target.value)}
              />
              {sidebarSearch && (
                <button className="icon-button icon-button--compact" onClick={() => setSidebarSearch('')}>
                  <X size={11} />
                </button>
              )}
            </div>
          )}

          {/* ── Content ──────────────────────────────────────── */}
          <div className="sidebar-content">

            {/* COLLECTIONS */}
            {sidebarTab === 'collections' && (
              <>
                {filteredCollections.length === 0 && (
                  <div className="empty-state--compact">
                    {sidebarSearch ? 'No collections match your search.' : 'No collections yet.'}
                  </div>
                )}

                {filteredCollections.map(col => {
                  const isOpen = expanded[col.id] !== false // default open
                  const count = (col.requests || []).length
                  return (
                    <div key={col.id} className="col-folder">
                      <div className="col-folder__hdr" onClick={() => toggleFolder(col.id)}>
                        <span className="col-folder__chevron">
                          {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                        </span>
                        <Folder size={13} className="col-folder__icon" />
                        <span className="col-folder__name">{col.name}</span>
                        <span className="col-folder__count">{count}</span>
                        <span className="col-folder__actions">
                          <button
                            className="icon-button icon-button--compact"
                            onClick={e => { e.stopPropagation(); onExportCollection(col) }}
                            title="Export"
                          >
                            <Download size={11} />
                          </button>
                        </span>
                      </div>

                      {isOpen && (
                        <div className="col-folder__children">
                          {count === 0
                            ? <div className="col-empty">Empty collection</div>
                            : (col.requests || []).map(req => (
                              <div
                                key={req.id}
                                className="col-req"
                                onClick={() => setTabs([...tabs, createNewTab(req)])}
                              >
                                <span
                                  className="method-badge method-badge--tiny"
                                  style={{ color: METHOD_COLORS[req.method] || '#999' }}
                                >
                                  {req.method}
                                </span>
                                <span className="col-req__name">{req.name || req.url}</span>
                              </div>
                            ))
                          }
                        </div>
                      )}
                    </div>
                  )
                })}

                <div className="sb-actions">
                  <button className="sb-btn" onClick={() => setActiveModal({
                    title: 'New Collection', label: 'Name', value: '',
                    onConfirm: async val => setCollections([...collections, await pytron.save_collection({ name: val, requests: [] })])
                  })}>
                    <Plus size={13} /> New
                  </button>
                  <button className="sb-btn" onClick={onImportCollection}>
                    <Upload size={13} /> Import
                  </button>
                </div>
              </>
            )}

            {/* HISTORY */}
            {sidebarTab === 'history' && (
              <>
                {filteredHistory.length > 0 && (
                  <div className="sb-section-hdr">
                    <span className="sb-section-label">Recent</span>
                    <button className="sb-clear-btn" onClick={clearHistory}>
                      <Trash2 size={11} /> Clear
                    </button>
                  </div>
                )}

                {filteredHistory.length === 0 && (
                  <div className="empty-state--compact">
                    {sidebarSearch ? 'No history matches.' : 'No history yet.'}
                  </div>
                )}

                {filteredHistory.map(h => (
                  <div key={h.id} className="sb-card" onClick={() => openInTab(h)}>
                    <div className="sb-card__row1">
                      <span
                        className="method-badge method-badge--tiny"
                        style={{ color: METHOD_COLORS[h.method] || '#00f5d4' }}
                      >
                        {h.method}
                      </span>
                      <ScPill code={h.status_code} />
                      <span className="sb-card__spacer" />
                      {h.elapsed_ms != null && (
                        <span className="sb-card__latency">{Math.round(h.elapsed_ms)}ms</span>
                      )}
                      <button
                        className="icon-button icon-button--compact sb-card__del"
                        onClick={e => deleteHistoryItem(e, h.id)}
                        title="Delete"
                      >
                        <X size={11} />
                      </button>
                    </div>
                    <div className="sb-card__url" title={h.url}>{h.url}</div>
                  </div>
                ))}
              </>
            )}

            {/* INTERCEPTORS */}
            {sidebarTab === 'intercept' && (
              <>
                <div className="sb-section-hdr">
                  <span className="sb-section-label">Captured Traffic</span>
                  <span className="sb-section-count">{capturedRequests.length}</span>
                  <button className="sb-clear-btn" onClick={() => setCapturedRequests([])} style={{ marginLeft: 6 }}>
                    <Trash2 size={11} />
                  </button>
                </div>

                {capturedRequests.length === 0 && (
                  <div className="empty-state--compact">
                    Toggle the proxy switch above to start capturing traffic.
                  </div>
                )}

                {capturedRequests.map(h => (
                  <div key={h.id} className="sb-card" onClick={() => openInTab(h)}>
                    <div className="sb-card__row1">
                      <span
                        className="method-badge method-badge--tiny"
                        style={{ color: METHOD_COLORS[h.method] || '#00f5d4' }}
                      >
                        {h.method}
                      </span>
                      <ScPill code={h.status_code} />
                      <span className="sb-card__spacer" />
                      {h.time && <span className="sb-card__latency">{h.time}</span>}
                    </div>
                    <div className="sb-card__url" title={h.url}>{h.url}</div>
                  </div>
                ))}
              </>
            )}

            {/* ENVIRONMENTS */}
            {sidebarTab === 'environments' && (
              <>
                {environments.length === 0 && (
                  <div className="empty-state--compact">No environments yet.</div>
                )}

                {environments.map(env => {
                  const isActive = activeEnvId === env.id
                  const varCount = Object.keys(env.variables || {}).length
                  return (
                    <div
                      key={env.id}
                      className={`env-item${isActive ? ' active' : ''}`}
                      onClick={() => setActiveEnvId(env.id)}
                    >
                      <span className={`env-dot${isActive ? ' active' : ''}`} />
                      <span className="env-name">{env.name}</span>
                      <span className="env-vars">{varCount}v</span>
                      <button
                        className="icon-button icon-button--compact"
                        onClick={e => { e.stopPropagation(); onExportEnvironment(env) }}
                        title="Export"
                      >
                        <Download size={11} />
                      </button>
                    </div>
                  )
                })}

                <div className="sb-actions">
                  <button className="sb-btn" onClick={() => setActiveModal({
                    title: 'New Environment', label: 'Name', value: '',
                    onConfirm: async val => setEnvironments([...environments, await pytron.save_environment({ name: val, variables: {}, is_active: 0 })])
                  })}>
                    <Plus size={13} /> New
                  </button>
                  <button className="sb-btn" onClick={onImportEnvironment}>
                    <Upload size={13} /> Import
                  </button>
                </div>
              </>
            )}

            {/* MCP SERVER */}
            {sidebarTab === 'mcp' && (
              <div className="mcp-panel">
                <div className="mcp-card">
                  <div className="mcp-card__hdr">
                    <div className="mcp-card__title">
                      <Bot size={16} />
                      MCP Server
                    </div>
                    <span className={`mcp-status-badge${mcp.active ? ' online' : ''}`}>
                      {mcp.active ? 'ONLINE' : 'OFFLINE'}
                    </span>
                  </div>

                  <p className="mcp-desc">
                    Lets AI agents (Claude, Cursor, Antigravity) execute API requests through Requests Studio via Model Context Protocol.
                  </p>

                  <button
                    className={`mcp-toggle-btn${mcp.active ? ' stopping' : ''}`}
                    onClick={toggleMcp}
                  >
                    {mcp.active
                      ? <><Square size={12} /> Stop Server</>
                      : <><Play  size={12} /> Start Server</>
                    }
                  </button>

                  {mcp.active && (
                    <div className="mcp-details">
                      <div className="mcp-detail-row">
                        <span className="mcp-detail-key">Endpoint</span>
                        <span className="mcp-detail-val">http://127.0.0.1:{mcp.port || 8000}</span>
                      </div>
                      <div className="mcp-detail-row">
                        <span className="mcp-detail-key">Tools</span>
                        <span className="mcp-detail-val mcp-tools">send_request · list_collections · get_history</span>
                      </div>
                    </div>
                  )}

                  <div className="mcp-config-box">
                    <div className="mcp-config-hdr">
                      <span>Claude / Cursor config</span>
                      <button className="icon-button icon-button--compact" onClick={copyMcpConfig} title="Copy JSON">
                        {mcpCopied
                          ? <Check size={12} style={{ color: '#00f5d4' }} />
                          : <Copy size={12} />
                        }
                      </button>
                    </div>
                    <pre className="mcp-config-code">{JSON.stringify({
                      mcpServers: {
                        'requests-studio': {
                          url: `http://127.0.0.1:${mcp.port || 8000}`
                        }
                      }
                    }, null, 2)}</pre>
                  </div>
                </div>
              </div>
            )}

          </div>
        </>
      )}
    </aside>
  )
}
