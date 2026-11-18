import {Text} from 'react-native';
import AuthSupportPage,{supportStyles as styles} from '../../features/auth/AuthSupportPage';
export default function PrivacyScreen(){return <AuthSupportPage title="隐私协议">
 <Text style={styles.text}>IntelliDeploy 隐私说明 · 2026-11-18</Text>
 <Text accessibilityRole="header" style={styles.title}>账号与联系方式</Text>
 <Text style={styles.text}>我们使用你提交的邮箱或手机号作为账号标识，并保存密码的安全摘要，用于登录与账号恢复。仅填写联系方式不代表归属已经验证，手机号不会作为公开作者名称展示。</Text>
 <Text accessibilityRole="header" style={styles.title}>应用与任务数据</Text>
 <Text style={styles.text}>你提交的需求、对话、应用与任务记录用于提供产品功能。私有内容只在账号权限范围内读取；只有你明确发布的内容进入公开社区。分享入口不会自动发布私有应用。</Text>
 <Text accessibilityRole="header" style={styles.title}>登录与恢复</Text>
 <Text style={styles.text}>勾选“记住我”会在设备安全存储中保存有期限的凭证；未勾选仅在应用进程内保存。退出登录会清理凭证。恢复密码需验证发送至联系方式的短期单次验证码，并撤销旧登录凭证。</Text>
 <Text accessibilityRole="header" style={styles.title}>阅读与同意</Text>
 <Text style={styles.text}>阅读本页与登录页勾选同意是两个独立操作。你可以返回登录页后决定是否同意。找回服务未配置时我们会说明服务不可用，不会声称验证码已经送达。</Text>
 </AuthSupportPage>;}
