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
      <div className="json-line" style={{ paddingLeft: 20 }}>
        {name && <span className="json-key">{name}: </span>}
        <span className={`json-value ${typeof data}`}>{JSON.stringify(data)}</span>
      </div>
    )
  }

  const entries = isArray ? data : Object.entries(data)
  const count = isArray ? data.length : entries.length

  return (
    <div className="json-node" style={{ paddingLeft: depth === 0 ? 0 : 20 }}>
      <div className="json-line json-toggle" onClick={toggle} style={{ cursor: 'pointer' }}>
        <span style={{ 
          display: 'inline-block', 
          transform: collapsed ? 'rotate(0deg)' : 'rotate(90deg)', 
          transition: 'transform 0.1s',
          fontSize: '0.6rem',
          marginRight: 4
        }}>▶</span>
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
      <div style={{ padding: 20 }}>
        <table className="data-table">
          <tbody>
            {Object.entries(response.headers || {}).map(([k, v]) => (
              <tr key={k}>
                <td style={{ color: 'var(--primary)', fontWeight: 700, width: '30%' }}>{k}</td>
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
      return <iframe srcDoc={response.text} sandbox="" style={{ width: '100%', height: '100%', border: 'none', background: 'white' }} title="Preview" />
    }
    return <div className="empty-state"><Eye size={40} /><p>Preview only for HTML responses.</p></div>
  }

  if (tab === 'Health') {
    const health = response.health || { score: 0, issues: [] }
    const breakdown = response.size_breakdown || { headers: 0, body: 0, total: 0 }
    
    return (
      <div className="health-view" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 40 }}>
          <div className="health-score-circle" style={{ 
            width: 120, height: 120, borderRadius: '50%', 
            border: `8px solid ${health.score > 80 ? 'var(--success)' : health.score > 50 ? 'var(--warning)' : 'var(--danger)'}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column',
            boxShadow: `0 0 20px ${health.score > 80 ? 'rgba(0,245,212,0.2)' : 'rgba(255,158,0,0.2)'}`
          }}>
            <div style={{ fontSize: '2.5rem', fontWeight: 900 }}>{health.score}</div>
            <div style={{ fontSize: '0.65rem', opacity: 0.6, textTransform: 'uppercase', letterSpacing: 1 }}>Score</div>
          </div>
          
          <div style={{ display: 'flex', flex: 1, gap: 16 }}>
             {[
               { label: 'Total Size', value: (breakdown.total / 1024).toFixed(2) + ' KB' },
               { label: 'Headers', value: (breakdown.headers / 1024).toFixed(2) + ' KB' },
               { label: 'Body', value: (breakdown.body / 1024).toFixed(2) + ' KB' },
               { label: 'Latency', value: response.elapsed + 's' }
             ].map(stat => (
               <div key={stat.label} style={{ flex: 1, background: 'rgba(255,255,255,0.03)', padding: 16, borderRadius: 12, border: '1px solid var(--border-color)' }}>
                 <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 4 }}>{stat.label}</div>
                 <div style={{ fontWeight: 800 }}>{stat.value}</div>
               </div>
             ))}
          </div>
        </div>

        <div>
           <h4 style={{ marginBottom: 16, fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 8 }}>
             Analysis Details
             <span style={{ fontSize: '0.7rem', background: 'rgba(255,255,255,0.05)', padding: '2px 8px', borderRadius: 99 }}>{health.issues.length} Issues</span>
           </h4>
           <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
             {health.issues.length === 0 && <div style={{ color: 'var(--success)', fontSize: '0.9rem' }}>✨ No security or performance issues detected.</div>}
             {health.issues.map((issue, i) => (
               <div key={i} style={{ 
                 display: 'flex', alignItems: 'center', gap: 12, 
                 padding: 16, borderRadius: 12, 
                 background: issue.severity === 'high' ? 'rgba(241,91,181,0.05)' : 'rgba(255,255,255,0.02)',
                 border: `1px solid ${issue.severity === 'high' ? 'var(--danger)' : 'var(--border-color)'}`
               }}>
                 <div style={{ 
                   width: 8, height: 8, borderRadius: '50%', 
                   background: issue.type === 'security' ? 'var(--danger)' : 'var(--warning)' 
                 }} />
                 <div style={{ flex: 1 }}>
                   <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{issue.msg}</div>
                   <div style={{ fontSize: '0.7rem', opacity: 0.5, textTransform: 'uppercase' }}>{issue.type} • {issue.severity}</div>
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
      <div className="json-visualizer" style={{ padding: 20, fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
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
