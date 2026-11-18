"""Read-only normalized-email collision audit. No contact values are printed."""
from sqlalchemy import text
from app.database import engine

def audit(connection):
    return [list(row[0]) for row in connection.execute(text(
        'SELECT array_agg(id ORDER BY id) FROM users WHERE email IS NOT NULL GROUP BY lower(trim(email)) HAVING count(*) > 1'))]

if __name__ == '__main__':
    import json
    with engine.connect() as connection:
        conflicts = audit(connection)
    print(json.dumps({'conflicting_user_ids':conflicts}))
    raise SystemExit(bool(conflicts))
