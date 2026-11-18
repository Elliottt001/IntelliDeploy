"""Real product API against only the dedicated controlled mobile test database."""
import os
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'scripts'))
from prepare_mobile_acceptance import validate_test_database
validate_test_database(os.environ.get('DATABASE_URL',''))
from app.main import app
import uvicorn
if __name__=='__main__': uvicorn.run(app,host='127.0.0.1',port=int(sys.argv[1]),access_log=False)
