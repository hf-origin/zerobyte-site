ALTER TABLE works ADD COLUMN preview TEXT NOT NULL DEFAULT '';

-- 作品不再使用外链；清空旧的外链数据（当前均为测试作品）
UPDATE works SET link = '';
