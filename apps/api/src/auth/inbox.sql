WITH contacts AS (
 SELECT p.id,p.full_name,p.npm,last.content,last.attachment_url,last.created_at,
 (SELECT count(*) FROM public.messages m WHERE m.conversation_id=c.id AND m.sender_id=p.id AND m.read_at IS NULL) AS unread
 FROM public.profiles p LEFT JOIN public.conversations c ON c.user_id=p.id
 LEFT JOIN LATERAL (SELECT * FROM public.messages WHERE conversation_id=c.id ORDER BY created_at DESC,id DESC LIMIT 1) last ON true
 WHERE p.role='USER' AND p.is_active AND ($1='' OR strpos(lower(concat_ws(' ',p.full_name,p.npm)),lower($1))>0)
), filtered AS (SELECT * FROM contacts WHERE NOT $2 OR unread>0)
SELECT jsonb_build_object('total',(SELECT count(*) FROM filtered),'contacts',
 coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',full_name,'npm',npm,'at',created_at,'unread',unread,
 'preview',coalesce(nullif(left(content,100),''),case when attachment_url is not null then 'Gambar' end)) ORDER BY created_at DESC NULLS LAST,full_name,id)
 FROM (SELECT * FROM filtered ORDER BY created_at DESC NULLS LAST,full_name,id LIMIT 20 OFFSET $3) page),'[]'))
