# Gameplay guide

Everything the game does, with the numbers behind it. For how the code is put
together see [ARCHITECTURE.md](ARCHITECTURE.md); for the player-facing summary
see the [README](../README.md).

- [Modes](#modes)
- [Serving a table](#serving-a-table)
- [Reading the floor: table markers](#reading-the-floor-table-markers)
- [Money: bills, tips and penalties](#money-bills-tips-and-penalties)
- [Stars and rating](#stars-and-rating)
- [Guests](#guests)
- [Reservations and the host stand](#reservations-and-the-host-stand)
- [The phone](#the-phone)
- [Shift surprises](#shift-surprises)
- [Your staff](#your-staff)
- [Career mode](#career-mode)
- [The calendar: weekdays, themed days and holidays](#the-calendar-weekdays-themed-days-and-holidays)
- [Story choices](#story-choices)
- [Weekly goals](#weekly-goals)
- [Upgrades](#upgrades)
- [Restaurants](#restaurants)
- [Weather](#weather)
- [Scenarios](#scenarios)
- [The franchise and prestige](#the-franchise-and-prestige)
- [Achievements](#achievements)
- [Local co-op](#local-co-op)
- [Controls](#controls)
- [Settings and accessibility](#settings-and-accessibility)

## Modes

| Mode | Guests | Staff and upgrades | Length | Saved |
| --- | --- | --- | --- | --- |
| **Career** | Generated each day; busier every day | What you've bought and hired | 150 s on day 1, +15 s a day, up to 240 s | Yes: money, upgrades, staff, regulars, reviews, week |
| **Daily Challenge** | The same for everyone on a given date (seeded from the date) | Fixed mid-career setup: 1 runner, 1 busser, a manager, tray 5, 4 tables | 200 s, 15 parties | Best score per date, and the shared daily leaderboard if you join it |
| **Free Shift** | Your own roster from the Guests & Staff editor, a party every 8 s | Full staff: 2 runners, 1 busser, a manager, tray 4, 3 tables | 180 s | Best score |
| **Scenarios** | Set for each scenario and seeded, so the same every try | The Daily Challenge's setup, changed by some scenarios (Short-Handed has no busser or runner) | 180-240 s, 10-20 parties | Best medal and best result per scenario |

When the clock runs out the doors close: no more arrivals, parties still
waiting for a table go home (no penalty), and the shift ends when the last
table has paid.

## Serving a table

Every dine-in guest goes through the same steps. One visit to a table handles
**the whole table**: it delivers anything on your tray for them, takes every
order that's due, and drops the check for anyone who's ready to pay.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Queue: party arrives
    Queue --> Seated: host walks them to a table
    Seated --> OrderedDrink: you take drink orders
    OrderedDrink --> DrinkServed: you bring drinks from the bar
    DrinkServed --> OrderedFood: you take food orders
    OrderedFood --> Eating: dish arrives (you or a runner)
    Eating --> Finished: main course done
    Finished --> OrderedFood: "Dessert?" yes
    Finished --> OrderedDrink: "Another round?" yes
    Finished --> WantsCheck: no, or window missed
    WantsCheck --> Paid: you drop the check
    Paid --> [*]: walks out, table is dirty
```

At any step where they're waiting on you, a guest whose patience runs out
leaves angry: no money, and they count as unhappy.

- **Patience** drains while a guest waits for you. Any visit to the table
  refills it for everyone at that table, so checking in *is* service.
- **The bar** has its own guests: some parties sit at the bar instead of
  queueing, and the bartender looks after them entirely.
- **The tray** carries 4 items (more with the Bigger Tray upgrade): drinks,
  dishes and dirty plates in any mix. At the bar or the pass you pick up as
  many ready items as fit.
- **Courses:** when a guest finishes their main they have a 10 second
  window. Visit the table in time and they may say yes to dessert (usually)
  or another drink. The chance is 30% plus up to 55% more the happier they
  are, plus the Dessert Case upgrade and some themed days.
- **Allergies:** if a guest orders something they're allergic to, the game
  stops and asks. Suggest a safe dish (+$3 on the tip) or send it as ordered
  (they react and leave unhappy: −$15).
- **Mixing drinks (optional).** A drink with a recipe can be mixed by hand
  at the shaker beside the bar (🍸 lights up while one waits) instead of
  just picked up: pick its three ingredients, then shake, stir or blend.
  It's ready 3 seconds later. Career from day 2, Free Shift and Daily.

  | Drink | Recipe |
  | --- | --- |
  | House cocktail | Gin, lemon, syrup; shake |
  | Mojito | Mint, lime, rum; stir |
  | Sangria | Red wine, orange, apple; stir |
  | Milkshake | Ice cream, milk, syrup; blend |
  | Berry smoothie | Banana, berries, yogurt; blend |
  | Lemonade | Lemon, sugar, ice; stir |
  | Iced tea | Tea, lemon, ice; stir |
  | Iced coffee | Espresso, milk, ice; shake |
  | Hot chocolate | Cocoa, milk, whipped cream; stir |

  All right: that guest tips ×1.25 (a craft drink). One slip (an ingredient
  or the method): no change. More: ×0.85. The recipe card shows the first
  two times you make a drink; after that you can peek, but then it can't be
  a craft drink.
- **Bussing:** when a party leaves, their table is dirty and can't be used.
  Clear it yourself (take the plates to the dish return, +2 score each), or
  let a busser or runner do it. Dirty tables still count toward your table
  limit.

## Reading the floor: table markers

Each occupied dine-in table shows **one marker** in its middle: the most
urgent thing it needs. The pause menu's **What the markers mean** shows this
legend in the game, and each marker explains itself the first time it
appears.

| Marker | Meaning | What to do |
| --- | --- | --- |
| Green **$** | Someone wants the check | Visit the table |
| A **dessert**, pink edge, with a draining ring | The dessert window is open | Visit before the ring runs out |
| Yellow **!** | Ready to order | Visit the table |
| The **dish or drink** itself, blue edge | It's ready at the pass or bar, or already on your tray | Pick it up and bring it |
| Grey **dots** | The kitchen or bar is working on it | Nothing yet |

- The **number** on the marker is how many guests at the table need that thing.
- The **ring** around it is the patience of the least patient guest. It goes
  from green to red, and the marker shakes when someone is about to leave.
- What each guest ordered sits **on the table** in front of them, where the
  plate will land. A special request shows as a little ticket.
- Jobs off screen get an **edge arrow** pointing at them.
- Bar guests keep their own small bubble and patience bar, since you don't
  serve them. Guests waiting in the lobby show their wait as a blue bar.
- Staff wear name badges: RUNNER, BUSSER, MANAGER, HOST, BARTENDER and the cooks.

The order the marker picks, from most to least urgent: check, dessert, order,
deliver, waiting.

## Money: bills, tips and penalties

A guest pays the **bill** (menu prices of everything they had, extras
included) plus a **tip**:

```
tip = bill × (8% + 22% × patience left) × multipliers  + bonuses
```

| Multiplier or bonus | Effect |
| --- | --- |
| Combo | +3% per step, up to +30% at a combo of 10 |
| Restaurant | Diner ×0.9, Sushi Bar ×1.15, Rooftop ×1.3 |
| Themed day | Weekend ×1.1, Date Night ×1.1, Banquet ×1.05, Valentine's ×1.2, Holidays ×1.15 |
| Date night couple | ×1.25 if you never interrupt their meal; each interruption costs 35% (down to ×0.3) |
| Regular's "usual", remembered | ×1.6 |
| Comped wrong dish (manager) | ×0.5 instead of no tip |
| Wrong dish delivered | No tip, and only half the satisfaction |
| Allergy caught | +$3 |
| Special request made correctly | +$2 |

| Penalty | Cost |
| --- | --- |
| Allergic reaction (sent as ordered) | −$15, counts as an unhappy guest |
| Health inspector grade C | −$20 |
| Wages (career, end of day) | Every hired runner and busser, plus $40 for a manager |

**Combo:** chain useful actions (a productive table visit, a pickup, bussing)
within 5 seconds of each other. A visit that does nothing breaks it.

## Stars and rating

```
shift stars = 1 + 4 × (65% × share of guests who left happy
                     + 35% × average patience left when they paid)
```

rounded to the nearest half star. If a food critic ate with you, their review
counts for 40% of the day's stars. Your restaurant's **rating** is the average
of the last five days; a well-rated restaurant gets a little busier.

## Guests

Guests arrive in parties that share one table. In career mode the day has a
lunch rush and a dinner rush (the restaurant and theme decide the balance).

| Kind | From | What's different |
| --- | --- | --- |
| **Families** | Day 2 | The third and later members are kids: 80% patience, and they may knock a drink over. A spill makes the whole table lose patience 1.6× as fast until someone mops it. |
| **Date night** | Day 2 | Leave them alone while they eat and they tip ×1.25. Hearts pop while they eat. |
| **Regulars** | Day 2 | A happy guest may become a regular (the newest six are kept). When they return, "The usual?" asks you to remember their order: right gets ×1.6 on the tip. |
| **Food critic** | Day 3, some days | A solo diner who never gets a label; watch for someone taking notes. Their review (1–5) counts for 40% of the day's stars. The manager greeting them adds half a star. |
| **Special requests** | Day 2 | About 25% of mains have one ("no onions"). The kitchen gets 22% of them wrong (halved by each level of Kitchen Training). You spot it at the pass and send it back. |
| **Allergies** | Day 1 | About 30% of guests have one; about half of those pick something they can't have. |

## Reservations and the host stand

From day 4 some parties book ahead (one a day at first, two from day 8,
three from day 14; one more on Date Night, Banquet Night and Valentine's
Day, and at the Skyline Rooftop). The **BOOKINGS** panel under the ≡ button
lists them with a countdown.

```mermaid
flowchart LR
    Book[Booked for 2:30] -->|25 s before| Hold[Host holds a table:<br/>RESERVED card]
    Hold --> Arrive{They arrive?}
    Arrive -->|front of the line| Seat{Seated within 15 s?}
    Seat -->|yes| On[On time: tip ×1.15]
    Seat -->|no| Late[Late: tip ×0.85]
    Arrive -->|40 s past the booking| NoShow[No-show: the table is freed]
```

| | |
| --- | --- |
| Who comes | 70% arrive on time, 20% late, 10% never show |
| The held table | Walk-ins can't take it, and it doesn't count against your table cap |
| Waiting | A booked party in line loses patience 1.5× as fast; if they walk out, the hold is released |
| Free Shift / Daily | Free Shift has none; the Daily Challenge books two (plus the theme's bonus) |

**The host stand.** With two or more parties waiting, walk to the host stand
and choose who's seated next: each choice shows the party's size, how long
they've waited, their patience and whether a table fits them. The host seats
your pick first, then bookings, then everyone else in order. Stopping by
also calms the line (+20% patience, once every 20 seconds).

## The phone

From day 6, wherever the restaurant takes bookings, the phone at the host
stand rings two or three times in the first 60% of a shift (a ringing
sound, a shaking ☎ over the stand and an edge arrow if it's off screen).
Answer it at the host stand within **12 seconds** and a party of two to
four books a table for 50-90 seconds later. They go in the book like any
reservation: a held table, the on-time bonus, the front of the line, and
they nearly always come. Let it ring out and the call is missed (no
penalty, but no booking). The day card counts booked and missed calls.

## Shift surprises

From day 3 the career throws in one surprise a shift (two from day 5). Some
themed days force one.

| Event | What happens |
| --- | --- |
| **86'd dish** | The kitchen runs out of a dish. Anyone who orders it picks something else, and loses 15% patience. |
| **Kitchen backup** | A cook drops a tray: the kitchen is 1.6× slower for 30 seconds. |
| **Walk-in party** | A big party arrives unannounced for your biggest table (only if one seats 6 or more). |
| **Health inspector** | An inspector walks to the middle of the dining room and 18 seconds later grades dirty tables and spills: **A** (none) +$15, **B** (one or two) nothing, **C** −$20. |

## Your staff

```mermaid
flowchart LR
    subgraph Always on shift
      Host[Host<br/>seats parties]
      Bar[Bartender<br/>makes drinks, serves the bar]
      Cooks[Five cooks<br/>grill, fryer, sauté, salad, pastry]
    end
    subgraph Hired or bought
      Runner[Food runners<br/>deliver dishes]
      Busser[Bussers<br/>clear tables, mop spills]
      Manager[Floor manager<br/>calms tables, comps, greets critics]
    end
    You((You)) -->|take orders, drinks, checks| Tables[(Tables)]
    Runner -->|dishes| Tables
    Busser -->|clean| Tables
    Manager -->|apologise| Tables
```

| Role | What they do | Career | Free Shift / Daily |
| --- | --- | --- | --- |
| Food runner | Takes ready dishes to tables. Clears tables only when no busser is on shift. | Buy a position, then hire | 2 / 1 |
| Busser | Clears dirty tables, mops spills (care 2+), walks the floor between jobs | Buy a position, then hire | 1 / 1 |
| Floor manager | Apologises at the least patient table (under 40%, once every 30 s, +30% patience); comps a guest who got the wrong dish (half tip instead of none); greets the food critic (+½ star on the review) | One-time upgrade, $40 a day | 1 / 1 |

**Hiring (career).** Each day the Shop offers two runner and two busser
candidates. Each has three stats from 1 to 3:

| Stat | Runner | Busser |
| --- | --- | --- |
| Speed | Walk speed: 125 / 105 / 85 ms per tile | Same |
| Care | Sends a wrong dish back: never / half the time / always | Mops spills at 2 or more |
| Stamina | Tiredness per delivery: 1.5 / 1 / 0.6 (tired runners slow down) | Same |

| Cost | Formula |
| --- | --- |
| Daily wage | Runner $18 + $7 per extra stat point; busser $14 + $5 per extra point |
| Hiring fee | Two days' wages |
| Training (+1 to the weakest stat, +5 morale) | $50 + $30 per extra stat point |
| Staff meal (+15 morale for everyone) | $30 |

**Morale** starts at 70. After each day: +8 for 4½ stars or more, +3 for
3½–4, −2 for 3, −8 for 2½ or less, and −6 more for anyone who made over 28
deliveries. Under 35 a runner walks 15% slower; under 15 they quit.
**Experience:** every 60 deliveries raises their weakest stat.

**Quirks.** About 60% of candidates have one, shown on their card with ✦.

| Quirk | Who | Effect |
| --- | --- | --- |
| Chatty | Runners | Guests they deliver to get +10% patience |
| Weekend warrior | Runners, bussers | Walk 15% faster on Fridays and Saturdays |
| Night owl | Runners, bussers | Walk 15% faster in the second half of a shift |
| Steady | Runners, bussers | Tire half as fast |
| Tidy | Bussers | Walk 15% faster and always mop spills |
| Clumsy | Runners | Drop a dish 6% of the time (the kitchen remakes it); $4 a day cheaper |

## Career mode

```mermaid
flowchart LR
    Menu([Main menu]) --> Day[Play the day]
    Day --> Card[Day card:<br/>stars, money, review,<br/>week progress, payroll]
    Card --> Shop[Shop:<br/>upgrades, staff,<br/>restaurants, Journal]
    Shop --> Day
    Card -.every 7th day.-> Week[Week report:<br/>goal rewards]
    Week --> Shop
```

| Day | What's new |
| --- | --- |
| 1 (Monday) | Tutorial day: 5 parties, gentle patience, tips on screen |
| 2 | Families, dates, regulars and special requests |
| 3 | The food critic on some days, one shift surprise, big parties |
| 4 | Reservations |
| 5 | Two surprises a shift; Route 9 Diner can be bought |
| 6 | The chef's special on ordinary days |
| 9 | Hana Sushi Bar can be bought |
| 6 | The phone rings at the host stand |
| 13 | Skyline Rooftop can be bought |
| 17 | The Rolling Fork food truck can be bought |
| 21 | The Grand Harbor Hotel can be bought |
| Week 3 | The first story choice (then weeks 5, 7, 9, 11 and every other week) |
| Week 4 | The first Restaurant Week (then every sixth week) |
| All six owned | The franchise and prestige |

Each day has more parties (about 5 + 1.4 per day, adjusted by your rating,
the restaurant and the theme) and slightly less patient guests (115% on day 1,
5% less each day, never below 75%).

## The calendar: weekdays, themed days and holidays

Day 1 is a Monday.

| Weekday | Theme |
| --- | --- |
| Monday, Tuesday, Thursday | An ordinary day |
| Wednesday | Rotates weekly: Date Night → Rainy Day → Banquet Night → Inspection Day → Critic's Table |
| Thursday | In summer (by the real date): Patio Day |
| Friday, Saturday | Weekend rush |
| Sunday | Alternates: Family Sunday, Sunday Brunch |

Real dates override the weekday (career and Daily Challenge): **Valentine's
Day** on 14 February, **Lunar New Year** (its first three days, by the lunar
calendar; dates are listed through 2035), **St Patrick's Day** on 17 March,
**Cinco de Mayo** on 5 May, the **Fourth of July**, **Halloween** on 31
October, **Diwali** (its main day and the day after; dates listed through
2030), **Thanksgiving** (the fourth Thursday of November) and **Holiday
Party Season** from 18 December to the end of the year.

**Restaurant Week** (career weeks 4, 10, 16…) takes over Monday to
Thursday; the weekend stays a weekend. The Shop's week panel says when it's
on.

| Theme | Guests | Bonus | Decor |
| --- | --- | --- | --- |
| 🎉 Weekend rush | 25% more parties | Tips ×1.1 | |
| 👪 Family Sunday | 80% families, big parties | Desserts +15% | |
| 🥞 Sunday Brunch | 95% lunch crowd | Meals 20% quicker | |
| 💕 Date Night | 75% dates, evening crowd | Tips ×1.1 | Heart garland |
| 🌧️ Rainy Day | 25% fewer parties | Patience ×1.25, desserts +15% | |
| 🥂 Banquet Night | Big parties, a booked party for your biggest table | Tips ×1.05 | |
| 📋 Inspection Day | | The health inspector always comes | |
| 📝 Critic's Table | A critic always comes | | |
| 💘 Valentine's Day | 90% dates, 15% more parties | Tips ×1.2 | Heart garland |
| 🎃 Halloween | 85% families, 10% more parties | Desserts +20% | Pumpkin |
| 🎄 Holiday Party Season | Big parties, 60% families, 15% more parties, a walk-in party | Tips ×1.15 | Holiday wreath |
| 🧧 Lunar New Year | 70% families, big parties, 15% more parties, one more booking | Tips ×1.1 | Red lanterns |
| ☘️ St Patrick's Day | 20% more parties, 45% at the bar | Tips ×1.1 | Shamrock garland |
| 🪅 Cinco de Mayo | 20% more parties, big parties, an evening crowd | Tips ×1.05 | Papel picado |
| 🎆 Fourth of July | 65% families, big parties, 15% more parties, half at lunch | Meals 10% quicker | Bunting |
| 🦃 Thanksgiving | 80% families, big parties, 15% fewer parties, two more bookings | Tips ×1.2, meals 25% longer | Autumn garland |
| 🪔 Diwali | 70% families, big parties, 15% more parties, one more booking | Tips ×1.1, desserts +15% | Diyas |
| ⛱️ Patio Day | 15% more parties, a lunch lean | Meals 20% slower, patience ×1.15 | Patio planters |
| 🍽️ Restaurant Week | 20% more parties, one more booking | Dessert +30%, tips ×0.95 | Prix fixe sign |

### The day's special and seasonal dishes

Every themed day has **specials**, and about 35% of guests order the special
if the menu has it. From day 6, ordinary days get a chef's special picked
from the restaurant's mains. The day card and the hint at the start of the
shift name it.

| Theme | Specials |
| --- | --- |
| Weekend rush | Burger, pizza, nachos |
| Family Sunday | Sundae, cake |
| Sunday Brunch | Orange juice, coffee |
| Date Night | Spaghetti, wine |
| Rainy Day | Soup, hot chocolate |
| Valentine's Day | Heart cake*, chocolate strawberries*, cake |
| Halloween | Pumpkin pie*, spiced cider*, apple pie |
| Holiday Party Season | Gingerbread*, eggnog*, hot chocolate |
| Lunar New Year | Dumplings*, longevity noodles*, sesame balls*, gyoza, ramen |
| St Patrick's Day | Irish stew*, soda bread*, mint shake*, beer |
| Cinco de Mayo | Enchiladas*, tres leches cake*, tacos, churros, agua fresca |
| Fourth of July | BBQ ribs*, flag cake*, burger, apple pie |
| Thanksgiving | Roast turkey plate*, pecan pie*, pumpkin pie* |
| Diwali | Samosas*, gulab jamun*, masala chai* |
| Patio Day | Lemonade, iced tea, sangria |

\* Seasonal dishes: on the menu only on that day, once their art is drawn.
The first one on the list that's on the menu becomes the special.

**Seasons.** By the real date (spring from 20 March, summer from 21 June,
autumn from 23 September, winter from 21 December), two dishes join the
menu every day of the season once drawn, and the chef's special on
ordinary days comes from them.

| Season | Dishes |
| --- | --- |
| 🌷 Spring | Strawberry shortcake, asparagus risotto |
| ☀️ Summer | Peach cobbler, gazpacho |
| 🍂 Autumn | Butternut squash soup, cider donuts |
| ❄️ Winter | Beef stew, mulled wine |

## Story choices

Some weeks open with a decision from the owner, asked in the Shop before
the week's first day (it needs an answer). The choice shapes that week:

| Week | Story | Choices |
| --- | --- | --- |
| 3 | A food blogger calls | Host her tasting ($60: Wednesday +35% guests and more patient, +10% all week) · charge her (+$40, tips ×0.95 all week) · decline |
| 5 | A catering job | Take it (Thursday: 40% more parties, a lunch rush, $200 after the shift) · refer them (+$30) |
| 7 | The street food festival | Rent a booth ($150: Friday and Saturday +25% guests, tips ×1.1) · skip it |
| 9 | The team asks for a raise | Everyone +$4 a day for good, morale +20 · a $80 bonus, morale +10 · not now, morale −12 |
| 11 | A night off? | Close early Monday ($60: a 40% shorter shift, fewer guests, morale +20) · stay open |
| 13, 15… | In rotation | Charity night (no tips Wednesday, +½ ★ that day; or donate $50), catering, a wedding party (Saturday: big parties, 30% more guests, a little less patience, $250 after), the festival, the blogger, the raise |

The day it matters starts with a banner, the day card shows any payout or
extra star, and the Shop's week panel names your choice.

**Recurring guests and follow-ups.** Some choices send a person from the
story in as a guest: Mina the food blogger (and a friend) at her tasting,
Priya and three of her team at the catering lunch, Jules and Sam at their
wedding dinner. They're patient, the host seats them like anyone else, and
the table prompt names them. How the visit goes is remembered: they leave
**happy** with at least 35% of their patience left and no wrong dish.
Next time they come in they say so, and the visit decides which story the
owner brings a few weeks later:

```mermaid
flowchart LR
    T[Week 3: host Mina's tasting] --> V1{Mina's visit}
    V1 -->|happy| F[Week 6: Best of the City<br/>photoshoot Tuesday, +15% guests all week]
    V1 -->|unhappy| H[Week 6: a harsh review<br/>-10% guests that week]
    H -->|invite her back Friday, $30| V2{Mina's second visit}
    V2 -->|happy| U[Week 10: an updated review<br/>+15% guests, tips ×1.05]
    C[Week 5: take the catering job] --> P{Priya's team}
    P -->|happy| S[Week 8: a standing order<br/>every Thursday for 4 weeks:<br/>+25% lunch rush, $120 each]
    W[Book the wedding] --> J{Jules and Sam}
    J -->|happy| A[4 weeks on: their anniversary<br/>corner table and flowers: tip ×2 if it goes well]
```

Follow-ups land on even weeks, after the regular stories; the day card
says how the visit went.

## Weekly goals

Every career week (7 days) comes with three goals and a note from the owner.
The notes tell the owner's story through the first eleven weeks (the
second restaurant, the truck, a cookbook publisher, a wedding booking…),
then rotate.
On the 7th day each goal met pays **$40 + $30 × week**, and meeting all three
pays a further **$75 + $50 × week** (and the Perfect Week achievement).

| Goal | Target in week *n* |
| --- | --- |
| Serve guests | 60 + 45*n* |
| Earn money | $500 + $450*n* |
| Sell desserts or extra rounds | 10 + 6*n* |
| Days of 4½ stars or more | 2 + ⌊*n*/2⌋, up to 5 |
| Gain new regulars | 1 + ⌊*n*/2⌋, up to 4 |
| Reach a combo of… | 10 + 5*n* (best single shift) |
| No more than … unhappy guests | 10 − *n*, at least 3 |
| Seat reservations on time | 2 + 2*n*, up to 12 |
| Sell the day's specials | 6 + 4*n* |
| Earn in tips | $80 + $70*n* |
| No more than … wrong dishes served | 4 − ⌊*n*/2⌋, at least 0 |

The goals rotate through nine sets:

| Week | Goals |
| --- | --- |
| 1, 10, 19… | Serve, desserts, calm |
| 2, 11… | Earn, regulars, good days |
| 3, 12… | Serve, combo, calm |
| 4, 13… | Earn, desserts, good days |
| 5, 14… | Serve, regulars, combo |
| 6, 15… | Reservations, specials, calm |
| 7, 16… | Earn, tips, wrong dishes |
| 8, 17… | Serve, reservations, combo |
| 9, 18… | Desserts, specials, good days |

## Upgrades

Bought in the Shop between career days. Prices are per level.

| Upgrade | Levels and prices | Effect per level |
| --- | --- | --- |
| 🏃 Food runner position | $90, $200 | One more runner position (hire under Staff) |
| 🧽 Busser position | $60, $140 | One more busser position (hire under Staff) |
| 👔 Floor manager | $220 | A manager on the floor, $40 a day |
| 🍽️ Bigger tray | $60, $150 | Carry one more item (4 → 6) |
| 🔥 Faster kitchen | $50, $110, $200 | Prep time ×0.8 |
| 🪴 Cosier dining room | $40, $90, $170 | Patience +10% |
| 👟 Running shoes | $40, $100 | Walk speed +10% |
| 🪑 Bigger section | $120, $260 | One more table at a time (3 → 5) |
| 🍰 Dessert case | $60, $140 | Dessert yes +10% |
| 📋 Kitchen training | $70, $150 | Special requests wrong: 22% → 11% → 5% |
| 🎶 Background music | $50, $120 | Meals take ×0.88 as long |

Upgrades, money and staff move with you between restaurants.

## Restaurants

| Restaurant | Unlock | Crowd | Rules |
| --- | --- | --- | --- |
| 🍷 **The Corner Bistro** | Start | A bit of everything, lunch and dinner rushes | Baseline |
| 🍔 **Route 9 Diner** | Day 5, $300 | 60% lunch crowd, 35% at the counter, few dates | Meals 20% quicker, tips ×0.9 |
| 🍣 **Hana Sushi Bar** | Day 9, $700 | Two-tops, 40% special requests, more allergies, no big parties | Tips ×1.15 |
| 🌆 **Skyline Rooftop** | Day 13, $1,100 | 85% dinner crowd, 60% dates, 20% fewer parties, one more booking a day | Tips ×1.3, patience ×0.95 |
| 🌮 **The Rolling Fork** (food truck) | Day 17, $1,500 | 30% more parties, 70% lunch crowd, 45% takeout, no reservations, few dates, no big parties | Meals 25% quicker, tips ×0.85 |
| 🏨 **The Grand Harbor Hotel** (breakfast buffet) | Day 21, $2,000 | 95% morning crowd, families, big tables, few dates | Guests serve themselves; $16 a head plus drinks; two more tables at once; tips ×0.9, meals 10% longer |
| ⚾ **Riverside Ballpark** | Day 25, $2,500 | Nine innings; 80% takeout at the concession window, mostly at the breaks; fans in the stands | Sell from the hawker tray; no reservations; tips ×0.85, meals 25% quicker |
| ☕ **The Daily Grind** (coffee shop) | Day 7, $450, after the franchise | 90% morning crowd, half order at the counter, 30% of table guests are laptop campers, no reservations, no big parties | Tips ×0.85, meals 15% quicker; drinks without a station are made at the pastry counter |
| 🍕 **Nonna's Pizzeria** | Day 11, $850, after the franchise | 60% families, big tables, 20% slices to go, 5% more parties | The pizza oven; meals 5% quicker |
| 🥩 **The Prime Cut** (steakhouse) | Day 15, $1,300, after the franchise | 85% dinner crowd, 50% dates, 25% fewer parties, two more bookings, 50% special requests, late nights | Wine pairings; tips ×1.35, meals 30% longer, patience ×1.05 |
| 🌺 **Driftwood Tiki Bar** | Day 19, $1,700, after the franchise | 85% evening crowd, half at the bar, picnic seating, no reservations, no big parties; 40% fewer guests in winter, 15% fewer in autumn | Blended cocktails, the sunset rush; a storm closes it at half time with 70% fewer guests; tips ×1.1, patience ×0.9, meals 15% quicker |

None of the last four is needed to start the franchise.

Each has its own floors, walls, tables, chairs, decor, menu and staff: a
diner cook on the Diner's line, sushi chefs at Hana, a rooftop bartender at
Skyline. Move between the ones you own from the Shop. The Floor Plan and
Menu editors shape the Bistro and Free Shift only.

**Takeout at the food truck.** Takeout guests (one or two people, one dish
each, no drinks, allergies or requests) line up at the serving window below
the truck. At the window, the action takes the front guest's order (+30%
patience for them, +10% for the rest of the line) and hands over any
takeout dishes on your tray; they pay there and leave. Runners hand
takeout orders over too. The ORDER WINDOW label counts the line and the
orders waiting to be picked up. The line holds seven; when it's full, new
takeout customers walk on by (no penalty, no sale; the day card counts
them). The truck's own dishes (burrito,
quesadilla, elote, churros, horchata, agua fresca) join its menu once
drawn; until then it serves tacos, nachos, wings, burgers and the like.

**The hotel buffet.** Guests are seated and order drinks as usual. Once
their drink arrives they walk to one of five buffet stations (one with
nothing they're allergic to), take a plate and eat at their table. About a
third go back for seconds, leaving the used plate on the table.

```mermaid
flowchart LR
    Seat[Seated] --> Drink[Drink order<br/>and delivery] --> Station[Walk to a station]
    Station -->|food there| Eat[Eat at the table]
    Station -->|empty| Wait[Wait there,<br/>losing patience]
    Wait -->|you restock it| Eat
    Eat -->|a third| Station
    Eat --> Check[Wants the check: $16 + drinks]
```

| | |
| --- | --- |
| Stations | Pancakes, scrambled eggs, bacon, fruit bowl, croissants (cake, club sandwich, fries, salad and bread basket until drawn), 8 portions each |
| Restocking | At 3 portions the kitchen cooks a fresh pan (about 5.6 s); it waits at the pass. Carry it to its station to fill it up. Runners carry pans too |
| Used plates | Clear them at the table (they go on your tray as dirty dishes). A table with plates on it tips ×0.85 |
| On screen | Portion bars, LOW / EMPTY flags, edge arrows to empty stations and waiting pans |

**Riverside Ballpark.** The shift is nine innings (the scoreboard under
the HUD keeps count and score). Between innings, for about 10 seconds, the
concession window (the takeout line, as at the truck) gets its rush. While
the game is on, the fans in the two bleacher rows put a hand up for a hot
dog, peanuts, popcorn or a soda (a burger, fries, nachos and soda until
those are drawn), more often in the seventh. Load the **hawker tray** at
the vendor cart at the end of the aisles (it fills with what's being asked
for, then one of each), walk the aisles and sell: the price plus up to 30%
for getting there quickly. A fan who waits 18 seconds gives up. A home run
makes the stands jump; the **seventh-inning stretch** stands everyone up.

## Late nights, closing time and delivery

**Late nights.** From day 8, Fridays, Saturdays and nights out (Date Night,
Valentine's Day, the holidays) run 30 seconds longer at the Bistro, Diner
and Rooftop, with a third rush after dinner: the room dims, and about a
fifth of the day's parties come late. Late guests sit at the bar more often
(45%), are more often dates, never bring kids, wait 10% less and tip ×1.15.

**Closing time.** From day 3, once the last guest has left, you close up:
45 seconds for six tables' chairs to stack, three marked spots to mop and
the drawer to count at the host stand. Each job pays $4; all of them earns
$20 more and a spotless close lifts every staff member's morale by 3. Or
lock up at the door whenever you like.

**Delivery.** From day 10, at the Bistro, Diner and Sushi Bar, a delivery
app pings two to four times a shift (more with a good app rating). Each
order is one to three dishes and a note asking for extras (napkins always,
and ketchup, hot sauce, cutlery, dressing, or soy sauce and chopsticks at
the sushi bar).

1. The kitchen cooks the dishes; the DELIVERY panel shows each order.
2. At the tablet beside the pass, pack the bag: tick the extras the note
   asks for and seal it (the bag goes on your tray).
3. Hand it to the courier at the door. Couriers wait 25 seconds.

The app pays the dishes less its 15% cut and rates the order: 5 stars on
time with the right extras; a missing extra costs 1 star plus ½ for each,
an extra nobody asked for ½, and a courier who waited over 5 or 12
seconds ½ or 1. A courier who gives up rates it 1 star. The career keeps a
running app rating (it moves 30% of the way to each day's average), and
4½ stars or more brings an extra order a day; under 3, one fewer.

## The franchise and prestige

Once you own the first six restaurants, the Shop's **Franchise** section
opens (the ballpark isn't needed for it).

- **General managers.** Hire one for any restaurant ($400, then $60 a day
  from its takings) and train them (skill 1 → 2 for $300, 2 → 3 for $600).
  After each of your shifts, every managed restaurant you weren't working
  earns its day: a base for the restaurant ($360 at the Diner up to $600 at
  the Rooftop) × skill × how the day went (3 to 5 stars), growing a little
  each week, with the odd burst pipe (−$120) or glowing review (+$80). The
  day card lists each one, and the Shop keeps a ledger of recent days.
- **Prestige ★0-5.** Set it in the Shop. Each level means 8% more guests,
  6% less patience, and 10% more tips and franchise takings.

**The Daily Grind.** Half the guests order at the **counter** (the takeout
window, labelled COUNTER): lattes, cappuccinos, coffee, espresso, iced
coffee, croissants, muffins and bagels. Of the rest, 30% are **laptop
campers**: always alone, a drink and a dish, and once their food arrives
they stay four times as long as anyone else, holding the table while the
queue grows (a 💻 on the table). After 10 seconds of camping you can
**ask them to wrap up**: they ask for the check at once and tip ×0.85.

**Nonna's Pizzeria.** Pizzas, pepperoni, calzones and garlic knots don't
come to the pass: they go into the **oven** beside it (four at a time,
6 seconds to bake). Once baked a pizza is ready for 8 seconds. Pull it in
the first half for a **golden** one (tip ×1.1), in the second half and it's
just done; leave it and it **burns**: the guest loses 15% patience and the
kitchen makes another, which the chef pulls a little dark (tip ×0.9). The
OVEN label counts what's baking and ready; the day card counts pulled,
golden and burnt.

**The Prime Cut.** When you take a table's food orders, a card asks which
wine goes with each main (one card per dish; the first three cards of a
shift show the rule of thumb). The right style adds the glass to their
check and tips ×1.15; another wine still sells the glass but tips ×0.95;
"No wine, thanks" sells nothing.

| Wine | Price | Goes with |
| --- | --- | --- |
| 🍷 Red | $10 | Steaks (ribeye, filet), burgers, spaghetti, pizza |
| 🥂 White | $10 | Salmon, lobster tail, calamari, tacos, stir fry, soup |
| 🌸 Rosé | $11 | Salads (wedge, Caesar), club sandwich |
| 🍾 Sparkling | $14 | Anything fried: wings, fries, onion rings, bread basket |

**Driftwood Tiki Bar.** Three blended or shaken cocktails at the mixing
station: piña colada (pineapple, coconut cream, rum; blend), mai tai (rum,
lime, orange; shake) and margarita (tequila, lime, orange; shake). At 55%
of the shift the **sunset** starts: the sky turns orange, then purple, and
every check paid until it's dark (85%) tips ×1.1. No sunset in rain or a
storm.

The new dishes and drinks (lattes to poke bowls) join the menus once their
icons are drawn; until then each place serves from the shared menu.

## Weather

Every career day has weather, picked from the real season by the day
number, so the Shop can show tomorrow's forecast. Day 1 is always clear.
The Daily Challenge's weather comes from its date; Free Shift is clear.

| Season | Clear | Rain | Storm | Snow | Heatwave |
| --- | --- | --- | --- | --- | --- |
| Winter | 45% | 15% | 10% | 30% | |
| Spring | 50% | 35% | 15% | | |
| Summer | 55% | 10% | 10% | | 25% |
| Autumn | 50% | 35% | 15% | | |

| Weather | Parties (indoors / outdoors) | Patience | Other |
| --- | --- | --- | --- |
| 🌧️ Rain | −12% / −40% | ×1.05 | One more delivery order; wet floors |
| ⛈️ Storm | −25% / −55% | ×1.05 | Two more delivery orders; wet floors; lightning; outdoor places close 30% early (the tiki bar at half time, with 70% fewer guests) |
| ❄️ Snow | −20% / −45% | ×1.15 | Meals 10% longer; one more delivery order; wet floors |
| 🔥 Heatwave | +8% / +20% | ×0.95 (×0.9 outdoors) | |

Outdoor places are the Rooftop, the food truck, the ballpark and the tiki
bar. Rain and snow fall across the screen (heavier outdoors) with a tint;
Reduced motion keeps only the tint.

**Wet floors.** Indoors, in rain, storms and snow, a wet patch appears
inside the door every 35 seconds (at most two). While there's one, people
waiting to be seated lose patience 1.2× as fast. Mop it for $2; the day
card counts them.

## Scenarios

Ten set shifts from **Scenarios** on the title screen. Each is seeded, so
the guests and surprises are the same on every try. Settings are the Daily
Challenge's (a runner, a busser, a manager, tray 5, four tables) unless the
scenario says otherwise. Reach a tier for its medal; some tiers also cap
how many guests may leave unhappy. Your best medal and best result are
kept.

| Scenario | Where | Twist | Goal | 🥉 | 🥈 | 🥇 |
| --- | --- | --- | --- | --- | --- | --- |
| 🎬 Opening Night | Bistro | 10 parties, gentle | Parties served | 6 | 8 | 10, nobody unhappy |
| 📝 The Critic's Table | Bistro | A critic for sure, 2 bookings | Parties served | 8 | 10, ≤3 unhappy | 12, ≤1 unhappy |
| 🧹 Short-Handed | Diner | No busser or runner | Parties served | 6 | 9 | 11, ≤1 unhappy |
| ⛈️ Storm Night | Bistro | A storm, wet floors | Money earned | $250 | $400 | $550 |
| 🔥 On a Roll | Diner | Weekend rush | Best combo | 4 | 6 | 9 |
| ☕ Morning Queue | Coffee shop | 60% at the counter, 40% campers | Counter orders handed over | 5 | 8 | 10 |
| 🍕 Pizza Night | Pizzeria | 80% families | Golden pizzas | 4 | 7 | 10 |
| 🍷 The Wine Dinner | Steakhouse | 80% dates | Right pairings | 4 | 7 | 10 |
| 🌅 Sunset Session | Tiki bar | A clear summer evening | Checks paid at sunset | 3 | 5 | 8 |
| 🎄 Holiday Rush | Bistro | Holiday party season, snow, 20 parties | Parties served | 10 | 14 | 18, ≤2 unhappy |

## Achievements

Kept across careers, shown in the Journal with the date you earned them.

| | Achievement | How |
| --- | --- | --- |
| 🎉 | Opening night | Finish your first shift |
| 😊 | Perfect shift | Serve 10+ guests with nobody leaving unhappy |
| 💰 | Big night | Earn $500 in one shift |
| ⚡ | In the zone | Reach a combo of 10 |
| 🍰 | Would you like dessert? | Sell 10 desserts or extra rounds in one shift |
| ⚠️ | Good catch | Catch an allergy before the kitchen cooks it |
| 📝 | Rave review | Five stars from the food critic |
| 🧽 | Spotless | An A from the health inspector |
| 🙋 | Familiar face | Gain your first regular |
| ☕ | I know what you like | Remember 5 regulars' usual orders |
| 🍽️ | Busy bistro | Serve 100 guests in total |
| 🏆 | Neighbourhood favourite | Serve 500 guests in total |
| ⭐ | Five stars | A five-star career day |
| 📅 | Ten days in | Finish day 10 of a career |
| 🏙️ | Under new management | Open a second restaurant |
| 🏅 | Perfect week | Meet all three of a week's goals |
| 🗓️ | Challenger | Finish a Daily Challenge |
| 📖 | Right this way | Seat 10 reservations on time |
| 👨‍🍳 | Chef's pick | Sell 10 specials in one shift |
| 🌮 | Street food | Hand over 40 takeout orders |
| 🥞 | Fully stocked | Restock 40 buffet pans at the hotel |
| ☎️ | On the line | Book 10 parties over the phone |
| 🏢 | Franchise | Have general managers running three restaurants |
| 🌟 | Prestige | Earn 4½ stars or more on a day at prestige ★3 or higher |
| 🥜 | Get your peanuts! | Sell 40 snacks in the stands at the ballpark |
| 🥇 | Gold standard | Win a gold medal in a scenario |
| 🏅 | Medal cabinet | Win a medal in every scenario |

The Journal also keeps **guest reviews** from your career (the newest 30):
every memorable guest writes one (critics, dates, remembered usuals, wrong
dishes, spills) and about a third of the rest.

## Local co-op

A second waiter can join any shift:

- **Controller:** press **A** on a second controller.
- **Keyboard:** pause, then **Add a second waiter**. Player 1 uses WASD +
  E / Space, player 2 the arrow keys + Enter.

You share money, the combo and the camera, which follows the midpoint and
zooms out to keep you both in view. Each waiter carries their own tray.

## Controls

| Action | Keyboard | Controller | Touch |
| --- | --- | --- | --- |
| Move | WASD or arrows (diagonals work) | Left stick or d-pad | Drag on the left half of the screen |
| Act on what's outlined | E or Space | A / ✕ (or X / □) | Tap anywhere, or the E button |
| Pause | Esc or P | Start / Options / + | ≡ button |
| Zoom | Mouse wheel, = and − | LB / RB (L1 / R1, L / R) | Pinch, or the + / − buttons |
| Marker legend | L | Y / △ / X | From the pause menu |
| Menus and the Shop | Arrows, Enter, Esc | D-pad or stick, A, B; Start starts the day in the Shop | Tap; drag to scroll |
| Player 2 (co-op) | Arrows + Enter | A on a second controller to join | |

Anything within about a tile and a half counts as in reach, and the prompt
above the waiter always says what the button will do. It names the button
you last used: the controller's own button name ((A) on an Xbox-style
pad, (✕) on a PlayStation one, (B) on a Nintendo one), E on a keyboard,
nothing on a touchscreen. The editors are for mouse and touch.

**Rebinding.** Settings → **Controls** lets player one change the keys for
moving, serving, pausing, the legend and zooming, and the controller's
buttons for serving, pausing, the legend and zooming: pick an action, then
press the new key or button (Esc cancels; B cancels waiting for a key).
Choosing one another action uses swaps the two. Arrows, Space, Esc and
Enter keep their keyboard jobs, and the d-pad always moves; **Defaults**
puts everything back. The controller's type is read from the controller,
and the names on screen follow it.

## Settings and accessibility

On the title screen, **Settings** has the volumes and these; the pause
menu has the volumes, vibration and colour-blind colours.

| Setting | |
| --- | --- |
| Language / Idioma | English or Español. A browser set to Spanish starts in Spanish. The editors are English for now |
| Music and effects volume | All sound is synthesised in the browser; the music speeds up (96 → 120 BPM) and adds layers as the room fills |
| Controls | Rebind the keyboard and the controller (above) |
| Accessibility → Larger text | Interface, card and HUD text at 120% |
| Accessibility → Reduced motion | No screen shake, bursts or confetti; markers and the phone don't pulse or shake; the logo doesn't bob and the title fades in. On by default when your device asks for less motion |
| Accessibility → Colour-blind friendly | Swaps the patience colours for an Okabe-Ito palette |
| Accessibility → Vibration / rumble | Phones and controllers |
| Daily leaderboard | Only when this copy of the game has one. Join with a name of your choice (2-16 letters, numbers, spaces, _ or -), change it, or stop posting. Only the date, that name and the shift's score, guests served, walk-outs and best combo are sent |
| Tutorial | Replay the first-shift tips |
| Export progress | Downloads one file with your career, achievements, daily bests, settings and editor work |
| Import progress | Loads such a file, replacing what this browser has, after asking (export first to keep a copy) |

**The daily leaderboard.** If you've joined, the Daily Challenge card posts
your result and shows today's top five and your place; if not, it shows the
board and how to join. Each name keeps its best score of the day.
