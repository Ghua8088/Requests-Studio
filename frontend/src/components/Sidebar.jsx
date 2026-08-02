import React from 'react'
import {
  Zap, ChevronsRight, ChevronsLeft, Search, X, Folder, History, Globe, Trash2, Plus, Terminal, Download, Upload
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
  METHOD_COLORS, pytron,
  onExportCollection, onImportCollection,
  onExportEnvironment, onImportEnvironment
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
              <button className="icon-button icon-button--compact" onClick={() => setSidebarSearch('')}>
                <X size={12} />
              </button>
            )}
          </div>

          <div className="sidebar-content">
            {sidebarTab === 'collections' && (
              <div className="sidebar-list">
                {filteredCollections.length === 0 && (
                  <div className="empty-state empty-state--compact">{sidebarSearch ? 'No matches' : 'No collections'}</div>
                )}
                {filteredCollections.map(col => (
                  <div key={col.id} className="collection-group">
                    <div className="collection-item collection-item--header">
                      <div className="collection-item__meta">
                        <Folder size={14} /> <span>{col.name}</span>
                      </div>
                      <button className="icon-button icon-button--compact" onClick={(e) => { e.stopPropagation(); onExportCollection(col); }} title="Export Collection">
                        <Download size={12} />
                      </button>
                    </div>
                    {(col.requests || []).map(req => (
                      <div key={req.id} className="history-item history-item--nested" onClick={() => setTabs([...tabs, createNewTab(req)])}>
                        <span className="method-badge method-badge--tiny" style={{ color: METHOD_COLORS[req.method] }}>{req.method}</span>
                        <span className="url-truncate">{req.name}</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div className="sidebar-actions">
                  <button className="icon-button sidebar-actions__button" onClick={() => setActiveModal({
                    title: 'New Collection', label: 'Name', value: '', onConfirm: async (val) => setCollections([...collections, await pytron.save_collection({ name: val, requests: [] })])
                  })}><Plus size={14} /> New</button>
                  <button className="icon-button sidebar-actions__button" onClick={onImportCollection} title="Import Collection"><Upload size={14} /> Import</button>
                </div>

              </div>
            )}
            {sidebarTab === 'history' && (
              <div className="sidebar-list">
                {filteredHistory.length === 0 && (
                  <div className="empty-state empty-state--compact">{sidebarSearch ? 'No matches' : 'No history'}</div>
                )}
                {filteredHistory.length > 0 && (
                  <button className="icon-button sidebar-clear-history" onClick={clearHistory}>
                    <Trash2 size={12} /> Clear History
                  </button>
                )}
                {filteredHistory.map(h => (
                  <div key={h.id} className="history-item" onClick={() => {
                      const newTab = createNewTab(h)
                      setTabs(prev => {
                        const next = [...prev, newTab]
                        setActiveTabIndex(next.length - 1)
                        return next
                      })
                  }}>
                    <span className={`status-dot ${h.status_code >= 500 ? 'red' : h.status_code >= 400 ? 'yellow' : h.status_code > 0 ? 'green' : 'grey'}`} />
                    <div className="history-item__meta">
                      <div className="method-badge method-badge--tiny" style={{ color: METHOD_COLORS[h.method] }}>{h.method}</div>
                      <div className="url-truncate url-truncate--small">{h.url}</div>
                    </div>
                    <button className="icon-button icon-button--compact history-delete-btn" onClick={(e) => deleteHistoryItem(e, h.id)}>
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {sidebarTab === 'intercept' && (
              <div className="sidebar-list">
                <div className="sidebar-section-header">
                  <span className="sidebar-section-title">CAPTURED TRAFFIC</span>
                  <button className="icon-button icon-button--compact" onClick={() => setCapturedRequests([])} title="Clear Captured"><Trash2 size={12} /></button>
                </div>
                {capturedRequests.length === 0 && <div className="empty-state empty-state--compact">No requests intercepted yet. Toggle proxy above.</div>}
                {capturedRequests.map(h => (
                  <div key={h.id} className="history-item" onClick={() => {
                        const newTab = createNewTab(h)
                        setTabs(prev => {
                          const next = [...prev, newTab]
                          setActiveTabIndex(next.length - 1)
                          return next
                         })
                  }}>
                    <div className="history-item__meta history-item__meta--stacked">
                      <div className="history-item__row">
                        <span className="method-badge method-badge--tiny" style={{ color: METHOD_COLORS[h.method] }}>{h.method}</span>
                        <span className="history-item__time">{h.time}</span>
                      </div>
                      <div className="url-truncate url-truncate--small">{h.url}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {sidebarTab === 'environments' && (
              <div className="sidebar-list">
                {environments.map(env => (
                  <div key={env.id} className={`history-item history-item--split ${activeEnvId === env.id ? 'active' : ''}`} onClick={() => setActiveEnvId(env.id)}>
                    <div className="history-item__meta">
                      <Globe size={14} /> <span>{env.name}</span>
                    </div>
                    <button className="icon-button icon-button--compact" onClick={(e) => { e.stopPropagation(); onExportEnvironment(env); }} title="Export Environment">
                      <Download size={12} />
                    </button>
                  </div>
                ))}
                <div className="sidebar-actions">
                  <button className="icon-button sidebar-actions__button" onClick={() => setActiveModal({
                    title: 'New Environment', label: 'Name', value: '', onConfirm: async (val) => setEnvironments([...environments, await pytron.save_environment({ name: val, variables: {}, is_active: 0 })])
                  })}><Plus size={14} /> New</button>
                  <button className="icon-button sidebar-actions__button" onClick={onImportEnvironment} title="Import Environment"><Upload size={14} /> Import</button>
                </div>

              </div>
            )}
          </div>
        </>
      )}
    </aside>
  )
}
