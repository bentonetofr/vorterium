-- Quadro: novo tipo de item "component" (uma página HTML dentro do quadro).
alter table public.campaign_board_items
  drop constraint if exists campaign_board_items_kind;

alter table public.campaign_board_items
  add constraint campaign_board_items_kind check (kind in (
    'note', 'text', 'shape', 'image', 'file', 'frame', 'connector', 'drawing', 'timeline', 'component'
  ));
