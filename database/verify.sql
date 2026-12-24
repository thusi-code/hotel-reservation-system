select
    c.relname as relation,
    a.attname as field,
    format_type(a.atttypid,a.atttypmod) as type,
    a.attnotnull as required,
    a.attidentity as identity,
    a.attgenerated as generated,
    pg_get_expr(d.adbin,d.adrelid) as expression
from pg_class c
join pg_attribute a
    on a.attrelid=c.oid
left join pg_attrdef d
    on d.adrelid=c.oid
    and d.adnum=a.attnum
where c.relnamespace='public'::regnamespace
    and c.relkind in ('r','p')
    and a.attnum>0
    and not a.attisdropped
order by 1,a.attnum;


select
    conrelid::regclass::text as relation,
    pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace='public'::regnamespace
order by 1,2;


select
    indexdef
from pg_indexes
where schemaname='public'
order by indexname;