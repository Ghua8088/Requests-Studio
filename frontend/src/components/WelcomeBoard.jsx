import React from 'react'
import { Plus, FolderPlus, Globe, Zap, Settings } from 'lucide-react'

export const WelcomeBoard = ({ onNewRequest, onNewCollection, onNewEnv }) => {
  return (
    <div className="welcome-board">
      <div className="welcome-content">
        <div className="welcome-header">
          <div className="welcome-logo">
            <Zap size={48} className="zap-icon" />
          </div>
          <h1>Welcome to Requests Studio</h1>
          <p>Supercharge your API development workflow</p>
        </div>

        <div className="welcome-grid">
          <div className="welcome-card" onClick={onNewRequest}>
            <div className="card-icon request">
              <Plus size={24} />
            </div>
            <div className="card-text">
              <h3>New Request</h3>
              <p>Create a new HTTP, WebSocket, or gRPC request</p>
            </div>
          </div>

          <div className="welcome-card" onClick={onNewCollection}>
            <div className="card-icon collection">
              <FolderPlus size={24} />
            </div>
            <div className="card-text">
              <h3>New Collection</h3>
              <p>Organize your requests into logical groups</p>
            </div>
          </div>

          <div className="welcome-card" onClick={onNewEnv}>
            <div className="card-icon environment">
              <Globe size={24} />
            </div>
            <div className="card-text">
              <h3>New Environment</h3>
              <p>Manage variables for different stages (Dev, Prod)</p>
            </div>
          </div>
        </div>

        <div className="welcome-footer">
          <p>Press <kbd>Ctrl</kbd> + <kbd>N</kbd> for a new tab</p>
        </div>
      </div>
    </div>
  )
}
