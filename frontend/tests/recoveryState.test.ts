import {expect,test} from 'vitest';
import {remainingCooldown,validateRecoveryInput,recoveryAccountKey} from '../features/auth/recoveryState';
test('elapsed time, including suspended periods, determines resend availability',()=>{
 expect(remainingCooldown(60000,0)).toBe(60);
 expect(remainingCooldown(60000,59999)).toBe(1);
 expect(remainingCooldown(60000,60500)).toBe(0);
});
test('email cooldowns normalize case while legacy usernames retain their identity',()=>{
 expect(recoveryAccountKey(' OWNER@EXAMPLE.COM ')).toBe('owner@example.com');
 expect(recoveryAccountKey(' LegacyUser ')).toBe('LegacyUser');
 expect(recoveryAccountKey('LegacyUser')).not.toBe(recoveryAccountKey('legacyuser'));
});
test('recovery requires eight ASCII digits and preserves whitespace in valid passwords',()=>{
 expect(validateRecoveryInput('12345678',' valid-password ')).toBeNull();
 expect(validateRecoveryInput('１２３４５６７８','password123')).not.toBeNull();
 expect(validateRecoveryInput('1234567','password123')).not.toBeNull();
 expect(validateRecoveryInput('12345678','short')).not.toBeNull();
 expect(validateRecoveryInput('12345678','中'.repeat(24))).toBeNull();
 expect(validateRecoveryInput('12345678','中'.repeat(25))).not.toBeNull();
 expect(validateRecoveryInput('12345678','\uD800bad-password')).not.toBeNull();
});
