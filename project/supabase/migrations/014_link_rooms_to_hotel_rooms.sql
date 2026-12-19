-- ============================================================
-- Link physical rooms (public.rooms) directly to customer
-- listings (public.hotel_rooms) to eliminate cross-listing
-- room overlap and keyword-based guessing.
-- ============================================================

-- 1. Add foreign key column and index
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS hotel_room_id UUID
  REFERENCES public.hotel_rooms(id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_rooms_hotel_room_id
  ON public.rooms(hotel_room_id);

-- 2. Assign each of the 28 seeded physical rooms to exactly one listing
WITH mapping (room_number, hotel_title) AS (
  VALUES
    -- Standard (7 rooms -> 4 / 3)
    ('101', 'Phòng Standard - Cedars (Fis Hotel)'),
    ('102', 'Phòng Standard - Cedars (Fis Hotel)'),
    ('103', 'Phòng Standard - Cedars (Fis Hotel)'),
    ('201', 'Phòng Standard - Cedars (Fis Hotel)'),
    ('202', 'Phòng Standard - Ship & Castle (Fis Hotel)'),
    ('301', 'Phòng Standard - Ship & Castle (Fis Hotel)'),
    ('401', 'Phòng Standard - Ship & Castle (Fis Hotel)'),

    -- Deluxe (7 rooms -> 4 / 3)
    ('104', 'Phòng Deluxe - Bell (Fis Hotel)'),
    ('105', 'Phòng Deluxe - Bell (Fis Hotel)'),
    ('203', 'Phòng Deluxe - Bell (Fis Hotel)'),
    ('204', 'Phòng Deluxe - Bell (Fis Hotel)'),
    ('302', 'Phòng Premium Deluxe - Holiday Inn (Fis Hotel)'),
    ('303', 'Phòng Premium Deluxe - Holiday Inn (Fis Hotel)'),
    ('402', 'Phòng Premium Deluxe - Holiday Inn (Fis Hotel)'),

    -- Suite (7 rooms -> 2 / 2 / 3)
    ('106', 'Phòng Executive Suite - Half Moon (Fis Hotel)'),
    ('205', 'Phòng Executive Suite - Half Moon (Fis Hotel)'),
    ('206', 'Phòng Family Suite - White Horse (Fis Hotel)'),
    ('304', 'Phòng Family Suite - White Horse (Fis Hotel)'),
    ('305', 'Phòng Presidential Suite - Unicorn (Fis Hotel)'),
    ('403', 'Phòng Presidential Suite - Unicorn (Fis Hotel)'),
    ('404', 'Phòng Presidential Suite - Unicorn (Fis Hotel)'),

    -- Family (7 rooms)
    ('107', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('207', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('208', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('306', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('307', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('405', 'Phòng Family Room - Windmill (Fis Hotel)'),
    ('406', 'Phòng Family Room - Windmill (Fis Hotel)')
)
UPDATE public.rooms r
SET
  hotel_room_id = hr.id,
  updated_at = now()
FROM mapping m
JOIN public.hotel_rooms hr ON hr.title = m.hotel_title
WHERE r.room_number = m.room_number;
