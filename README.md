
![Requests Studio](Requests-studio-banner.png)

Requests Studio is a desktop application for testing and interacting with APIs, similar to Postman. It is built using Pytron-kit, which combines Python backend with a React frontend, and utilizes the `requests` library for handling HTTP requests.

## Features

- **Send HTTP Requests**: Support for GET, POST, PUT, DELETE, and other HTTP methods.
- **Request Collections**: Organize and save your API requests in collections for easy reuse.
- **Response Viewer**: View and analyze API responses with syntax highlighting.
- **Console Drawer**: Monitor logs and debug information.
- **Address Bar**: Easily input and modify request URLs.
- **Sidebar Navigation**: Navigate through your collections and requests.
- **Notifications**: Get feedback on request status and errors.
- **Cross-Platform**: Runs on Windows, macOS, and Linux.

## Prerequisites

- Python 3.8 or higher
- Node.js 16 or higher (for building the frontend)
- pip (Python package manager)

## Installation

1. **Clone the repository** (if applicable) or navigate to the project directory.

2. **Install Python dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Install frontend dependencies**:
   ```bash
   cd frontend
   npm install
   cd ..
   ```

## Running the Application

1. **Start the frontend in development mode** (optional, for development):
   ```bash
   cd frontend
   npm run dev
   ```

2. **Run the main application**:
   ```bash
   python app.py
   ```

The application will launch as a desktop app using Pytron-kit.

## Building the Application

To build a standalone executable:

1. **Build the frontend**:
   ```bash
   cd frontend
   npm run build
   cd ..
   ```

2. **Use PyInstaller to package the app**:
   ```bash
   pyinstaller Requests_Studio.spec
   ```

The built executable will be in the `dist/` directory.

Alternatively, use Pytron CLI for packaging:
```bash
pytron package --installer
```

## Usage

1. Launch the application.
2. Create a new request by selecting the HTTP method and entering the URL in the address bar.
3. Add headers, body, or parameters as needed.
4. Click "Send" to execute the request.
5. View the response in the response viewer.
6. Save requests to collections for future use.

## Project Structure

- `app.py`: Main Python entrypoint and backend logic.
- `settings.json`: Application configuration.
- `frontend/`: React-based frontend.
  - `src/`: Source code for components like `Postman.jsx`, `Request.jsx`, etc.
- `requirements.txt`: Python dependencies.
- `build/`: Build artifacts from PyInstaller.
- `env/`: Virtual environment (if used).

## Contributing

Contributions are welcome! Please fork the repository and submit a pull request.

## License

This project is licensed under the MIT License.