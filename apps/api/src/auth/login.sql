WITH cleanup AS (
    DELETE FROM hani_internal.sessions WHERE expires_at<=now() OR digest=$1
), reset AS (
    DELETE FROM hani_internal.login_limits WHERE bucket=$2 OR reset_at<=now()
), logged AS (
    UPDATE hani_internal.credentials c SET last_login=now()
    FROM public.profiles p
    WHERE c.profile_id=$3::uuid AND c.password_hash=$5
      AND p.id=c.profile_id AND p.is_active AND p.role::text=$7
      AND c.identifier=$6 AND ($7='ADMIN' OR p.npm=$6)
    RETURNING c.profile_id
)
INSERT INTO hani_internal.sessions(digest,profile_id,expires_at)
SELECT $4,profile_id,now()+interval '12 hours' FROM logged
