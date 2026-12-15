-- $1 session digest, $2 view, $3 search text, $4 status, $5 period, $6 page, $7 student, $8 minimum score, $9 maximum score.
WITH actor AS (
  SELECT p.id,p.full_name,p.study_program,p.role,c.identifier,p.avatar_url,p.preferences
  FROM hani_internal.sessions s
  JOIN public.profiles p ON p.id=s.profile_id AND p.is_active
  JOIN hani_internal.credentials c ON c.profile_id=p.id
  WHERE s.digest=$1 AND s.expires_at>now()
), today AS (
  SELECT (now() AT TIME ZONE 'Asia/Jakarta')::date AS day
), visible AS (
  SELECT t.id,t.user_id,t.created_at,t.started_at,t.submitted_at,t.course_name,t.topic,t.status,
         p.full_name,p.npm,score.final_score,
         (t.created_at AT TIME ZONE 'Asia/Jakarta')::date AS created_day,
         (t.submitted_at AT TIME ZONE 'Asia/Jakarta')::date AS submitted_day
  FROM public.tasks t JOIN actor a ON a.role='ADMIN' OR a.id=t.user_id
  JOIN public.profiles p ON p.id=t.user_id
  LEFT JOIN LATERAL (
    SELECT e.final_score FROM public.submissions s JOIN public.evaluations e ON e.submission_id=s.id
    WHERE s.task_id=t.id AND e.grading_status='GRADED' ORDER BY e.created_at DESC,e.id DESC LIMIT 1
  ) score ON true
), counts AS (
  SELECT submitted_day AS day,count(*) AS n FROM visible
  WHERE submitted_day IS NOT NULL AND ($7='' OR user_id::text=$7) GROUP BY submitted_day
), streaks AS (
  SELECT day,day + (row_number() OVER (ORDER BY day DESC))::int AS series FROM counts
), matches AS (
  SELECT v.*,CASE WHEN $2='history' THEN submitted_at ELSE created_at END AS sort_date
  FROM visible v CROSS JOIN today d
  WHERE ($2<>'history' OR submitted_at IS NOT NULL)
  AND ($7='' OR (v.user_id::text=$7 AND EXISTS (SELECT 1 FROM actor WHERE role='ADMIN')))
  AND ($4='' OR v.status=$4)
  AND ($10='' OR (case when $2='history' then submitted_day else created_day end)::text >= $10)
  AND ($11='' OR (case when $2='history' then submitted_day else created_day end)::text <= $11)
  AND ($8::int IS NULL OR v.final_score >= $8)
  AND ($9::int IS NULL OR v.final_score <= $9)
  AND ($3='' OR strpos(lower(concat_ws(' ',course_name,topic,full_name,npm)),lower($3))>0)
  AND ($5::int=0 OR
       CASE WHEN $2='history' THEN submitted_day ELSE created_day END
         BETWEEN d.day-CASE WHEN $5=-1 THEN 1 ELSE $5-1 END
         AND d.day-CASE WHEN $5=-1 THEN 1 ELSE 0 END)
), people AS (
  SELECT p.id,p.full_name,p.npm,p.is_active,c.last_login,
    (c.last_login AT TIME ZONE 'Asia/Jakarta')::date AS login_day
  FROM public.profiles p
  LEFT JOIN hani_internal.credentials c ON c.profile_id=p.id
  WHERE p.role='USER' AND EXISTS(SELECT 1 FROM actor WHERE role='ADMIN')
), selected AS (
  SELECT * FROM people WHERE ($3='' OR strpos(lower(concat_ws(' ',full_name,npm)),lower($3))>0)
    AND ($4='' OR ($4='active' AND is_active) OR ($4='inactive' AND NOT is_active))
), results AS (
  SELECT CASE WHEN $2='users' THEN (SELECT count(*) FROM selected)
              ELSE (SELECT count(*) FROM matches) END AS total
), paging AS (
  SELECT total,least($6::bigint,greatest(1,(total+9)/10)) AS page FROM results
)
SELECT jsonb_build_object(
 'avatar',a.avatar_url,'preferences',a.preferences,
 'config',(select jsonb_build_object('max',max_questions,'courses',courses,'enabled',generation_enabled,'instructions',case when a.role='ADMIN' then instructions end) from hani_internal.study_config),
 'notices',(select coalesce(jsonb_agg(n order by n.created_at desc),'[]') from
 (select id,title,message,type,created_at from public.notifications where user_id=a.id and not is_read and type in ('tasks','grades') order by created_at desc limit 10) n),
 'name',a.full_name,'identifier',a.identifier,'role',a.role,'program',a.study_program,
 'page',r.page,'matches',r.total,
 'stats',(SELECT jsonb_build_object(
   'total',count(*),'created',count(*) FILTER (WHERE created_day=d.day),
   'today',count(*) FILTER (WHERE submitted_day=d.day),
   'finished',count(submitted_at),'ongoing',count(*) FILTER (WHERE status='IN_PROGRESS'),
   'average',round(avg(final_score),1),'highest',max(final_score)
 ) FROM visible),
 'week',(SELECT jsonb_agg(jsonb_build_object('date',d.day-i,'count',coalesce(c.n,0)) ORDER BY i DESC)
    FROM generate_series(0,6) i LEFT JOIN counts c ON c.day=d.day-i),
 'streak',(SELECT count(*) FROM streaks WHERE series=(SELECT series FROM streaks
    WHERE day>=d.day-1 ORDER BY day DESC LIMIT 1)),
 'students',CASE WHEN a.role='ADMIN' THEN jsonb_build_object(
    'selected',(SELECT full_name FROM people WHERE id::text=$7),
    'profile',(select jsonb_build_object('npm',p.npm,'total',count(v.id),'finished',count(v.submitted_at),
      'average',round(avg(v.final_score),1),'last',max(coalesce(v.submitted_at,v.started_at,v.created_at)),
      'calendar',(select jsonb_agg(jsonb_build_object('day',d.day-i,'state',coalesce((
        select max(case when t.submitted_day=d.day-i then 3 when t.status='IN_PROGRESS' then 2 when t.status='NOT_STARTED' then 1 else 0 end)
        from visible t where t.user_id=p.id and (t.created_day=d.day-i or t.submitted_day=d.day-i)),0)) order by i desc)
        from generate_series(0,27) i))
      from people p left join visible v on v.user_id=p.id where p.id::text=$7 group by p.id,p.npm),
    'count',(SELECT count(*) FROM people),
    'active',(SELECT count(*) FROM people WHERE login_day=d.day),
    'list',(SELECT coalesce(jsonb_agg(item ORDER BY last_login DESC NULLS LAST,id),'[]') FROM (
       SELECT id,last_login,jsonb_build_object('id',id,'name',full_name,'npm',npm,'enabled',is_active,'lastLogin',last_login) AS item
       FROM selected ORDER BY last_login DESC NULLS LAST,id
       LIMIT CASE WHEN $2='users' THEN 10 WHEN $2='dashboard' THEN 4 ELSE 0 END
       OFFSET (r.page-1)*10
    ) users)
 ) END,
 'recent',(SELECT coalesce(jsonb_agg(item ORDER BY sort_date DESC,id),'[]') FROM (
     SELECT sort_date,id,jsonb_build_object('id',id,'name',full_name,'course',course_name,
       'topic',topic,'submitted',submitted_at,'started',started_at,'created',created_at,
       'status',status,'score',final_score) item
     FROM matches ORDER BY sort_date DESC,id
     LIMIT CASE WHEN $2 IN ('tasks','history') THEN 10 WHEN $2='dashboard' THEN 5 ELSE 0 END
     OFFSET (r.page-1)*10
 ) items)
) FROM actor a CROSS JOIN today d CROSS JOIN paging r
