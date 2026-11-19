import importlib.util
from pathlib import Path

def load_proxy():
    path=Path(__file__).resolve().parents[2]/'scripts/mobile_fault_proxy.py'
    spec=importlib.util.spec_from_file_location('mobile_fault_proxy',path)
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    return module

def test_fault_proxy_accepts_only_owned_loopback_environment():
    proxy=load_proxy()
    proxy.validate_upstream('http://127.0.0.1:9202')
    for value in ['https://example.com','http://127.0.0.1:9000','http://user@127.0.0.1:9202','http://127.0.0.1:9202/private']:
        try: proxy.validate_upstream(value)
        except ValueError: pass
        else: raise AssertionError('uncontrolled upstream accepted')

def test_delay_selection_does_not_authorize_or_log_a_bearer():
    proxy=load_proxy()
    from jose import jwt
    token=jwt.encode({'sub':'controlled-owner'},'unit-only-key',algorithm='HS256')
    assert proxy.is_owned_request('/auth/me','Bearer '+token,'controlled-owner')
    assert not proxy.is_owned_request('/api/apps','Bearer '+token,'controlled-owner')
    assert not proxy.is_owned_request('/auth/me','Bearer '+token,'another-owner')
    assert not proxy.is_owned_request('/auth/me','Bearer malformed','controlled-owner')
