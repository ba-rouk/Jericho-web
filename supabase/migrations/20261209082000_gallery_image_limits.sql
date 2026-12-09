update storage.buckets
set file_size_limit=52428800,
    allowed_mime_types=case
      when allowed_mime_types is null then array['image/jpeg','image/png','image/webp','image/avif','image/gif']::text[]
      when not ('image/gif'=any(allowed_mime_types)) then array_append(allowed_mime_types,'image/gif')
      else allowed_mime_types
    end
where id in ('jericho-public-gallery','jericho-member-gallery');