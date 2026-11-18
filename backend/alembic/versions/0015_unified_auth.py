"""Contact identifiers and revocable credentials; no identity merges."""
from alembic import op
import sqlalchemy as sa
revision = '0015_unified_auth'
down_revision = '0014_community_posts'
branch_labels = depends_on = None

def upgrade():
    connection = op.get_bind()
    conflicts = connection.execute(sa.text('SELECT array_agg(id) FROM users WHERE email IS NOT NULL GROUP BY lower(trim(email)) HAVING count(*) > 1')).all()
    if conflicts:
        raise RuntimeError('Run scripts/audit_auth_identifiers.py and resolve normalized email conflicts')
    op.alter_column('users','email',nullable=True)
    op.add_column('users',sa.Column('email_normalized',sa.String(),nullable=True))
    op.add_column('users',sa.Column('phone_e164',sa.String(16),nullable=True))
    for name in ('email_verified','phone_verified'):
        op.add_column('users',sa.Column(name,sa.Boolean(),nullable=False,server_default=sa.false()))
    op.add_column('users',sa.Column('auth_version',sa.Integer(),nullable=False,server_default='0'))
    connection.execute(sa.text('UPDATE users SET email_normalized=lower(trim(email)) WHERE email IS NOT NULL'))
    for name in ('email_normalized','phone_e164'):
        op.create_index('ix_users_'+name,'users',[name],unique=True)
    op.create_table('password_recovery_challenges',
        sa.Column('id',sa.String(32),primary_key=True),
        sa.Column('user_id',sa.Integer(),sa.ForeignKey('users.id'),nullable=True),
        sa.Column('account_digest',sa.String(64),nullable=False,index=True),
        sa.Column('channel',sa.String(8),nullable=False),
        sa.Column('code_digest',sa.String(64),nullable=False),
        sa.Column('expires_at',sa.DateTime(timezone=True),nullable=False),
        sa.Column('attempts',sa.Integer(),nullable=False,server_default='0'),
        sa.Column('consumed_at',sa.DateTime(timezone=True)),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False))

def downgrade():
    if op.get_bind().execute(sa.text('SELECT count(*) FROM users WHERE email IS NULL')).scalar():
        raise RuntimeError('Cannot downgrade while phone-only users exist; disable exchange without deleting users')
    op.drop_table('password_recovery_challenges')
    for name in ('email_normalized','phone_e164'):
        op.drop_index('ix_users_'+name,table_name='users')
    for name in ('email_normalized','phone_e164','email_verified','phone_verified','auth_version'):
        op.drop_column('users',name)
    op.alter_column('users','email',nullable=False)
