import pytest
from app.auth.identifiers import NormalizedAccount, normalize_account, validate_new_password

@pytest.mark.parametrize('raw,kind,value', [
 (' User@Example.COM ', 'email', 'user@example.com'),
 ('138-0013-8000','phone','+8613800138000'),
 ('+1 415-555-2671','phone','+14155552671'),
 ('legacy-owner','username','legacy-owner'),
])
def test_normalization(raw,kind,value):
    assert normalize_account(raw) == NormalizedAccount(kind,value)

@pytest.mark.parametrize('raw',['4155552671','+0123456789','+123','user@@test','x@ test','', '123'])
def test_invalid_identifier(raw):
    with pytest.raises(ValueError): normalize_account(raw)

@pytest.mark.parametrize('password',['1234567','界'*25])
def test_new_password_byte_limits(password):
    with pytest.raises(ValueError): validate_new_password(password)

def test_password_preserves_spaces():
    assert validate_new_password(' 12345678 ') == ' 12345678 '
