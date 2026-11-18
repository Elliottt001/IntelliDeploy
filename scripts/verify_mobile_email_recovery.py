"""Verify real local SMTP recovery, without recording messages, codes or tokens."""
import argparse
import json
import re
import secrets
import time
from pathlib import Path
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from prepare_mobile_acceptance import validate_test_database,write_private
import os

def request(base,path,body=None,token=None,method=None):
 headers={'Content-Type':'application/json'}
 if token:headers['Authorization']='Bearer '+token
 req=Request(base+path,data=json.dumps(body).encode() if body is not None else None,headers=headers,method=method)
 try:
  with urlopen(req,timeout=10) as response:
   data=response.read()
   return response.status,json.loads(data) if data and 'application/json' in response.headers.get('Content-Type','') else None
 except HTTPError as response:return response.code,None

def message_code(message,email):
 if [value.get('Address') for value in message.get('To',[])]!=[email]:raise ValueError('Unexpected recovery recipient')
 codes=re.findall(r'(?<![0-9])[0-9]{8}(?![0-9])',message.get('Text',''))
 if len(codes)!=1:raise ValueError('Ambiguous recovery code')
 return codes[0]

def receive(mail,email,previous):
 selected=[];deadline=time.monotonic()+15
 while time.monotonic()<deadline:
  status,messages=request(mail,'/api/v1/messages')
  if status!=200:raise ValueError('Receiver polling failed')
  selected=[item for item in messages.get('messages',[]) if item['ID'] not in previous and [v.get('Address') for v in item.get('To',[])]==[email]]
  if selected:break
  time.sleep(.2)
 if len(selected)!=1:raise ValueError('Missing or ambiguous run message')
 message_id=selected[0]['ID'];status,message=request(mail,'/api/v1/message/'+message_id)
 if status!=200:raise ValueError('Message fetch failed')
 return message_id,message_code(message,email)

def main():
 parser=argparse.ArgumentParser();parser.add_argument('--run-root',required=True);parser.add_argument('--resend',action='store_true');args=parser.parse_args()
 validate_test_database(os.environ.get('DATABASE_URL',''))
 root=Path(args.run_root);path=root/'credentials.json'
 if path.stat().st_mode&0o077:raise ValueError('Credentials must remain private')
 credentials=json.loads(path.read_text());email=credentials['email']
 if not re.fullmatch(r'mobile-[a-f0-9]{32}@mobile-acceptance\.example\.com',email):raise ValueError('Not a controlled run account')
 api='http://127.0.0.1:9202';mail='http://127.0.0.1:18025'
 from app.database import SessionLocal
 from app.models.user import User
 from app.billing.models import QuotaGrant
 from sqlalchemy import select,func
 def counts():
  with SessionLocal() as session:
   return (session.scalar(select(func.count()).select_from(User)),session.scalar(select(func.count()).select_from(QuotaGrant)))
 before=counts()
 status,login=request(api,'/auth/exchange',{'account':credentials['username'],'password':credentials['password']})
 if status!=200:raise ValueError('Existing controlled account authentication failed')
 token=login['access_token']
 status,old=request(mail,'/api/v1/messages')
 if status!=200:raise ValueError('Receiver unavailable')
 previous={item['ID'] for item in old.get('messages',[])}
 status,_=request(api,'/auth/password-recovery/request',{'account':credentials['username']})
 if status!=202:raise ValueError('Recovery request failed')
 message_id,code=receive(mail,email,previous);owned_messages=[message_id]
 password=secrets.token_urlsafe(24)
 resend_verified=False
 if args.resend:
  old_code=code
  print('Waiting for the real recovery resend cooldown',flush=True)
  time.sleep(61)
  status,_=request(api,'/auth/password-recovery/request',{'account':credentials['username']})
  if status!=202:raise ValueError('Real resend failed')
  previous.add(message_id)
  message_id,code=receive(mail,email,previous);owned_messages.append(message_id)
  status,_=request(api,'/auth/password-recovery/confirm',{'account':credentials['username'],'code':old_code,'new_password':password})
  if status!=400:raise ValueError('Old code remained valid after resend')
  resend_verified=True
 body={'account':credentials['username'],'code':code,'new_password':password}
 status,_=request(api,'/auth/password-recovery/confirm',body)
 if status!=204:raise ValueError('Reset failed')
 old_token_status,_=request(api,'/auth/me',token=token)
 old_password_status,_=request(api,'/auth/exchange',{'account':credentials['username'],'password':credentials['password']})
 new_status,_=request(api,'/auth/exchange',{'account':credentials['username'],'password':password})
 replay_status,_=request(api,'/auth/password-recovery/confirm',body)
 if (old_token_status,old_password_status,new_status,replay_status)!=(401,401,200,400):raise ValueError('Credential revocation or replay validation failed')
 if counts()!=before:raise ValueError('Reset changed user or grant counts')
 credentials['password']=password;write_private(path,credentials)
 status,_=request(mail,'/api/v1/messages',{'IDs':owned_messages},method='DELETE')
 if status!=200:raise ValueError('Owned message cleanup failed')
 result={'schema':1,'delivery':'controlled-local-SMTP-STARTTLS','status':'PASS','request':202,'confirm':204,'oldJWT':401,'oldPassword':401,'newPassword':200,'replay':400,'userAndGrantCountsUnchanged':True,'ownedMessageDeleted':True,'realResendVerified':resend_verified,'productionDelivery':'NOT_RUN','sms':'EXCLUDED'}
 (root/'email-delivery.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))

if __name__=='__main__':
 try:main()
 except Exception as error:
  print('Controlled recovery verification failed: '+type(error).__name__)
  raise SystemExit(1) from None
