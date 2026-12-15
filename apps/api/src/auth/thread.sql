WITH room AS (SELECT id FROM public.conversations WHERE user_id=$1::uuid),
 recent AS (
 SELECT m.*,m.sender_id=$1::uuid AS student FROM public.messages m JOIN room r ON m.conversation_id=r.id
 WHERE $3::uuid IS NULL OR (m.created_at,m.id)<(SELECT b.created_at,b.id FROM public.messages b WHERE b.id=$3::uuid AND b.conversation_id=r.id)
 ORDER BY m.created_at DESC,m.id DESC LIMIT 31
)
SELECT jsonb_build_object('name',p.full_name,'avatar',p.avatar_url,
 'online',coalesce(p.chat_seen_at>now()-interval '65 seconds',false),
 'more',(select count(*)>30 from recent),
 'messages',coalesce((select jsonb_agg(jsonb_build_object('id',id,'mine',student<>$2,'text',content,'image',attachment_url,
 'read',read_at is not null,'at',created_at) ORDER BY created_at,id)
 FROM (select * from recent order by created_at desc,id desc limit 30) page),'[]'))
 FROM public.profiles p WHERE p.is_active AND
 (($2 AND p.id=$1::uuid AND p.role='USER') OR (NOT $2 AND p.role='ADMIN')) ORDER BY p.created_at,p.id LIMIT 1
