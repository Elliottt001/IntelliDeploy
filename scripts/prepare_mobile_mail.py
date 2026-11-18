"""Create private loopback test certificates while preserving system trust roots."""
import argparse
import ipaddress
import os
import ssl
from datetime import datetime,timedelta,timezone
from pathlib import Path
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID,ExtendedKeyUsageOID

def prepare(directory):
 directory=Path(directory);directory.mkdir(mode=0o700,parents=True,exist_ok=False)
 now=datetime.now(timezone.utc);ca_key=rsa.generate_private_key(public_exponent=65537,key_size=2048);key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
 name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'IntelliDeploy controlled mobile test CA')])
 def builder(subject,public):
  return x509.CertificateBuilder().subject_name(subject).issuer_name(name).public_key(public).serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(minutes=5)).not_valid_after(now+timedelta(days=7))
 ca=builder(name,ca_key.public_key()).add_extension(x509.BasicConstraints(ca=True,path_length=0),critical=True).add_extension(x509.KeyUsage(digital_signature=True,content_commitment=False,key_encipherment=False,data_encipherment=False,key_agreement=False,key_cert_sign=True,crl_sign=True,encipher_only=None,decipher_only=None),critical=True).add_extension(x509.SubjectKeyIdentifier.from_public_key(ca_key.public_key()),critical=False).add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()),critical=False).sign(ca_key,hashes.SHA256())
 certificate=builder(x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'localhost')]),key.public_key()).add_extension(x509.BasicConstraints(ca=False,path_length=None),critical=True).add_extension(x509.SubjectAlternativeName([x509.DNSName('localhost'),x509.IPAddress(ipaddress.ip_address('127.0.0.1'))]),critical=False).add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(ca_key.public_key()),critical=False).add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()),critical=False).add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]),critical=False).sign(ca_key,hashes.SHA256())
 for filename,private in [('ca.key',ca_key),('server.key',key)]:
  descriptor=os.open(directory/filename,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600)
  with os.fdopen(descriptor,'wb') as file:file.write(private.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
 (directory/'ca.crt').write_bytes(ca.public_bytes(serialization.Encoding.PEM));(directory/'server.crt').write_bytes(certificate.public_bytes(serialization.Encoding.PEM))
 roots=ssl.create_default_context().get_ca_certs(binary_form=True)
 (directory/'ca-bundle.pem').write_text(''.join(ssl.DER_cert_to_PEM_cert(value) for value in roots)+ca.public_bytes(serialization.Encoding.PEM).decode())
 return directory

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--run-root',required=True);args=parser.parse_args()
 print(prepare(Path(args.run_root)/'mail-certs'))
