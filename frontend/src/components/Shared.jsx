import React from 'react'
import { Trash2, Plus } from 'lucide-react'

export const KeyValueTable = ({ items, onUpdate, onAdd, onRemove }) => (
  <table className="data-table">
    <thead>
      <tr><th style={{ width: 30 }}></th><th>Key</th><th>Value</th><th style={{ width: 40 }}></th></tr>
    </thead>
    <tbody>
      {items.map((item, idx) => (
        <tr key={idx}>
          <td><input type="checkbox" checked={item.enabled} onChange={e => onUpdate(idx, 'enabled', e.target.checked)} /></td>
          <td><input placeholder="Key" value={item.key} onChange={e => onUpdate(idx, 'key', e.target.value)} /></td>
          <td><input placeholder="Value" value={item.value} onChange={e => onUpdate(idx, 'value', e.target.value)} /></td>
          <td><button className="icon-button" onClick={() => onRemove(idx)}><Trash2 size={14} /></button></td>
        </tr>
      ))}
      <tr><td colSpan={4}><button className="icon-button" onClick={onAdd} style={{ width: '100%', justifyContent: 'flex-start' }}><Plus size={14} /> Add Row</button></td></tr>
    </tbody>
  </table>
)
