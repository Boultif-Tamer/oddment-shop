// STARTING CONTENT. Used the first time the shop runs, and by "Reset shop" in the admin.
// After that, live content is in the database: change it in the admin, or edit here and reset.
// All money is in cents (4900 = 49.00).

export const settings = {
  name: 'Oddment',
  headline: 'Good objects for ordinary rooms',
  intro: 'Lamps, pots, chairs and other things you will use every day. Pick anything off the shelf.',
  announcement: 'Take 10% off your first order with code WELCOME10',
  currency: 'USD',
  taxRate: 8,
  freeShippingOver: 12000,
  heroColor: '#c8b4f0',
  accentColor: '#e8412b',
  shipping: [
    { id: 'standard', name: 'Standard', eta: '3 to 5 working days', price: 700 },
    { id: 'express', name: 'Express', eta: '1 to 2 working days', price: 1800 },
  ],
  promos: [
    { code: 'WELCOME10', type: 'percent', value: 10 },
    { code: 'SHIPFREE', type: 'shipping', value: 0 },
  ],
};

export const categories = ['Lighting', 'Kitchen', 'Living', 'Finishing touches'];

const c = (name, hex) => ({ name, hex });
const red = c('Tomato', '#e8412b'), butter = c('Butter', '#f5c542'), blue = c('Cobalt', '#2f56d9'),
  pink = c('Rose', '#f29bb7'), ink = c('Ink', '#2b2440'), sky = c('Sky', '#86c5ee'),
  bone = c('Bone', '#ebe4d6'), moss = c('Moss', '#5d7f45'), oak = c('Oak', '#c98f52');

// `art` picks a drawing from art.js. Set `image` (a URL or an upload in the admin) to use a photo instead.
export const products = [
  ['stalk-lamp', 'Stalk floor lamp', 'Lighting', 18900, 0, 'lamp', [red, butter, ink], 14, 1, 'A tall reading lamp with a tilting shade. Stands behind a chair without getting in the way.', ['Height 148 cm', 'Powder-coated steel', 'E27 bulb, up to 10 W LED', 'Foot switch']],
  ['button-lamp', 'Button table lamp', 'Lighting', 8900, 10900, 'mushroom', [butter, pink, blue], 22, 1, 'A rounded lamp that throws its light down onto the table. Dims with a tap on the cap.', ['Height 31 cm', 'Spun aluminium', 'Built-in dimmable LED', '1.8 m cable']],
  ['bell-pendant', 'Bell pendant', 'Lighting', 12400, 0, 'pendant', [blue, red, bone], 9, 0, 'A wide shade for over the dinner table, painted white inside so the light stays bright.', ['Diameter 38 cm', 'Enamelled steel', 'Cable adjusts to 2 m', 'Needs fixed wiring']],
  ['stub-candle', 'Stub candle and holder', 'Lighting', 2800, 0, 'candle', [pink, sky, butter], 60, 0, 'A thick candle in a weighted holder with a finger loop for carrying.', ['Burns about 40 hours', 'Unscented soy wax', 'Cast iron holder', 'Takes standard refills']],
  ['whistle-kettle', 'Whistle kettle', 'Kitchen', 7600, 0, 'kettle', [red, sky, ink], 18, 1, 'A stovetop kettle that holds enough for six cups and calls you when it is ready.', ['Capacity 1.8 l', 'Enamelled steel', 'Works on gas and induction', 'Hand wash']],
  ['daily-mug', 'Daily mug', 'Kitchen', 1800, 0, 'mug', [blue, butter, pink], 120, 1, 'A straight-sided mug with a handle that fits three fingers.', ['Capacity 350 ml', 'Glazed stoneware', 'Dishwasher and microwave safe', 'Stacks']],
  ['wide-bowl', 'Wide serving bowl', 'Kitchen', 4200, 5200, 'bowl', [moss, bone, red], 31, 0, 'Deep enough for salad, wide enough for pasta. The foot makes it easy to pass around.', ['Diameter 28 cm', 'Glazed stoneware', 'Oven safe to 220 °C', 'Dishwasher safe']],
  ['facet-moka', 'Facet coffee maker', 'Kitchen', 5400, 0, 'moka', [ink, red, butter], 4, 0, 'A stovetop coffee maker for two, with a cool-touch handle.', ['Makes 2 to 3 small cups', 'Cast aluminium', 'Gas and electric hobs', 'Spare seal included']],
  ['perch-chair', 'Perch chair', 'Living', 22500, 0, 'chair', [butter, blue, red], 11, 1, 'A dining chair with a curved back and a seat you can sit on through a long dinner.', ['Seat height 46 cm', 'Solid ash, stained', 'Holds up to 130 kg', 'Arrives assembled']],
  ['trio-stool', 'Trio stool', 'Living', 9800, 0, 'stool', [oak, ink, pink], 26, 0, 'Three legs, so it never wobbles. A seat, a side table or a step.', ['Height 45 cm', 'Solid oak', 'Holds up to 120 kg', 'Oiled finish']],
  ['stripe-throw', 'Stripe throw', 'Living', 11200, 0, 'blanket', [pink, moss, blue], 0, 0, 'A heavy woven throw with wide stripes and a short fringe.', ['130 × 180 cm', 'Recycled wool blend', 'Dry clean', 'Folds to fit a shelf']],
  ['parlour-radio', 'Parlour radio', 'Living', 14900, 17900, 'radio', [red, sky, bone], 8, 1, 'FM and Bluetooth in a wooden case. One dial, two buttons.', ['24 cm wide', 'FM and Bluetooth 5', 'Mains or battery, 12 hours', 'Lacquered plywood']],
  ['swell-vase', 'Swell vase', 'Finishing touches', 5800, 0, 'vase', [blue, pink, butter], 19, 1, 'A round-bodied vase with a narrow neck that holds a few stems upright.', ['Height 26 cm', 'Glazed earthenware', 'Watertight', 'Stems not included']],
  ['step-planter', 'Step planter', 'Finishing touches', 3900, 0, 'planter', [pink, red, blue], 37, 1, 'A pot and saucer for a medium houseplant, with a drainage hole.', ['Diameter 18 cm', 'Glazed terracotta', 'Saucer included', 'Plant not included']],
  ['noon-clock', 'Noon clock', 'Finishing touches', 6400, 0, 'clock', [butter, red, sky], 15, 0, 'A desk clock with a large face and a silent movement.', ['Diameter 16 cm', 'Painted steel', 'Silent sweep movement', 'One AA battery']],
  ['pebble-mirror', 'Pebble mirror', 'Finishing touches', 13200, 0, 'mirror', [moss, butter, ink], 6, 0, 'A soft-edged mirror that hangs on a wall or leans on a shelf.', ['48 × 62 cm', 'Painted ash frame', 'Hangs either way', 'Fixings included']],
].map(([id, name, category, price, compareAt, art, colors, stock, featured, description, details]) =>
  ({ id, name, category, price, compareAt, art, image: '', colors, stock, featured: !!featured, active: true, description, details }));

// Sample orders so the admin opens with something to look at. Flagged `sample` and removable in one click.
export function sampleOrders(now = Date.now()) {
  const names = ['Ada Moreno', 'Jules Okafor', 'Rin Castell', 'Noor Haddad', 'Sam Whitlock', 'Ines Duarte', 'Theo Lindqvist', 'Mika Arden'];
  const days = [0, 0, 1, 2, 2, 3, 5, 5, 6, 7, 8, 8, 10, 11, 12, 13];
  return days.map((d, i) => {
    const lines = [products[(i * 5) % 16], products[(i * 3 + 4) % 16]].slice(0, 1 + (i % 3 > 0)).map((p, k) =>
      ({ id: p.id, name: p.name, price: p.price, color: p.colors[k].name, hex: p.colors[k].hex, art: p.art, image: '', qty: p.price < 5000 ? 2 + (i % 3) : 1 }));
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const shipping = subtotal >= settings.freeShippingOver ? 0 : 700;
    const tax = Math.round(subtotal * settings.taxRate / 100);
    const name = names[i % 8];
    return {
      id: 'OD-S' + String(1040 - i), sample: true, createdAt: now - d * 864e5 - (i % 5) * 36e5,
      status: d < 2 ? 'new' : d < 5 ? 'packed' : d < 8 ? 'shipped' : i === 12 ? 'cancelled' : 'delivered',
      customer: { name, email: name.split(' ')[0].toLowerCase() + '@example.com', address: `${12 + i * 7} Sample Street`, city: 'Exampleton', postcode: String(10010 + i * 31), country: 'United States' },
      payment: i % 4 ? 'card' : 'cod', shippingMethod: 'Standard', promo: '', lines, subtotal, discount: 0, shipping, tax, total: subtotal + shipping + tax,
    };
  });
}
