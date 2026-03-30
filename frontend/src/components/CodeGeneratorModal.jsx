import React, { useState } from 'react'
import { X, Copy, Check } from 'lucide-react'
import Editor from '@monaco-editor/react'

export const CodeGeneratorModal = ({ activeTab, onClose }) => {
  const [lang, setLang] = useState('curl')
  const [copied, setCopied] = useState(false)

  if (!activeTab) return null

  const getHeadersObj = () => {
    const h = {}
    if (activeTab.headers) {
      activeTab.headers.filter(x => x.enabled && x.key).forEach(x => { h[x.key] = x.value })
    }
    if (activeTab.auth?.type === 'bearer' && activeTab.auth?.config?.token) {
      h['Authorization'] = `Bearer ${activeTab.auth.config.token}`
    } else if (activeTab.auth?.type === 'basic' && (activeTab.auth?.config?.user || activeTab.auth?.config?.pass)) {
      h['Authorization'] = `Basic ${btoa((activeTab.auth.config.user || '') + ':' + (activeTab.auth.config.pass || ''))}`
    }
    return h
  }

  const generateCode = () => {
    const method = activeTab.method || 'GET'
    let url = activeTab.url || 'https://api.example.com'
    
    // Add params to URL
    if (activeTab.params && activeTab.params.length > 0) {
      const q = activeTab.params.filter(p => p.enabled && p.key).map(p => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`).join('&')
      if (q) url += (url.includes('?') ? '&' : '?') + q
    }

    const headers = getHeadersObj()
    let body = activeTab.body || ''

    if (activeTab.bodyType === 'graphql') {
       body = JSON.stringify({ query: activeTab.gqlQuery, variables: JSON.parse(activeTab.gqlVariables || '{}') })
    } else if (activeTab.bodyType === 'rpc') {
       body = JSON.stringify({ jsonrpc: "2.0", method: activeTab.rpcMethod, params: JSON.parse(activeTab.rpcParams || '[]'), id: 1 })
    }

    if (lang === 'curl') {
      let code = `curl -L -X ${method} '${url}'`
      Object.entries(headers).forEach(([k, v]) => { code += ` \\\n  -H '${k}: ${v}'` })
      if (body && ['POST','PUT','PATCH'].includes(method)) {
        code += ` \\\n  -d '${body.replace(/'/g, "'\\''")}'`
      }
      return code
    }

    if (lang === 'python') {
      let code = `import requests\n\nurl = "${url}"\n`
      if (Object.keys(headers).length > 0) {
        code += `headers = ${JSON.stringify(headers, null, 2)}\n`
      }
      if (body && ['POST','PUT','PATCH'].includes(method)) {
        code += `payload = ${JSON.stringify(body)}\n`
      }
      
      code += `\nresponse = requests.request("${method}", url`
      if (Object.keys(headers).length > 0) code += `, headers=headers`
      if (body && ['POST','PUT','PATCH'].includes(method)) code += `, data=payload`
      code += `)\n\nprint(response.text)`
      return code
    }

    if (lang === 'fetch') {
      let code = `const options = {\n  method: '${method}',\n`
      if (Object.keys(headers).length > 0) {
        code += `  headers: ${JSON.stringify(headers, null, 2).split('\n').join('\n  ')},\n`
      }
      if (body && ['POST','PUT','PATCH'].includes(method)) {
         code += `  body: ${JSON.stringify(body)}\n`
      }
      code += `};\n\nfetch('${url}', options)\n  .then(res => res.json())\n  .then(console.log)\n  .catch(console.error);`
      return code
    }

    if (lang === 'go') {
       return `package main\n\nimport (\n\t"fmt"\n\t"strings"\n\t"net/http"\n\t"io"\n)\n\nfunc main() {\n\turl := "${url}"\n\tmethod := "${method}"\n` + 
       (body ? `\n\tpayload := strings.NewReader(${JSON.stringify(body)})\n\n\treq, err := http.NewRequest(method, url, payload)` : `\n\treq, err := http.NewRequest(method, url, nil)`) +
       `\n\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n` +
       Object.entries(headers).map(([k, v]) => `\treq.Header.Add("${k}", "${v}")\n`).join('') +
       `\n\tres, err := http.DefaultClient.Do(req)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tdefer res.Body.Close()\n\n\tbody, err := io.ReadAll(res.Body)\n\tif err != nil {\n\t\tfmt.Println(err)\n\t\treturn\n\t}\n\tfmt.Println(string(body))\n}`
    }

    return ''
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(generateCode())
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const codeString = generateCode()

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal code-modal" onClick={e => e.stopPropagation()} style={{ width: 800, maxWidth: '90vw' }}>
        <div className="modal-header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12, marginBottom: 16 }}>
          <h3>Code Generation</h3>
          <button className="icon-button" onClick={onClose}><X size={20} /></button>
        </div>
        
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ width: 150, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {['curl', 'python', 'fetch', 'go'].map(vt => (
              <button 
                key={vt} 
                onClick={() => setLang(vt)}
                style={{ 
                  padding: '8px 16px', textAlign: 'left', background: lang === vt ? 'var(--primary-glow)' : 'transparent',
                  color: lang === vt ? 'white' : 'var(--text-muted)', border: 'none', borderRadius: 4, cursor: 'pointer'
                }}
              >
                {vt.toUpperCase()}
              </button>
            ))}
          </div>

          <div style={{ flex: 1, position: 'relative', border: '1px solid var(--border-color)', borderRadius: 8, overflow: 'hidden', height: 400 }}>
             <button 
               onClick={handleCopy}
               style={{ position: 'absolute', top: 8, right: 8, zIndex: 10, background: 'rgba(0,0,0,0.5)', border: '1px solid var(--border-color)', color: 'white', padding: '6px 12px', borderRadius: 4, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
             >
                {copied ? <Check size={16} color="var(--success)" /> : <Copy size={16} />}
                {copied ? 'Copied' : 'Copy'}
             </button>
             <Editor
                height="100%"
                language={lang === 'python' ? 'python' : lang === 'go' ? 'go' : lang === 'fetch' ? 'javascript' : 'shell'}
                theme="vs-dark"
                value={codeString}
                options={{ readOnly: true, minimap: { enabled: false } }}
              />
          </div>
        </div>
      </div>
    </div>
  )
}
