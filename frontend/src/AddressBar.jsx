import React from 'react'

export default function AddressBar({ activeTab, updateActiveTab, wsConnect, wsDisconnect, send, loading, openSaveModal,
  advancedMode, setAdvancedMode, timeout, setTimeoutValue, retries, setRetries, raiseForStatus, setRaiseForStatus
}) {
  const methodColor = ({GET:'#10b981',POST:'#3b82f6',PUT:'#f59e0b',PATCH:'#8b5cf6',DELETE:'#ef4444'}[activeTab?.method] || '#666')
  return (
    <div className="address-bar-row">
      <div className="url-group">
        <select 
          className="method-select" 
          value={activeTab?.method || 'GET'}
          onChange={e => updateActiveTab({ method: e.target.value })}
          style={{ color: methodColor }}
          disabled={activeTab?.protocol !== 'HTTP'}
        >
          {['GET','POST','PUT','PATCH','DELETE'].map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <input 
          className="url-input" 
          placeholder={activeTab?.protocol === 'WebSocket' ? 'wss://example.com/socket' : 'Enter request URL'}
          value={activeTab?.url || ''} 
          onChange={e => updateActiveTab({ url: e.target.value })} 
        />
      </div>
      <div style={{display: 'flex', gap: 8, alignItems: 'center'}}>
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
          Save
        </button>

        <label style={{display: 'flex', alignItems: 'center', gap: 6}} title="Advanced mode">
          <input type="checkbox" checked={advancedMode} onChange={e => setAdvancedMode(e.target.checked)} /> Advanced
        </label>
      </div>

      {advancedMode && (
        <div style={{display: 'flex', gap: 8, alignItems: 'center', marginLeft: 12}}>
          <label style={{fontSize: '0.8rem'}}>Timeout(s): <input type="number" value={timeout} onChange={e => setTimeoutValue(Number(e.target.value))} style={{width: 70, marginLeft: 6}} /></label>
          <label style={{fontSize: '0.8rem'}}>Retries: <input type="number" value={retries} onChange={e => setRetries(Number(e.target.value))} style={{width: 50, marginLeft: 6}} /></label>
          <label style={{display: 'flex', alignItems: 'center', gap: 6}}><input type="checkbox" checked={raiseForStatus} onChange={e => setRaiseForStatus(e.target.checked)} /> Raise on HTTP error</label>
        </div>
      )}
    </div>
  )
}
