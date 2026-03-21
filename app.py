import logging
from pytron import App
from api.handlers import register_handlers
from core.db import init_db

# Initialize App
app = App()

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger('requests_wrapper')
if not logger.handlers:
    fh = logging.FileHandler('requests_wrapper.log')
    fh.setFormatter(logging.Formatter('%(asctime)s %(levelname)s %(message)s'))
    logger.addHandler(fh)
logger.setLevel(logging.INFO)

# Register Handlers
register_handlers(app)

if __name__ == '__main__':
    logger.info("Initializing Database...")
    init_db()
    logger.info("Starting Requests Studio Backend...")
    app.run()
