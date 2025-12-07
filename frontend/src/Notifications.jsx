import React from 'react'

export default function Notifications({ notifications = [] }) {
  return (
    <div className="notifications">
      {notifications.map(n => (
        <div key={n.id} className={`notification ${n.level}`}>
          {n.message}
        </div>
      ))}
    </div>
  )
}
