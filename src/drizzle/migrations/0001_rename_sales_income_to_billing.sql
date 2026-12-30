-- 0001 概念更名：收支类型「销售收入」→「销售开单」
-- 语义：「销售开单」仅表示已开票/开单确认的销售（形成应收款），不代表已实际收到货款；
-- 实际收到货款请计入「现金收入」（收入类现行口径仅含：销售开单/现金收入/其他收入）。
-- 本迁移仅更名存量数据（transactions.type 与 expense_types.name），幂等可重复执行。

-- 1) 流水表：type 为自由文本，直接更名
UPDATE "transactions" SET "type" = '销售开单' WHERE "type" = '销售收入';
--> statement-breakpoint

-- 2) 收支类型字典：若同一账号/方向下已存在「销售开单」，先删除冗余的旧字典行
--    （transactions.type 是自由文本、不引用字典外键，历史流水不受影响）
DELETE FROM "expense_types" e
WHERE e."name" = '销售收入'
  AND EXISTS (
    SELECT 1 FROM "expense_types" x
    WHERE x."owner_id" IS NOT DISTINCT FROM e."owner_id"
      AND x."direction" = e."direction"
      AND x."name" = '销售开单'
  );
--> statement-breakpoint

-- 3) 其余字典行统一更名
UPDATE "expense_types" SET "name" = '销售开单' WHERE "name" = '销售收入';
