ALTER TABLE users ADD COLUMN access_role TEXT NOT NULL DEFAULT 'member';

-- 站点所有者（zerobyte）设为站长；其他已有账号保持默认成员
UPDATE users SET access_role = 'owner' WHERE handle = 'zerobyte';

-- 清理注册时写入的默认通用角色文案，避免与权限组徽标重复
UPDATE users SET role_zh = '', role_en = '' WHERE role_zh = '成员' AND role_en = 'Member';
