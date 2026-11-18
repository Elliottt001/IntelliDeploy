from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / "frontend" / ".maestro"


def _commands(name: str) -> list[object]:
    metadata, commands = list(yaml.safe_load_all((WORKFLOWS / name).read_text()))
    assert metadata["appId"] == "cn.elliotttzhang.intellideploy"
    assert isinstance(metadata["onFlowStart"], list)
    assert isinstance(commands, list)
    return commands


def _tap_ids(commands: list[object]) -> set[str]:
    return {
        tap["id"]
        for command in commands
        if isinstance(command, dict)
        and isinstance((tap := command.get("tapOn")), dict)
        and "id" in tap
    }


def _wait_visible_ids(commands: list[object]) -> set[str]:
    return {
        visible["id"]
        for command in commands
        if isinstance(command, dict)
        and isinstance((wait := command.get("extendedWaitUntil")), dict)
        and isinstance((visible := wait.get("visible")), dict)
        and "id" in visible
    }


def test_mobile_acceptance_workflows_cover_generation_recovery_and_community_copy():
    generate = _commands("generate.yaml")
    recover = _commands("recover.yaml")
    community = _commands("community.yaml")

    assert _tap_ids(generate) >= {
        "create-app",
        "open-app",
    }
    assert _tap_ids(recover) >= {
        "refresh-job",
        "send-message",
    }
    assert _tap_ids(community) >= {
        "copy-publication",
    }
    assert "open-app" in _wait_visible_ids(generate)
    assert "open-app" in _wait_visible_ids(community)


from pathlib import Path
import yaml

ROOT=Path(__file__).resolve().parents[2]/'frontend/.maestro'
def load(name):
 with (ROOT/name).open() as stream: return list(yaml.safe_load_all(stream))

def test_common_auth_uses_semantic_selectors_and_runtime_credentials():
 config,commands=load('mobile-remaining-auth.yaml')
 assert config['appId']=='cn.elliotttzhang.intellideploy'
 nested=next(command['runFlow']['commands'] for command in commands if isinstance(command,dict) and 'runFlow' in command and any('inputText' in value for value in command['runFlow']['commands']))
 assert {'inputText':'${MAESTRO_USERNAME}'} in nested
 assert {'inputText':'${MAESTRO_PASSWORD}'} in nested
 assert {'assertVisible':{'id':'home-bottom-nav'}} in commands
 assert not any('point' in str(command) for command in commands)

def test_platform_flows_reuse_auth_navigation_and_session():
 for platform in ('ios','android'):
  _,commands=load(f'mobile-remaining-{platform}.yaml')
  assert {'runFlow':'mobile-remaining-auth.yaml'} in commands
  assert {'runFlow':'mobile-remaining-navigation.yaml'} in commands
  assert {'runFlow':'mobile-remaining-session.yaml'} in commands

def test_navigation_has_content_assertions_after_actions():
 _,commands=load('mobile-remaining-navigation.yaml')
 for target in ('mobile-store','mobile-community','mobile-products'):
  assert {'assertVisible':{'id':target}} in commands

def test_session_requires_restart_and_route_content():
 _,commands=load('mobile-remaining-session.yaml')
 assert {'stopApp':None} in commands or 'stopApp' in commands
 assert {'assertVisible':{'id':'home-bottom-nav'}} in commands
