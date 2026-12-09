UPDATE "Pedido"
SET "clienteCpf" = '***.***.***-' || RIGHT(REGEXP_REPLACE("clienteCpf", '[^0-9]', '', 'g'), 4)
WHERE "clienteCpf" !~ '^\*{3}\.\*{3}\.\*{3}-[0-9]{4}$';
