import importlib.util
from pathlib import Path

def test_controlled_return_page_never_echoes_callback_credentials():
    path=Path(__file__).resolve().parents[2]/'scripts/mobile_delivery_fixture.py'
    spec=importlib.util.spec_from_file_location('mobile_delivery_fixture',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    page=module.return_page('owned-app','owned-job').decode()
    assert '受控交付夹具' in page
    assert 'intellideploy://app-detail/owned-app' in page
    assert 'owned-job' in page
    assert 'access_token' not in page and '?code=' not in page
