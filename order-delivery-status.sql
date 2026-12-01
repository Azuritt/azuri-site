alter table public.orders
  add column delivery_status text not null default 'Order received',
  add constraint orders_delivery_status_check
    check (delivery_status in ('Order received', 'Preparing', 'Out for delivery', 'Delivered'));

create function public.set_order_delivery_status(order_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.is_azuri_admin() is distinct from true then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if new_status is null or new_status not in ('Order received', 'Preparing', 'Out for delivery', 'Delivered') then
    raise exception 'Invalid delivery status' using errcode = '22023';
  end if;

  update public.orders
  set delivery_status = new_status
  where id = order_id and status <> 'Cancelled';

  if not found then
    raise exception 'Order is cancelled or unavailable';
  end if;
end;
$$;

revoke execute on function public.set_order_delivery_status(uuid, text) from public, anon, authenticated;
grant execute on function public.set_order_delivery_status(uuid, text) to authenticated;
