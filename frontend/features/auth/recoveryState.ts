export const recoveryAccountKey=(value:string)=>value.includes('@')?value.trim().toLowerCase():value.trim();
export const remainingCooldown=(retryAt:number,now:number)=>Math.max(0,Math.ceil((retryAt-now)/1000));
export function validateRecoveryInput(code:string,password:string):string|null{
 if(!/^[0-9]{8}$/.test(code))return '请输入 8 位数字验证码';
 let bytes=0;
 for(const char of password){
  const cp=char.codePointAt(0)!;
  if(cp>=0xD800&&cp<=0xDFFF)return '新密码包含无效字符';
  bytes+=cp<=0x7F?1:cp<=0x7FF?2:cp<=0xFFFF?3:4;
 }
 return bytes<8||bytes>72?'新密码需为 8–72 个 UTF-8 字节':null;
}
