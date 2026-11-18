"""Contact identifiers do not imply verified ownership."""
import re
from dataclasses import dataclass
from typing import Literal

@dataclass(frozen=True)
class NormalizedAccount:
    kind: Literal['email','phone','username']
    value: str

def normalize_account(raw: str, *, allow_username: bool = True) -> NormalizedAccount:
    value = raw.strip()
    if not value or len(value) > 254 or not value.isascii():
        # Legacy usernames may be Unicode; contact identifiers are ASCII.
        if allow_username and value and '@' not in value and not value.startswith('+') and len(value) <= 150 and not any(c.isspace() for c in value):
            return NormalizedAccount('username', value)
        raise ValueError('账号格式无效')
    if '@' in value:
        if not re.fullmatch(r"[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?",value):
            raise ValueError('邮箱格式无效')
        return NormalizedAccount('email',value.lower())
    compact = value.replace(' ','').replace('-','')
    if re.fullmatch(r'1[3-9][0-9]{9}',compact):
        return NormalizedAccount('phone','+86'+compact)
    if re.fullmatch(r'\+[1-9][0-9]{7,14}',compact):
        return NormalizedAccount('phone',compact)
    if compact.isdigit() or value.startswith('+'):
        raise ValueError('手机号格式无效，国际号码必须包含国家码')
    if allow_username and len(value) <= 150 and not any(c.isspace() for c in value):
        return NormalizedAccount('username',value)
    raise ValueError('账号格式无效')

def validate_new_password(password: str) -> str:
    if not 8 <= len(password.encode('utf-8')) <= 72:
        raise ValueError('密码必须为 8–72 个 UTF-8 字节')
    return password
