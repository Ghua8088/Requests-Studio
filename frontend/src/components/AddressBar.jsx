import React from 'react'
import { Send, Check, Code, Save, Zap } from 'lucide-react'

export const AddressBar = ({
  activeTab,
  updateActiveTab,
  sendRequest,
  copyAsCurl,
  curlCopied,
  setShowSaveModal,
  setShowLoadModal,
  METHOD_COLORS
}) => {
  return (
    <div className="address-bar">
      <select className="method-select" value={activeTab?.protocol === 'WebSocket' ? 'WS' : activeTab?.method}
        onChange={e => {
          if (e.target.value === 'WS') updateActiveTab({ protocol: 'WebSocket', method: 'GET' })
          else if (e.target.value === 'GRPC') updateActiveTab({ protocol: 'GRPC', method: 'POST' })
          else updateActiveTab({ protocol: 'HTTP', method: e.target.value })
        }}>
        {Object.keys(METHOD_COLORS).map(m => <option key={m} value={m}>{m}</option>)}
        <option value="WS">WS (Socket)</option>
        <option value="GRPC">GRPC</option>
      </select>
      <div className="url-input-container" style={{ display: 'flex', gap: 8 }}>
        <input className="url-input" placeholder={activeTab?.protocol === 'GRPC' ? "host:port (e.g. localhost:50051)" : "Enter URL or endpoint..."} value={activeTab?.url} onChange={e => updateActiveTab({ url: e.target.value })} onKeyDown={e => e.key === 'Enter' && sendRequest()} />
        {activeTab?.protocol === 'GRPC' && (
          <input
            className="url-input"
            style={{ flex: 1 }}
            placeholder="package.Service/Method"
            value={activeTab.grpcMethod || ''}
            onChange={e => updateActiveTab({ grpcMethod: e.target.value })}
            onKeyDown={e => e.key === 'Enter' && sendRequest()}
          />
        )}
      </div>
      <button className="send-btn" onClick={sendRequest} title="Send (Ctrl+Enter)">
        {activeTab?.loading ? <span className="loader"></span> : activeTab?.wsConnected ? 'Disconnect' : activeTab?.protocol === 'WebSocket' ? 'Connect' : <><Send size={16} /> Send</>}
      </button>
      <button className="icon-button" onClick={() => setShowLoadModal(true)} title="Load Test (Concurrent Requests)">
        <Zap size={18} />
      </button>
      <button className="icon-button" onClick={copyAsCurl} title={curlCopied ? 'Copied!' : 'Copy as cURL'} style={{ color: curlCopied ? 'var(--success)' : undefined }}>
        {curlCopied ? <Check size={18} /> : <Code size={18} />}
      </button>
      <button className="icon-button" onClick={() => setShowSaveModal(true)} title="Save"><Save size={20} /></button>
    </div>
  )
}
