// The three businesses are pure data. One engine, three configs:
// adding a fourth business later means adding a config + its scenarios.

export const BUSINESSES = {
  truck: {
    id: 'truck',
    order: 1,
    name: 'Lunch Rush',
    kind: 'Food Truck',
    tagline: 'Small truck. Daily choices.',
    blurb: 'Price the plates, prep the stock, pick the spot. Every day is a fresh market puzzle.',
    accent: '#ffb347',
    accentDark: '#a85a12',
    upgrades: [
      { name: 'Awning & sign', cost: 40, blurb: 'A bright awning and a hand-painted sign bring the truck to life.' },
      { name: 'Second grill', cost: 90, blurb: 'More firepower behind the counter.' },
      { name: 'Corner spot', cost: 160, blurb: 'Your own prime parking spot — steady foot traffic.' },
    ],
    levels: [
      { name: 'Street Cart', blurb: 'One truck, one permit, big plans.' },
      { name: 'Corner Truck', blurb: 'The neighborhood knows your name.' },
      { name: 'Lunch Rush Legend', blurb: 'Lines down the block at noon.' },
    ],
  },
  bookshop: {
    id: 'bookshop',
    order: 2,
    name: 'Shelf Space',
    kind: 'Bookshop',
    tagline: 'Every shelf inch has to earn.',
    blurb: 'Pick titles, order stock, and keep cash moving while the shelves fill up.',
    accent: '#6fb1ff',
    accentDark: '#24558f',
    upgrades: [
      { name: 'Window display', cost: 40, blurb: 'A lit window display on the main street.' },
      { name: 'Reading nook', cost: 90, blurb: 'A warm corner that keeps customers browsing.' },
      { name: 'Second floor', cost: 160, blurb: 'More shelves, more titles, more room to grow.' },
    ],
    levels: [
      { name: 'Corner Bookstall', blurb: 'Two shelves and a cash box.' },
      { name: 'Neighborhood Bookshop', blurb: 'The regulars have their favorites.' },
      { name: 'City Book Landmark', blurb: 'People cross town to browse here.' },
    ],
  },
  laundromat: {
    id: 'laundromat',
    order: 3,
    name: 'Spin Cycle',
    kind: 'Laundromat',
    tagline: 'Machines earn while they spin.',
    blurb: 'Buy machines, price a load, and do the math on loans, repairs and capacity.',
    accent: '#63e0c2',
    accentDark: '#1b6e60',
    upgrades: [
      { name: 'Coin changer', cost: 40, blurb: 'No more waiting on exact change.' },
      { name: 'Extra dryers', cost: 90, blurb: 'Turnover speeds up through the evening rush.' },
      { name: 'Drop-off counter', cost: 160, blurb: 'A full-service counter by the door.' },
    ],
    levels: [
      { name: 'Two-Machine Room', blurb: 'Coin laundry with a dented sign.' },
      { name: 'Neighborhood Laundromat', blurb: 'Busy every evening.' },
      { name: 'Clean City Landmark', blurb: 'The brightest machines on the block.' },
    ],
  },
};

export const BUSINESS_LIST = Object.values(BUSINESSES).sort((a, b) => a.order - b.order);
