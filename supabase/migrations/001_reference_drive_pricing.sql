-- Initial drive prices, based on the public reference site reviewed for this project.
-- Existing non-zero prices are preserved so a shop's own price changes are not overwritten.
update public.drive_tiers
set price = case label
  when '500GB' then 1499
  when '1TB' then 2499
  when '2TB' then 4899
  when '4TB' then 6899
  when '6TB' then 8899
  when '8TB' then 11299
  when '10TB' then 13299
  else price
end
where price = 0 and label in ('500GB', '1TB', '2TB', '4TB', '6TB', '8TB', '10TB');
