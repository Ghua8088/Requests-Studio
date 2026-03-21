import React from 'react'
import {
  Zap, ChevronsRight, ChevronsLeft, Search, X, Folder, History, Globe, Trash2, Plus, Terminal
} from 'lucide-react'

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
  METHOD_COLORS, pytron
}) => {
  return (
    <aside className={`sidebar${sidebarCollapsed ? ' sidebar--collapsed' : ''}`}>
      <div className="sidebar-header">
        {!sidebarCollapsed && (
          <div className="sidebar-logo">
            <Zap className="logo-icon" size={20} fill="currentColor" />
            <span>STUDIO</span>
          </div>
        )}
        <button
          className={`icon-button sidebar-toggle${sidebarCollapsed ? ' sidebar-toggle--collapsed' : ''}`}
          onClick={() => setSidebarCollapsed(v => !v)}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </button>
      </div>

      {sidebarCollapsed ? (
        <div className="sidebar-icon-nav">
          {[
            { key: 'collections', Icon: Folder,  label: 'Collections'  },
            { key: 'intercept',   Icon: Globe,   label: 'Interceptors' },
            { key: 'history',     Icon: History,  label: 'History'      },
            { key: 'environments',Icon: Globe,    label: 'Environments' },
          ].map(({ key, Icon, label }) => (
            <button
              key={key}
              className={`sidebar-icon-btn${sidebarTab === key ? ' active' : ''}`}
              onClick={() => { setSidebarTab(key); setSidebarCollapsed(false) }}
              title={label}
            >
              <Icon size={18} />
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="sidebar-tabs">
            {['collections', 'intercept', 'history', 'environments'].map(t => (
              <div key={t} className={`sidebar-tab ${sidebarTab === t ? 'active' : ''}`} onClick={() => setSidebarTab(t)}>
                {t === 'intercept' ? 'INTERCEPTORS' : t.slice(0, 3).toUpperCase()}
              </div>
            ))}
          </div>

          <div className="sidebar-search">
            <Search size={13} className="sidebar-search-icon" />
            <input
              className="sidebar-search-input"
              placeholder="Search..."
              value={sidebarSearch}
              onChange={e => setSidebarSearch(e.target.value)}
            />
            {sidebarSearch && (
              <button className="icon-button" style={{ padding: 2, flexShrink: 0 }} onClick={() => setSidebarSearch('')}>
                <X size={12} />
              </button>
            )}
          </div>

          <div className="sidebar-content">
            {sidebarTab === 'collections' && (
              <div className="sidebar-list">
                {filteredCollections.length === 0 && (
                  <div className="empty-state" style={{ height: 100 }}>{sidebarSearch ? 'No matches' : 'No collections'}</div>
                )}
                {filteredCollections.map(col => (
                  <div key={col.id} className="collection-group">
                    <div className="collection-item"><Folder size={14} /> <span>{col.name}</span></div>
                    {(col.requests || []).map(req => (
                      <div key={req.id} className="history-item" style={{ paddingLeft: 32 }} onClick={() => setTabs([...tabs, createNewTab(req)])}>
                        <span className="method-badge" style={{ color: METHOD_COLORS[req.method] }}>{req.method}</span>
                        <span className="url-truncate">{req.name}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <button className="icon-button" style={{ margin: 12, width: 'calc(100% - 24px)' }} onClick={() => setActiveModal({
                  title: 'New Collection', label: 'Name', value: '', onConfirm: async (val) => setCollections([...collections, await pytron.save_collection({ name: val, requests: [] })])
                })}><Plus size={14} /> New Collection</button>
              </div>
            )}
            {sidebarTab === 'history' && (
              <div className="sidebar-list">
                {filteredHistory.length === 0 && (
                  <div className="empty-state" style={{ height: 100 }}>{sidebarSearch ? 'No matches' : 'No history'}</div>
                )}
                {filteredHistory.length > 0 && (
                  <button className="icon-button" style={{ margin: '0 12px 12px', fontSize: '0.65rem' }} onClick={clearHistory}>
                    <Trash2 size={12} /> Clear History
                  </button>
                )}
                {filteredHistory.map(h => (
                  <div key={h.id} className="history-item" style={{ position: 'relative' }} onClick={() => {
                      const newTab = createNewTab(h)
                      setTabs(prev => {
                        const next = [...prev, newTab]
                        setActiveTabIndex(next.length - 1)
                        return next
                      })
                  }}>
                    <span className={`status-dot ${h.status_code >= 500 ? 'red' : h.status_code >= 400 ? 'yellow' : h.status_code > 0 ? 'green' : 'grey'}`} style={{ marginRight: 8, width: 6, height: 6 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="method-badge" style={{ color: METHOD_COLORS[h.method], fontSize: '0.6rem' }}>{h.method}</div>
                      <div className="url-truncate" style={{ fontSize: '0.75rem' }}>{h.url}</div>
                    </div>
                    <button className="icon-button history-delete-btn" onClick={(e) => deleteHistoryItem(e, h.id)} style={{ padding: 4 }}>
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {sidebarTab === 'intercept' && (
              <div className="sidebar-list">
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 12px 12px', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--primary)' }}>CAPTURED TRAFFIC</span>
                  <button className="icon-button" onClick={() => setCapturedRequests([])} title="Clear Captured"><Trash2 size={12} /></button>
                </div>
                {capturedRequests.length === 0 && <div className="empty-state" style={{ height: 100 }}>No requests intercepted yet. Toggle proxy above.</div>}
                {capturedRequests.map(h => (
                  <div key={h.id} className="history-item" onClick={() => {
                        const newTab = createNewTab(h)
                        setTabs(prev => {
                          const next = [...prev, newTab]
                          setActiveTabIndex(next.length - 1)
                          return next
                         })
                  }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span className="method-badge" style={{ color: METHOD_COLORS[h.method], fontSize: '0.6rem' }}>{h.method}</span>
                        <span style={{ fontSize: '0.6rem', opacity: 0.4 }}>{h.time}</span>
                      </div>
                      <div className="url-truncate" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{h.url}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {sidebarTab === 'environments' && (
              <div className="sidebar-list">
                {environments.map(env => (
                  <div key={env.id} className={`history-item ${activeEnvId === env.id ? 'active' : ''}`} onClick={() => setActiveEnvId(env.id)}>
                    <Globe size={14} /> <span style={{ marginLeft: 8 }}>{env.name}</span>
                  </div>
                ))}
                <button className="icon-button" style={{ margin: 12, width: 'calc(100% - 24px)' }} onClick={() => setActiveModal({
                  title: 'New Environment', label: 'Name', value: '', onConfirm: async (val) => setEnvironments([...environments, await pytron.save_environment({ name: val, variables: {}, is_active: 0 })])
                })}><Plus size={14} /> New Environment</button>
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  )
}
