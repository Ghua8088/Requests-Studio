import React from 'react'
import { Eye } from 'lucide-react'

const JsonNode = ({ data, name, depth = 0 }) => {
  const [collapsed, setCollapsed] = React.useState(depth > 1)
  const isObject = data !== null && typeof data === 'object'
  const isArray = Array.isArray(data)
  
  const toggle = (e) => {
    e.stopPropagation()
    setCollapsed(!collapsed)
  }

  if (!isObject) {
    return (
      <div className="json-line json-line--leaf">
        {name && <span className="json-key">{name}: </span>}
        <span className={`json-value ${typeof data}`}>{JSON.stringify(data)}</span>
      </div>
    )
  }

  const entries = isArray ? data : Object.entries(data)
  const count = isArray ? data.length : entries.length

  return (
    <div className={`json-node ${depth === 0 ? 'json-node--root' : ''}`}>
      <div className="json-line json-toggle" onClick={toggle}>
        <span className={`json-toggle-icon ${collapsed ? 'is-collapsed' : ''}`}>▶</span>
        {name && <span className="json-key">{name}: </span>}
        <span className="json-bracket">{isArray ? '[' : '{'}</span>
        {collapsed && <span className="json-summary"> {count} items </span>}
        {collapsed && <span className="json-bracket">{isArray ? ']' : '}'}</span>}
      </div>
      
      {!collapsed && (
        <div className="json-children">
          {entries.map((item, i) => {
            const key = isArray ? null : item[0]
            const val = isArray ? item : item[1]
            return <JsonNode key={i} name={key} data={val} depth={depth + 1} />
          })}
          <div className="json-line">
            <span className="json-bracket">{isArray ? ']' : '}'}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export const ResponsePreview = ({ response, tab }) => {
  if (!response) return <div className="empty-state">No response data</div>

  if (tab === 'Headers') {
    return (
      <div className="response-section">
        <table className="data-table">
          <tbody>
            {Object.entries(response.headers || {}).map(([k, v]) => (
              <tr key={k}>
                <td className="response-header-key">{k}</td>
                <td>{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (tab === 'Preview') {
    const contentType = response.headers?.['content-type'] || response.headers?.['Content-Type'] || ''
    if (contentType.includes('text/html')) {
      return <iframe srcDoc={response.text} sandbox="" className="response-iframe" title="Preview" />
    }
    return <div className="empty-state"><Eye size={40} /><p>Preview only for HTML responses.</p></div>
  }

  if (tab === 'Health') {
    const health = response.health || { score: 0, issues: [] }
    const breakdown = response.size_breakdown || { headers: 0, body: 0, total: 0 }
    
    return (
      <div className="health-view">
        <div className="health-summary-row">
          <div className="health-score-circle" data-score={health.score > 80 ? 'good' : health.score > 50 ? 'warn' : 'bad'}>
            <div className="health-score-value">{health.score}</div>
            <div className="health-score-label">Score</div>
          </div>
          
          <div className="health-stats-grid">
             {[
               { label: 'Total Size', value: (breakdown.total / 1024).toFixed(2) + ' KB' },
               { label: 'Headers', value: (breakdown.headers / 1024).toFixed(2) + ' KB' },
               { label: 'Body', value: (breakdown.body / 1024).toFixed(2) + ' KB' },
               { label: 'Latency', value: response.elapsed + 's' }
             ].map(stat => (
                <div key={stat.label} className="health-stat-card">
                  <div className="health-stat-label">{stat.label}</div>
                  <div className="health-stat-value">{stat.value}</div>
               </div>
             ))}
          </div>
        </div>

        <div className="health-details">
           <h4 className="health-details-title">
             Analysis Details
             <span className="health-issues-pill">{health.issues.length} Issues</span>
           </h4>
           <div className="health-issues-list">
             {health.issues.length === 0 && <div className="health-no-issues">No security or performance issues detected.</div>}
             {health.issues.map((issue, i) => (
               <div key={i} className={`health-issue-card ${issue.severity === 'high' ? 'health-issue-card--high' : ''}`}>
                 <div className={`health-issue-dot ${issue.type === 'security' ? 'health-issue-dot--security' : 'health-issue-dot--performance'}`} />
                 <div className="health-issue-copy">
                   <div className="health-issue-message">{issue.msg}</div>
                   <div className="health-issue-meta">{issue.type} • {issue.severity}</div>
                 </div>
               </div>
             ))}
           </div>
        </div>
      </div>
    )
  }

  if (tab === 'Visualize') {
    const data = response.json
    if (!data) return <div className="empty-state">No JSON to visualize</div>
    return (
      <div className="json-visualizer">
        <JsonNode data={data} />
      </div>
    )
  }

  return (
    <pre className="json-tree">
      <code>{response.json ? JSON.stringify(response.json, null, 2) : response.text || 'Empty'}</code>
    </pre>
  )
}
