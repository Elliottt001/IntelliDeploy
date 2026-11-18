"""SMTP adapter boundaries; real TLS tests opt in to the loopback receiver."""
import os
import secrets
import ssl
from uuid import uuid4
import pytest

def test_mail_certificates_preserve_private_keys_and_loopback_identity(tmp_path):
 import importlib.util
 from pathlib import Path
 from cryptography import x509
 path=Path(__file__).resolve().parents[2]/'scripts/prepare_mobile_mail.py'
 spec=importlib.util.spec_from_file_location('mail_prepare',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 directory=module.prepare(tmp_path/'mail')
 assert (directory/'server.key').stat().st_mode&0o777==0o600
 assert (directory/'ca.key').stat().st_mode&0o777==0o600
 certificate=x509.load_pem_x509_certificate((directory/'server.crt').read_bytes())
 assert certificate.extensions.get_extension_for_class(x509.SubjectAlternativeName).value.get_values_for_type(x509.DNSName)==['localhost']
 assert certificate.extensions.get_extension_for_class(x509.AuthorityKeyIdentifier).value.key_identifier
 with pytest.raises(FileExistsError):module.prepare(directory)

def test_code_parser_rejects_foreign_or_ambiguous_messages():
 import importlib.util
 import sys
 from pathlib import Path
 path=Path(__file__).resolve().parents[2]/'scripts'
 sys.path.insert(0,str(path))
 try:
  spec=importlib.util.spec_from_file_location('email_verify',path/'verify_mobile_email_recovery.py')
  module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
  email='parser@mobile-acceptance.example.com'
  assert module.message_code({'To':[{'Address':email}],'Text':'验证码：12345678。10 分钟内有效'},email)=='12345678'
  for message in [{'To':[{'Address':'other@example.com'}],'Text':'12345678'},
                  {'To':[{'Address':email}],'Text':'12345678 87654321'},
                  {'To':[{'Address':email}],'Text':'123456789'}]:
   with pytest.raises(ValueError):module.message_code(message,email)
 finally:sys.path.remove(str(path))

def configure(monkeypatch):
 from app.config import settings
 for key,value in {'RECOVERY_SMTP_HOST':'127.0.0.1','RECOVERY_SMTP_PORT':19125,'RECOVERY_SMTP_SENDER':'recovery@mobile-acceptance.example.com','RECOVERY_SMTP_TLS':'starttls','RECOVERY_SMTP_USERNAME':'','RECOVERY_SMTP_PASSWORD':''}.items():monkeypatch.setattr(settings,key,value)

def test_unconfigured_smtp_and_sms_are_unavailable(monkeypatch):
 from app.auth.delivery import SMTPDelivery
 from app.config import settings
 monkeypatch.setattr(settings,'RECOVERY_SMTP_HOST','')
 delivery=SMTPDelivery()
 assert not delivery.available_for('email')
 assert not delivery.available_for('sms')
 with pytest.raises(RuntimeError):delivery.send(channel='sms',destination='test',code='00000000',expires_minutes=10)

def test_delivery_refusal_rolls_back_challenge(pg_session,monkeypatch):
 from fastapi.testclient import TestClient
 from sqlalchemy import select,func
 from app.main import app
 from app.database import get_db
 from app.auth.delivery import get_recovery_delivery
 from app.auth.models import PasswordRecoveryChallenge
 from app.auth.service import authenticate_or_create
 email=uuid4().hex+'@mobile-acceptance.example.com'
 authenticate_or_create(pg_session,email,secrets.token_urlsafe(24))
 class Refused:
  def available_for(self,channel):return channel=='email'
  def send(self,**kwargs):raise RuntimeError('controlled refusal')
 def database():yield pg_session
 before=pg_session.scalar(select(func.count()).select_from(PasswordRecoveryChallenge))
 app.dependency_overrides[get_db]=database
 app.dependency_overrides[get_recovery_delivery]=lambda:Refused()
 try:
  with TestClient(app) as client:
   response=client.post('/auth/password-recovery/request',json={'account':email})
  assert response.status_code==503
  assert pg_session.scalar(select(func.count()).select_from(PasswordRecoveryChallenge))==before
 finally:
  app.dependency_overrides.pop(get_db,None);app.dependency_overrides.pop(get_recovery_delivery,None)

@pytest.mark.skipif(os.environ.get('MOBILE_SMTP_TEST')!='1',reason='Requires controlled loopback TLS receiver')
def test_real_smtp_rejects_untrusted_ca(monkeypatch):
 from app.auth.delivery import SMTPDelivery
 configure(monkeypatch)
 monkeypatch.delenv('SSL_CERT_FILE',raising=False)
 with pytest.raises(ssl.SSLCertVerificationError):
  SMTPDelivery().send(channel='email',destination='tls-test@mobile-acceptance.example.com',code=f'{secrets.randbelow(10**8):08d}',expires_minutes=10)

@pytest.mark.skipif(os.environ.get('MOBILE_SMTP_TEST')!='1',reason='Requires controlled loopback TLS receiver')
def test_real_smtp_trusted_delivery(monkeypatch):
 from app.auth.delivery import SMTPDelivery
 configure(monkeypatch)
 assert os.environ.get('SSL_CERT_FILE')
 SMTPDelivery().send(channel='email',destination='tls-test@mobile-acceptance.example.com',code=f'{secrets.randbelow(10**8):08d}',expires_minutes=10)
