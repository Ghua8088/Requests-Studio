import React from 'react'
import { Trash2 } from 'lucide-react'

export default function ConsoleDrawer({ activeTab, logsContainerRef, updateActiveTab, wsSendMessage, consoleInput, setConsoleInput }) {
  return (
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
  )
}
