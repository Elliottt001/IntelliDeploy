"""Recovery delivery never logs destination, code, or provider credentials."""
import smtplib
import ssl
from email.message import EmailMessage
from typing import Protocol,Literal
from app.config import settings

class RecoveryDelivery(Protocol):
    def available_for(self,channel:Literal['email','sms'])->bool: ...
    def send(self,*,channel:Literal['email','sms'],destination:str,code:str,expires_minutes:int)->None: ...

class SMTPDelivery:
    def available_for(self,channel):
        return channel=='email' and bool(settings.RECOVERY_SMTP_HOST and settings.RECOVERY_SMTP_SENDER)
    def send(self,*,channel,destination,code,expires_minutes):
        if not self.available_for(channel): raise RuntimeError('Recovery unavailable')
        message=EmailMessage()
        message['Subject']='IntelliDeploy 密码恢复验证码'
        message['From']=settings.RECOVERY_SMTP_SENDER
        message['To']=destination
        message.set_content(f'验证码：{code}。{expires_minutes} 分钟内有效，仅限使用一次。若非本人操作，请忽略。')
        constructor=smtplib.SMTP_SSL if settings.RECOVERY_SMTP_TLS=='ssl' else smtplib.SMTP
        kwargs={'timeout':10}
        if settings.RECOVERY_SMTP_TLS=='ssl': kwargs['context']=ssl.create_default_context()
        with constructor(settings.RECOVERY_SMTP_HOST,settings.RECOVERY_SMTP_PORT,**kwargs) as client:
            if settings.RECOVERY_SMTP_TLS=='starttls': client.starttls(context=ssl.create_default_context())
            if settings.RECOVERY_SMTP_USERNAME: client.login(settings.RECOVERY_SMTP_USERNAME,settings.RECOVERY_SMTP_PASSWORD)
            client.send_message(message)

def get_recovery_delivery()->RecoveryDelivery:
    return SMTPDelivery()
