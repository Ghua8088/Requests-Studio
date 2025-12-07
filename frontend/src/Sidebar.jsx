import React from 'react'
import { Zap, Plus, Sun, Moon, Folder, Trash2, X } from 'lucide-react'

export default function Sidebar({
  sidebarTab, setSidebarTab, creatingCollection, newCollectionName, setNewCollectionName,
  submitNewCollection, cancelCreateCollection, createCollection, toggleDarkMode, darkMode,
  collections, historyGroups, loadRequest, history, clearHistory
}) {
  return (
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
                    <span className="badge" style={{color: entry.method ? ({GET:'#10b981',POST:'#3b82f6',PUT:'#f59e0b',PATCH:'#8b5cf6',DELETE:'#ef4444'}[entry.method]) : 'var(--text-secondary)'}}>{entry.method || entry.protocol}</span>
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
                    <span className="badge" style={{color: '#666'}}>{req.method}</span>
                    <span className="url-truncate">{req.name}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
