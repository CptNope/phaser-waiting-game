// Short guest reviews written as guests leave (career mode), shown on the
// Journal's Reviews page. Picked from what actually happened at their table.
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/**
 * @param {object} v  { stars, dish, dessert, request, wrongDish, date, interrupted,
 *                      knewUsual, regular, spill, critic, angry }
 */
export function writeReview(v) {
  const d = v.dish || 'food';
  if (v.angry) {
    return pick([
      'Walked out after waiting forever.',
      `Never even got our ${d}.`,
      'Sat there for ages and nobody came.',
    ]);
  }
  if (v.critic) {
    if (v.stars >= 4.5) return `Assured service and a ${d} worth crossing town for. Highly recommended.`;
    if (v.stars >= 3.5) return `A capable kitchen; the ${d} was good, the service mostly sharp.`;
    if (v.stars >= 2.5) return `An uneven evening. The ${d} was fine; the wait less so.`;
    return 'Slow, distracted service. I cannot recommend it.';
  }
  if (v.takeout) {
    if (v.angry) return pick(['The line at the truck never moved.', 'Waited at the window forever and gave up.']);
    return v.stars >= 3.5
      ? pick([`Grabbed the ${d} from the truck window. Fast and delicious.`, 'Best lunch in the park, and the line moved quickly.'])
      : `Good ${d}, but the wait at the window was long.`;
  }
  if (v.wrongDish) return `Asked for ${v.request}, got the opposite. Food was otherwise fine.`;
  if (v.reservation === 'late') return pick(['We had a reservation and still stood at the door for ages.', 'Booked a table, waited anyway. What is the point?']);
  if (v.reservation === 'onTime' && v.stars >= 3.5) return pick(['Booked ahead and our table was ready the moment we walked in.', 'Smooth from the door to dessert. The reservation was handled perfectly.']);
  if (v.knewUsual) return pick(['They remembered my usual! That\'s why I keep coming back.', 'Didn\'t even have to order. Love this place.']);
  if (v.date) {
    return v.interrupted
      ? 'Lovely dinner, but the waiter kept hovering over us.'
      : 'Perfect date night: great food and they gave us space.';
  }
  if (v.spill && v.stars >= 3.5) return 'The kids made a mess and the staff cleaned it up in a flash. Thank you!';
  if (v.stars >= 4.5) {
    return pick([
      `Fast, friendly and the ${d} was perfect.`,
      'Our server was everywhere at once. Loved it.',
      v.dessert ? `The ${v.dessert} alone is worth the trip.` : `Best ${d} in the neighbourhood.`,
      v.regular ? 'Felt like a regular from the first minute.' : 'We\'ll definitely be back.',
    ]);
  }
  if (v.stars >= 3.5) return pick([`Lovely ${d}, short wait for the check.`, 'Good food, busy room, we\'ll be back.']);
  if (v.stars >= 2.5) return pick([`The ${d} was fine but we waited a while.`, 'Decent, a bit hectic.']);
  return pick([`Long wait for our ${d}.`, 'Nobody came by for ages.']);
}
